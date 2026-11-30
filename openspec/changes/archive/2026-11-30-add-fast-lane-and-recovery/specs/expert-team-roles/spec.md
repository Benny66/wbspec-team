## MODIFIED Requirements

### Requirement: 固定角色编制

系统 SHALL 提供五个角色，职责不可合并、不可越界：`workbuddy-lead`（编排与用户交互）、`workbuddy-explorer`（需求澄清）、`workbuddy-architect`（产出规格文档）、`workbuddy-builder`（写代码）、`workbuddy-checker`（验收）。

`fast` 模式 MAY 跳过 `workbuddy-explorer` 与 `workbuddy-architect`，由 `workbuddy-lead` 编写最小规格（一个能力下的一条需求与 `tasks.md`）。任何档位 MUST NOT 跳过 `workbuddy-builder` 与 `workbuddy-checker`，MUST NOT 允许 `workbuddy-lead` 直接编写应用代码。

#### Scenario: 角色清单完整

- **WHEN** 用户安装本专家
- **THEN** `~/.codebuddy/agents/` 下存在五个 `workbuddy-*.md` 文件，且每个文件都有 `name`、`description`、`agentMode`、`tools` 四个字段

#### Scenario: 标准模式职责不重叠

- **WHEN** 检视 `standard` 模式下任一角色文件的系统提示词
- **THEN** 该文件只声明一个阶段的主要职责，不包含其他阶段的核心动作

#### Scenario: 快车道的最小规格例外

- **WHEN** 变更以 `fast` 模式推进
- **THEN** 主理人可写 `state.md`、一条需求与任务清单，但应用代码仍由锻工编写、验官验收

#### Scenario: 任何档位不得自写自验

- **WHEN** 变更规模很小或用户表示希望直接做完
- **THEN** 主理人仍派发锻工与验官，不以任何理由合并写与查
