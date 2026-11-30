## Why

一次真实交付暴露了三个结构性问题：会话中断后专家指令随上下文消失，流程没有磁盘锚点可以恢复；`wbspec` 入口在部分安装链路下没有执行位，流程停在第一个报错；验收契约只认构建/测试退出码，交互产物必然落到「仅构建通过」，现场只能靠临时调试注入。同时，S 级小需求仍要承担 4 次角色派发与 4 件产物的固定开销。

本次变更把「模式」变成磁盘上的显式状态，给 S 级一条仍保留写/查分离的精简路径，并把验收从退出码扩展到可复现证据与人工确认清单。

## What Changes

- **模式声明落盘**：每个变更的 `state.md` 记录 `standard` / `fast` / `degraded`；主理人开工第一条消息与闸门都必须声明模式。未声明的降档是唯一违规，已声明的降档合法。
- **S 级精简路径**：单文件或 ≤3 个文件、无数据迁移与权限变更、任务 ≤6 条的需求，跳过探路与蓝图，由主理人写 1 条需求 + 任务清单 + `state.md`；**不跳过锻工与验官**。
- **不设 XS**：任何档位都不允许主理人直接写应用代码，写与查始终分离。
- **闸门每次阻塞、内容按档裁剪**：S 只报「做成什么 / 用什么技术 / 怎么算做完 / 范围」；M/L 保留现有七段摘要。
- **工具调用阶梯**：`wbspec` 不可执行时依次尝试 `sh <pkg>/bin/wbspec`、`node <pkg>/bin/wbspec.cjs`，全部失败才声明降级，不再停在第一个报错。
- **`wbspec resume`**：不带变更名即可列出在途变更、模式、完成数与下一条未勾选任务。
- **初始化交接说明**：`wbspec init` 生成 `openspec/AGENTS.md`（已存在不覆盖）；`wbspec new` 生成 `state.md` 模板。
- **验收分层**：构建 / 逻辑 / 交互 / 视觉四层；带界面或交互的变更必须在 `tasks.md` 中提交可重复执行的冒烟脚本；未自动覆盖的场景进入「待人工确认」清单，禁止用「通过」概括。
- **日志位置不变**：验收日志继续写 `/tmp`，可复现性由提交进项目的冒烟脚本保证。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `spec-pipeline`: 新增模式声明与 S 级精简路径；闸门内容按档裁剪但始终阻塞；断点续跑改用 `wbspec resume` 与 `state.md`。
- `delivery-quality-gate`: 新增验收分层与交互冒烟脚本要求；归档摘要必须列出未覆盖场景与人工确认项。
- `native-spec-toolchain`: 新增调用降级阶梯、`resume` 命令、`init` 交接说明与 `new` 的 `state.md` 模板。
- `expert-team-roles`: S 级精简路径下允许主理人编写最小规格；明确任何档位都不得跳过锻工与验官。

## Impact

- 专家定义：`workbuddy-team/agents/workbuddy-team-lead.md`、`workbuddy-architect.md`、`workbuddy-builder.md`、`workbuddy-checker.md`、`skills/workbuddy-spec-pipeline/SKILL.md`
- 工具与自检：`workbuddy-team/bin/wbspec.cjs`、`tests/run.cjs`、`scripts/validate_expert.py`
- 文档：根 `README.md`、`workbuddy-team/README.md`
- 项目侧新增产物：`openspec/AGENTS.md`、`openspec/changes/<name>/state.md`
- 不在范围：版本号与市场发布（市场审核中）；不引入任何三方依赖；不修改协议 schema 与四件产物模板。
