# WorkBuddy 交付团：打包与提审

本仓库交付的是一个 **Team 型专家包**，遵循《WorkBuddy 专家开发规范》v2.4。

## 产物位置

```
workbuddy-team/                          ~1.93 MiB
├── .codebuddy-plugin/plugin.json        配置与市场展示信息
├── avatars/                             6 张 512×512 PNG 人物头像（扁平漫画插画风）
├── agents/                              主理人 + 4 名成员
├── bin/
│   ├── wbspec                           工具入口（sh，负责找 node 与传递参数）
│   └── wbspec.cjs                       实现，单文件，只用 Node 标准库
├── skills/workbuddy-spec-pipeline/
│   ├── SKILL.md                         流水线执行细则
│   └── references/
│       ├── protocol/                    冻结的协议资产
│       │   ├── schema.json              产物依赖图
│       │   ├── protocol.md              目录 · 校验 · 合并 · 降级
│       │   ├── SOURCE.md                来源与版本记录
│       │   └── templates/               四个填空模板（逐字节来自上游）
│       └── openspec-skills/             四个官方技能（命令已映射到 wbspec）
├── settings.json
└── README.md

dist/workbuddy-dev-team-<version>.zip    提交用压缩包（文件名带版本号）
dist/workbuddy-spec-pipeline-<version>.zip  独立技能包（自带 wbspec）
scripts/validate_expert.py               规范一致性自检
tests/                                   回归测试与夹具（不随包分发）
```

## 为什么自建工具，而不是内置上游 CLI

上游 `@fission-ai/openspec` 装完是 16 MB、2750 个文件；而它对本专家真正有用的部分只有 7.4 KB 的协议定义（`schema.yaml` 154 行 + 四个模板）。专家只用到七个操作，其中六个是建目录、读文件这类平凡动作。

于是取舍是：**搬规则，不搬实现**。

- 协议原样冻结进 `references/protocol/`，模板逐字节复制，可用 sha256 与上游比对。
- 实现自己写：`bin/wbspec`，一个文件、零三方依赖、不联网。
- 文件格式与上游兼容，用户装了真 CLI 也能 `validate` 通过（已实测双向兼容）。

工具本身把代码与协议压到约 81 KiB / 22 个文件（上游是 3.4 MB / 2750 个文件）；当前整包约 1.93 MiB / 28 个文件，主要来自 6 张 512×512 人物头像。

## 工具能力

| 命令 | 作用 | 失败行为 |
|---|---|---|
| `wbspec init` | 建 `specs/`、`changes/`、`changes/archive/`，生成 `AGENTS.md` | 已存在则跳过；`AGENTS.md` 不覆盖，退出码 0 |
| `wbspec new <name>` | 建变更目录、两行 `.openspec.yaml` 与 `state.md` 模板 | 重名退出码 1，不覆盖 |
| `wbspec resume [--json]` | 在途变更、模式、完成数、下一条任务、入口是否可执行 | 空目录退出码 0；缺 `state.md` 显示未声明 |
| `wbspec status <name> --json` | 产物状态 + 任务计数 | 目录不存在退出码 1 |
| `wbspec validate <name>` | 结构校验，一次列全问题 | 有问题退出码 1，不改文件 |
| `wbspec archive <name>` | 校验 → 备份 → 合并 → 对账单 → 移动 | 任一步失败即中止，零改动 |

归档的三层保护：

1. 校验不过就中止，主规格字节级不变（测试用 sha256 前后比对验证）
2. 合并前把将被修改的主规格备份为 `spec.md.bak`
3. 合并后输出对账单 `+N added / ~N modified / -N removed`，数字来自同一次计算

不实现 `RENAMED` 合并：上游解析器对改名块本身就会报 "no requirement entries parsed"，与其做一个可能改错名字的合并，不如显式拒绝并提示改用 `REMOVED + ADDED`。

## 回归测试

```bash
node tests/run.cjs
```

