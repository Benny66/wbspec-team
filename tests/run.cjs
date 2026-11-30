#!/usr/bin/env node
'use strict';

/**
 * wbspec 回归测试。每个用例把 fixtures 下的样本复制到临时目录再执行，
 * 断言退出码、输出关键词与文件内容，归档类用例额外比对哈希以证明"中止 = 零改动"。
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const WB = path.join(ROOT, 'workbuddy-team', 'bin', 'wbspec');
const WB_CJS = path.join(ROOT, 'workbuddy-team', 'bin', 'wbspec.cjs');
const FIXTURES = path.join(__dirname, 'fixtures');

let passed = 0;
const failures = [];

function check(condition, message) {
  if (condition) {
    passed += 1;
    process.stdout.write(`  ✓ ${message}\n`);
  } else {
    failures.push(message);
    process.stdout.write(`  ✗ ${message}\n`);
  }
}

function run(projectDir, args) {
  const result = spawnSync(WB, args, { cwd: projectDir, encoding: 'utf8' });
  return {
    code: result.status === null ? -1 : result.status,
    out: `${result.stdout || ''}${result.stderr || ''}`,
  };
}

function runNode(projectDir, entry, args) {
  const result = spawnSync(process.execPath, [entry, ...args], { cwd: projectDir, encoding: 'utf8' });
  return {
    code: result.status === null ? -1 : result.status,
    out: `${result.stdout || ''}${result.stderr || ''}`,
  };
}

function withFixture(name, fn) {
  const src = path.join(FIXTURES, name);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `wbspec-${name}-`));
  const dest = path.join(tmp, 'project');
  fs.cpSync(src, dest, { recursive: true });
  try {
    fn(dest);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function hash(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function read(file) {
  return fs.readFileSync(file, 'utf8');
}

function specPath(project, capability) {
  return path.join(project, 'openspec', 'specs', capability, 'spec.md');
}

function caseOne() {
  process.stdout.write('\n[1] init 建目录且幂等\n');
  withFixture('empty-project', (p) => {
    const first = run(p, ['init']);
    const second = run(p, ['init']);
    check(first.code === 0, '首次 init 退出码 0');
    check(second.code === 0, '重复 init 退出码仍为 0');
    check(fs.existsSync(path.join(p, 'openspec/specs')), 'specs/ 已创建');
    check(fs.existsSync(path.join(p, 'openspec/changes/archive')), 'changes/archive/ 已创建');
  });
}

function caseTwo() {
  process.stdout.write('\n[2] status 汇报完成度\n');
  withFixture('complete-change', (p) => {
    const r = run(p, ['status', 'demo', '--json']);
    check(r.code === 0, 'status 退出码 0');
    let data = null;
    try {
      data = JSON.parse(r.out.slice(r.out.indexOf('{')));
    } catch {
      data = null;
    }
    check(data !== null, '输出可被解析为 JSON');
    if (data) {
      check(data.isComplete === true, 'isComplete 为 true');
      check(data.tasks.complete === 2 && data.tasks.remaining === 0, '任务计数 2/2');
      check(data.artifacts.every((a) => a.status === 'done'), '四个产物均为 done');
    }
  });
}

function caseThree() {
  process.stdout.write('\n[3] archive 新建能力\n');
  withFixture('complete-change', (p) => {
    const r = run(p, ['archive', 'demo']);
    check(r.code === 0, 'archive 退出码 0');
    check(r.out.includes('hello') === false, '输出未误报其他能力');
    const main = specPath(p, 'demo');
    check(fs.existsSync(main), '主规格已创建');
    if (fs.existsSync(main)) {
      const text = read(main);
      check(text.includes('Demo SHALL work.'), '主规格含新增需求');
      check(/^## Purpose$/m.test(text), '主规格含 Purpose 段');
      check(/^## Requirements$/m.test(text), '主规格含 Requirements 段');
    }
    check(fs.existsSync(path.join(p, 'openspec/changes/archive')), 'archive 目录存在');
    const archived = fs.readdirSync(path.join(p, 'openspec/changes/archive'));
    check(archived.length === 1 && archived[0].endsWith('-demo'), '变更已按日期归档');
    check(!fs.existsSync(path.join(p, 'openspec/changes/demo')), '原变更目录已移除');
  });
}

function caseFour() {
  process.stdout.write('\n[4] 主规格缺 Purpose 时中止且零改动\n');
  withFixture('missing-purpose', (p) => {
    const main = specPath(p, 'hello');
    const before = hash(main);
    const r = run(p, ['archive', 'bad']);
    check(r.code === 1, 'archive 退出码 1');
    check(r.out.includes('Purpose'), '报错指出缺 Purpose');
    check(hash(main) === before, '主规格字节级未变');
    check(fs.existsSync(path.join(p, 'openspec/changes/bad')), '变更目录未被移动');
  });
}

function caseFive() {
  process.stdout.write('\n[5] ADDED 追加到末尾\n');
  withFixture('merge-added', (p) => {
    const r = run(p, ['archive', 'addc']);
    check(r.code === 0, 'archive 退出码 0');
    const text = read(specPath(p, 'hello'));
    check(text.includes('Beta SHALL b.'), '新增需求已写入');
    check(text.indexOf('Alpha SHALL a.') < text.indexOf('Beta SHALL b.'), '新增需求排在原需求之后');
    check(r.out.includes('+ 1 added'), '对账单显示 1 added');
  });
}

function caseSix() {
  process.stdout.write('\n[6] MODIFIED 原地替换\n');
  withFixture('merge-modified', (p) => {
    const main = specPath(p, 'hello');
    const before = read(main);
    const r = run(p, ['archive', 'modc']);
    check(r.code === 0, 'archive 退出码 0');
    const text = read(main);
    check(text.includes('Alpha SHALL upgraded.'), '需求内容已更新');
    check(!text.includes('Alpha SHALL a.'), '旧内容已被替换');
    check(text.indexOf('Alpha SHALL upgraded.') < text.indexOf('Beta SHALL b.'), '被替换需求位置不变');
    check(r.out.includes('~ 1 modified'), '对账单显示 1 modified');
    check(fs.existsSync(`${main}.bak`), '生成 .bak 备份');
    if (fs.existsSync(`${main}.bak`)) {
      check(read(`${main}.bak`) === before, '备份内容等于合并前原文');
    }
  });
}

function caseSeven() {
  process.stdout.write('\n[7] REMOVED 删除且顺序不变\n');
  withFixture('merge-removed', (p) => {
    const r = run(p, ['archive', 'delc']);
    check(r.code === 0, 'archive 退出码 0');
    const text = read(specPath(p, 'hello'));
    check(!text.includes('Beta SHALL b.'), '目标需求已删除');
    check(text.includes('Alpha SHALL a.'), '其他需求保留');
    check(r.out.includes('- 1 removed'), '对账单显示 1 removed');
  });
}

function caseEight() {
  process.stdout.write('\n[8] 对不上号时中止且零改动\n');
  withFixture('merge-unmatched', (p) => {
    const main = specPath(p, 'hello');
    const before = hash(main);
    const r = run(p, ['archive', 'ghostc']);
    check(r.code === 1, 'archive 退出码 1');
    check(r.out.includes('ghost'), '报错指名找不到的需求');
    check(hash(main) === before, '主规格字节级未变');
    check(!fs.existsSync(`${main}.bak`), '未产生备份文件');
  });
}

function caseNine() {
  process.stdout.write('\n[9] RENAMED 被拒绝\n');
  withFixture('renamed-rejected', (p) => {
    const r = run(p, ['validate', 'rnc']);
    check(r.code === 1, 'validate 退出码 1');
    check(r.out.includes('RENAMED'), '报错点明 RENAMED');
    check(r.out.includes('REMOVED + ADDED'), '给出替代写法建议');
  });
}

function caseTen() {
  process.stdout.write('\n[10] 重名变更被拒绝\n');
  withFixture('duplicate-change', (p) => {
    const r = run(p, ['new', 'demo']);
    check(r.code === 1, 'new 退出码 1');
    check(r.out.includes('已存在'), '提示变更已存在');
    check(fs.existsSync(path.join(p, 'openspec/changes/demo/proposal.md')), '既有变更未被覆盖');
  });
}

function caseEleven() {
  process.stdout.write('\n[11] 任务标记格式错误被拒绝\n');
  withFixture('empty-tasks', (p) => {
    const r = run(p, ['validate', 'tc']);
    check(r.code === 1, 'validate 退出码 1');
    check(r.out.includes('形式'), '提示任务格式要求');
  });
}

function caseTwelve() {
  process.stdout.write('\n[12] 只依赖 Node 标准库\n');
  const src = read(path.join(ROOT, 'workbuddy-team', 'bin', 'wbspec.cjs'));
  const requires = [...src.matchAll(/require\(['"]([^'"]+)['"]\)/g)].map((m) => m[1]);
  check(requires.length > 0, '存在 require 调用');
  check(
    requires.every((m) => ['fs', 'path', 'crypto', 'os', 'child_process'].includes(m)),
    `仅使用内置模块（${[...new Set(requires)].join(', ')}）`,
  );
}

function caseThirteen() {
  process.stdout.write('\n[13] 无 delta 且 --skip-specs 可归档\n');
  withFixture('complete-change', (p) => {
    fs.rmSync(path.join(p, 'openspec/changes/demo/specs'), { recursive: true, force: true });
    const r = run(p, ['archive', 'demo', '--skip-specs']);
    check(r.code === 0, 'archive --skip-specs 退出码 0');
    check(r.out.includes('skipped'), '输出说明跳过了规格合并');
    check(!fs.existsSync(path.join(p, 'openspec/specs/demo/spec.md')), '未创建主规格');
  });
}

function caseFourteen() {
  process.stdout.write('\n[14] RENAMED 在归档阶段同样零改动中止\n');
  withFixture('renamed-rejected', (p) => {
    const main = specPath(p, 'hello');
    const before = hash(main);
    const r = run(p, ['archive', 'rnc']);
    check(r.code === 1, 'archive 退出码 1');
    check(hash(main) === before, '主规格字节级未变');
    check(fs.existsSync(path.join(p, 'openspec/changes/rnc')), '变更目录未被移动');
  });
}

function caseFifteen() {
  process.stdout.write('\n[15] init 生成交接说明且不覆盖\n');
  withFixture('empty-project', (p) => {
    const first = run(p, ['init']);
    const agents = path.join(p, 'openspec/AGENTS.md');
    check(first.code === 0, 'init 退出码 0');
    check(fs.existsSync(agents), 'AGENTS.md 已创建');
    if (fs.existsSync(agents)) {
      check(read(agents).includes('wbspec resume'), '交接说明包含 resume 命令');
      fs.writeFileSync(agents, 'custom\n', 'utf8');
      run(p, ['init']);
      check(read(agents) === 'custom\n', '再次 init 不覆盖已有内容');
    }
  });
}

function caseSixteen() {
  process.stdout.write('\n[16] new 生成状态模板\n');
  withFixture('empty-project', (p) => {
    const r = run(p, ['new', 'add-snake']);
    const state = path.join(p, 'openspec/changes/add-snake/state.md');
    check(r.code === 0, 'new 退出码 0');
    check(fs.existsSync(state), 'state.md 已创建');
    if (fs.existsSync(state)) {
      const text = read(state);
      check(/^mode: 未声明$/m.test(text), 'mode 为未声明');
      check(/^档位: 未声明$/m.test(text), '档位为未声明');
      check(/^验收方式:/m.test(text), '含验收方式占位');
    }
  });
}

function caseSeventeen() {
  process.stdout.write('\n[17] resume 列出在途变更并按更新时间排序\n');
  withFixture('empty-project', (p) => {
    run(p, ['init']);
    run(p, ['new', 'alpha']);
    run(p, ['new', 'beta']);
    const alpha = path.join(p, 'openspec/changes/alpha');
    const beta = path.join(p, 'openspec/changes/beta');
    fs.writeFileSync(path.join(alpha, 'tasks.md'), '- [ ] a1\n- [ ] a2\n', 'utf8');
    fs.writeFileSync(path.join(beta, 'tasks.md'), '- [x] b1\n- [ ] b2\n', 'utf8');
    fs.writeFileSync(path.join(alpha, 'state.md'), 'mode: standard\n', 'utf8');
    fs.writeFileSync(path.join(beta, 'state.md'), 'mode: fast\n', 'utf8');
    const old = 1700000000;
    const recent = 1700000100;
    for (const target of [alpha, path.join(alpha, 'tasks.md'), path.join(alpha, 'state.md')]) {
      fs.utimesSync(target, old, old);
    }
    for (const target of [beta, path.join(beta, 'tasks.md'), path.join(beta, 'state.md')]) {
      fs.utimesSync(target, recent, recent);
    }
    const r = run(p, ['resume']);
    check(r.code === 0, 'resume 退出码 0');
    check(r.out.indexOf('beta') < r.out.indexOf('alpha'), '较新的 beta 排在 alpha 前');
    check(r.out.includes('[fast]') && r.out.includes('[standard]'), '显示各自模式');
    check(r.out.includes('1/2 完成'), 'beta 计数正确');
    check(r.out.includes('下一条：b2'), 'beta 下一条任务正确');
    check(r.out.includes('下一条：a1'), 'alpha 下一条任务正确');
  });
}

function caseEighteen() {
  process.stdout.write('\n[18] resume 空目录、缺 state 与 JSON\n');
  withFixture('empty-project', (p) => {
    run(p, ['init']);
    let r = run(p, ['resume']);
    check(r.code === 0, '空目录退出码 0');
    check(r.out.includes('没有在途变更'), '空目录给出可读说明');

    run(p, ['new', 'no-state']);
    fs.rmSync(path.join(p, 'openspec/changes/no-state/state.md'));
    fs.writeFileSync(path.join(p, 'openspec/changes/no-state/tasks.md'), '- [ ] n1\n', 'utf8');
    r = run(p, ['resume']);
    check(r.out.includes('[未声明]'), '缺 state.md 显示未声明');

    r = run(p, ['resume', '--json']);
    let data = null;
    try {
      data = JSON.parse(r.out.slice(r.out.indexOf('{')));
    } catch {
      data = null;
    }
    check(data !== null, '--json 输出可解析');
    if (data) {
      check(data.tool && typeof data.tool.entryExecutable === 'boolean', '包含入口可执行状态');
      check(data.changes.length === 1, '变更数量为 1');
      check(data.changes[0].mode === '未声明', 'JSON 模式为未声明');
      check(data.changes[0].nextTask === 'n1', 'JSON 下一条任务正确');
    }
  });
}

function caseNineteen() {
  process.stdout.write('\n[19] 入口不可执行时 node 仍可用\n');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wbspec-noexec-'));
  try {
    const bin = path.join(tmp, 'bin');
    fs.mkdirSync(bin);
    fs.copyFileSync(WB, path.join(bin, 'wbspec'));
    fs.copyFileSync(WB_CJS, path.join(bin, 'wbspec.cjs'));
    fs.chmodSync(path.join(bin, 'wbspec'), 0o644);
    runNode(tmp, path.join(bin, 'wbspec.cjs'), ['init']);
    const r = runNode(tmp, path.join(bin, 'wbspec.cjs'), ['resume']);
    check(r.code === 0, 'node 直跑退出码 0');
    check(r.out.includes('入口不可执行'), '报告入口不可执行');
    check(r.out.includes('node'), '给出 node 调用提示');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

const cases = [
  caseOne,
  caseTwo,
  caseThree,
  caseFour,
  caseFive,
  caseSix,
  caseSeven,
  caseEight,
  caseNine,
  caseTen,
  caseEleven,
  caseTwelve,
  caseThirteen,
  caseFourteen,
  caseFifteen,
  caseSixteen,
  caseSeventeen,
  caseEighteen,
  caseNineteen,
];

process.stdout.write(`wbspec 回归测试（工具: ${WB}）\n`);
for (const fn of cases) fn();

process.stdout.write(`\n结果: 通过 ${passed}，失败 ${failures.length}\n`);
if (failures.length) {
  for (const f of failures) process.stdout.write(`  ! ${f}\n`);
  process.exit(1);
}
