## 1. wbspec 工具（bin/wbspec.cjs）

- [x] 1.1 `init` 在 `openspec/AGENTS.md` 不存在时写入交接说明，已存在时跳过并提示，保持幂等
- [x] 1.2 `new` 在变更目录写入 `state.md` 模板（`mode: 未声明`、档位、形态、技术栈、验收方式、更新日期）
- [x] 1.3 实现 `resume [--json]`：扫描 `openspec/changes/`（排除 `archive/`），读 `state.md` 模式与 `tasks.md` 计数，输出环境行、按更新时间排序的变更列表与各自下一条未勾选任务；空目录退出码 0
- [x] 1.4 更新命令分发与 usage：加入 `resume`，说明它不需要变更名，并保留 `--version` / `--help`

## 2. 回归测试（tests/run.cjs）

- [x] 2.1 新增用例：`init` 生成 `AGENTS.md`，二次初始化不覆盖已有内容
- [x] 2.2 新增用例：`new` 生成 `state.md` 且 `mode` 为未声明占位值，重名仍以非 0 退出
- [x] 2.3 新增用例：`resume` 列出两个在途变更并按更新时间排序，完成数与下一条任务正确
- [x] 2.4 新增用例：`resume` 空目录退出 0、缺 `state.md` 显示未声明、`--json` 输出可解析
- [x] 2.5 运行 `node tests/run.cjs`，原有用例与新增用例全部通过

## 3. 主理人提示词（agents/workbuddy-team-lead.md）

- [x] 3.1 阶段 0 改为调用阶梯（`wbspec` → `sh <pkg>/bin/wbspec` → `node <pkg>/bin/wbspec.cjs` → 声明降级），开工先跑 `resume` 查在途变更，填写 `state.md`，首条消息声明模式、变更名与恢复口令
- [x] 3.2 阶段 1-2 支持 `fast`：跳过探路与蓝图，主理人写一条需求 + `tasks.md`；`standard` 保持四件产物；自检按模式执行
- [x] 3.3 阶段 3 闸门按模式裁剪（`fast` 五行、`standard` 七段），两种模式都必须停下等待批准，删除任何「可直接批准」的余地
- [x] 3.4 阶段 4-5 明确任何档位不得跳过锻工与验官；验收按构建/逻辑/交互/视觉四层记录，未覆盖层进入待人工确认，禁止用「全部通过」收尾
- [x] 3.5 中断恢复改为先跑 `resume` 再动作，报告已完成/剩余任务数，按 `state.md` 与 `tasks.md` 续跑
- [x] 3.6 铁律与边界新增：不设 XS、不直接写应用代码、未声明的降档即违规、`fast` 例外只覆盖最小规格

## 4. 成员提示词

- [x] 4.1 `agents/workbuddy-architect.md`：`standard` 模式下，带界面或交互的需求必须在 `tasks.md` 中写一条「提交冒烟脚本」任务，并给出命令与落盘路径
- [x] 4.2 `agents/workbuddy-builder.md`：按任务提交冒烟脚本并保留；不得用临时调试钩子充当证据；脚本必须能由一条命令重复执行
- [x] 4.3 `agents/workbuddy-checker.md`：输出四层覆盖表，支持第五种结论 `通过（含待人工确认）`，执行已提交冒烟脚本，列缺用例，日志写 `/tmp` 并在报告给出路径

## 5. 流水线技能（skills/workbuddy-spec-pipeline/SKILL.md）

- [x] 5.1 零、运行环境：加入三级调用阶梯与 `resume`，不再把 PATH 与执行位当作前提
- [x] 5.2 一、产物与顺序：补充 `fast` 产物集（`state.md` + 一条需求 + `tasks.md`），说明不产出 proposal / design 仍可 validate 与 archive
- [x] 5.3 二、阶段与闸门：补充模式声明、`fast` 准入硬条件、闸门按模式裁剪且始终阻塞；四、验收证据补充四层覆盖、第五种结论、冒烟脚本与 `/tmp` 日志

## 6. 文档

- [x] 6.1 根 `README.md`：补充 S 快车道、`resume`、调用阶梯、无 XS 与验收分层
- [x] 6.2 `workbuddy-team/README.md`：命令表补 `resume`，产物补 `state.md` 与 `AGENTS.md`，说明执行位不可靠
- [x] 6.3 `docs/install.md`：工具能力表补 `resume` 与 `init` / `new` 新行为，更新测试与自检的用例数字

## 7. 自检与验收

- [x] 7.1 `scripts/validate_expert.py` 增加提示词关键规则检查：`fast` 准入、闸门必停、`resume` 阶梯、无 XS、四层验收
- [x] 7.2 运行 `python3 scripts/validate_expert.py`，原有检查与新增检查全部通过
- [x] 7.3 在临时目录手工冒烟 `init` → `new` → 填 `state.md` → `resume`，分别用 `wbspec`、`sh`、`node` 三种方式确认可用
- [x] 7.4 走查一次 `fast` 流程：确认只派锻工与验官、闸门停止、归档摘要含待人工确认项