19 个用例、83 条断言，覆盖：初始化幂等、`AGENTS.md` 不覆盖、`state.md` 模板、`resume` 排序与 JSON、入口不可执行时 `node` 兜底、状态计数、新建能力归档、缺 Purpose 中止、ADDED / MODIFIED / REMOVED 三种合并、对不上号中止、RENAMED 拒绝、重名拒绝、任务格式校验、依赖白名单、`--skip-specs`。

其中三个中止类用例做「执行前后 sha256 比对」，确保"中止 = 零改动"不是口头承诺。

## 规范一致性自检

```bash
python3 scripts/validate_expert.py
```

覆盖规范 10.1 的全部一致性约束与 10.2 的清单项，当前 188 项全部通过，包括：`agentName` / 文件名 / frontmatter / `settings.json` 四方一致、头像尺寸与体积、Agent MD 不含 `tools` 字段、`displayDescription.zh` 长度、主理人含「团队协作机制（铁律）」与 `resume` 阶梯、验官支持 `通过（含待人工确认）`、协议资产完整、包内无 `vendor/`。

## 发版规则

每次改动专家包都必须同时更新 `plugin.json` 的 `version` 与 `bin/wbspec.cjs` 的 `VERSION`，两者保持一致，然后重新打包。新功能升 minor，修复升 patch。专家包与独立技能包都从同一个版本号打包，文件名由 `plugin.json` 的版本号自动拼出。仓库根目录的 `AGENTS.md` 记录了同样的规则与验证命令。

## 打包

```bash
cd <仓库根目录>
VERSION=$(node -p "require('./workbuddy-team/.codebuddy-plugin/plugin.json').version")
mkdir -p dist
rm -f "dist/workbuddy-dev-team-${VERSION}.zip"
zip -r "dist/workbuddy-dev-team-${VERSION}.zip" workbuddy-team -x "*.DS_Store"
sh scripts/package-skill.sh
```

## 独立技能包

`sh scripts/package-skill.sh` 生成 `dist/workbuddy-spec-pipeline-<version>.zip`。包内根目录为 `workbuddy-spec-pipeline/`，自带 `bin/wbspec`，解压到 `~/.codebuddy/skills/` 即可单独使用，不依赖专家包。

## 提交审核

1. 把 `dist/workbuddy-dev-team-<version>.zip` 提交到 WorkBuddy 专家市场。
2. 自动校验（格式、字段、文件完整性、一致性）→ 人工审核（内容质量、安全合规、头像合规）→ 上架。

## 上线前需要手动替换的字段

| 位置 | 字段 | 当前值 |
|---|---|---|
| `plugin.json` | `author.email` | `bennywen@example.com`（占位） |

头像已替换为 6 张扁平漫画插画人物头像（512×512 PNG，单张 ≤500KB），符合规范要求的"漫画/插画风格"，无需再替换。

## 降级路径

唯一外部依赖是 Node.js >= 18。内置市场安装链路可能丢掉 `bin/wbspec` 的执行位，因此不要假设它能直接运行。按阶梯调用：

1. `wbspec --version`
2. `sh <pkg>/bin/wbspec --version`
3. `node <pkg>/bin/wbspec.cjs --version`
4. 三种都失败才声明降级：按 `references/protocol/protocol.md` 第七节手工执行，并在 `state.md` 记录 `mode: degraded`。

手工完成建目录、写产物、校验、归档时，**归档前备份与合并后对账单不可省略**。

已实测：无 Node 时工具给出明确提示；手工归档能正常产出 `.bak` 与对账单。

## 与 OpenSpec 的关系

- 协议（目录结构、产物依赖、delta 语义、校验规则）来自 OpenSpec `spec-driven` v1，冻结在包内，运行时不再依赖上游。
- 文件格式保持兼容，但**同一项目内二选一**：要么全程 `wbspec`，要么全程上游 CLI。
- 不修改 `.codebuddy/skills/openspec-*`（若项目里存在，它们由上游工具生成，会被 `openspec update --force` 覆盖）。
