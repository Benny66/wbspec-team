# spec-pipeline Specification

## Purpose
TBD - created by archiving change add-workbuddy-expert-team. Update Purpose after archive.

## Requirements

### Requirement: 单句需求启动

用户只提供一句自然语言需求即可启动完整流程。系统 MUST 从该描述推导 kebab-case 的 change 名称并创建变更目录，MUST NOT 在无歧义情况下先追问名称。

#### Scenario: 一句话启动

- **WHEN** 用户说"帮我做一个带登录的待办应用"
- **THEN** 系统创建 `openspec/changes/<推导出的名称>/` 并进入探索阶段，不要求用户提供变更名

#### Scenario: 需求不可推导时澄清

- **WHEN** 用户只说"做点东西"这类无法推导目标的内容
- **THEN** 系统提出一个开放式问题澄清需求，且不创建空变更目录

#### Scenario: 同名变更已存在

- **WHEN** 推导出的 change 名称与现存活跃变更重复
- **THEN** 系统询问是继续该变更还是另起新名，不静默覆盖

### Requirement: 阶段顺序

流程 MUST 按 `探索 → 规格 → 批准闸门 → 实现 → 验收 → 归档` 的顺序推进。任一阶段未产出其必需产物时，后续阶段 MUST NOT 开始。必需产物按模式确定：`standard` 为 proposal / specs / design / tasks；`fast` 为 specs / tasks / state。`fast` 模式 MUST NOT 跳过闸门、实现或验收。

#### Scenario: 未批准不得实现

- **WHEN** 规格阶段刚完成、用户尚未批准
- **THEN** 系统停留在闸门处，不修改任何应用代码

#### Scenario: 规格缺失时阻塞

- **WHEN** `wbspec status` 显示 `tasks` 尚未完成而 lead 试图进入实现阶段
- **THEN** 系统回到规格阶段补齐产物，而不是直接开始写代码

#### Scenario: 快车道不跳过闸门

- **WHEN** 某个 S 级变更以 `fast` 模式推进
- **THEN** 系统仍输出闸门摘要并等待用户批准，批准后才派发实现

### Requirement: 唯一人工闸门

规格阶段完成时，系统 MUST 输出一页摘要供用户批准，除此之外的整条流水线 MUST NOT 请求用户确认，除非触发升级条件。摘要内容按模式裁剪：

- `fast`：模式、做成什么、用什么技术、怎么算做完、范围（含不做什么）
- `standard`：模式、档位、已定口径、推断口径（待确认）、范围、非目标、任务分解、风险与假设

两种模式都 MUST 停下等待用户批准，MUST NOT 以「需求简单」「用户说过直接做」为由跳过。

#### Scenario: 闸门输出摘要

- **WHEN** 当前模式要求的产物全部就绪
- **THEN** 系统输出对应模式的摘要，并明确等待用户批准

#### Scenario: 批准后不再打扰

- **WHEN** 用户回复批准
- **THEN** 系统连续执行实现、验收、归档，中途不再要求确认

#### Scenario: 闸门前的提问不含糊

- **WHEN** 摘要中存在未决假设或推断口径
- **THEN** 该内容被显式列出而不是隐去，便于用户在该次批准中一并纠正

#### Scenario: 不得自行批准

- **WHEN** 用户尚未回复批准
- **THEN** 系统不开始实现，也不把「用户没有反对」当作批准

### Requirement: 失败回退边

流程 MUST 支持三条回退路径：需求本身不成立时终止并说明原因；实现暴露设计缺陷时回到规格阶段更新 `design.md` 与 `tasks.md`；验收失败时回到实现阶段。

#### Scenario: 设计缺陷回写规格

- **WHEN** builder 发现 `design.md` 中的方案无法实现
- **THEN** 流程回到 architect 更新设计文档，且更新后的设计被记录，避免下一轮重复撞墙

#### Scenario: 验收失败回到实现

- **WHEN** checker 报告失败证据
- **THEN** 流程回到 builder，且 builder 收到的输入包含失败命令与关键输出

#### Scenario: 终止条件

- **WHEN** 探索发现需求与现有系统能力冲突且无法通过本变更解决
- **THEN** 系统停止推进并说明冲突点，保留已产出文档供后续参考

### Requirement: 断点续跑

流程 MUST 以 `tasks.md` 的勾选状态作为进度真源。会话中断或换会话后，系统 MUST 先运行 `wbspec resume`（不可执行时用 `sh` 或 `node` 调用同一入口）读取在途变更、模式与任务计数，报告「已完成 N / 剩余 M」，再从第一个未完成任务继续，MUST NOT 重做已完成任务。

#### Scenario: 中断后继续

- **WHEN** 用户在实现到一半后关闭会话，之后重新提出继续
- **THEN** 系统先运行 `wbspec resume`，报告模式与已完成/剩余任务数，并从第一个 `- [ ]` 开始执行

#### Scenario: 进度不复算

- **WHEN** 系统恢复运行时
- **THEN** 它不依据对话记忆推断进度，只依据 `tasks.md`、`state.md` 与 `wbspec resume` 的实际状态

#### Scenario: 工具不可用时的判定

- **WHEN** 运行环境没有 Node，或入口不可执行且 `sh` / `node` 兜底都失败
- **THEN** 系统直接按 `tasks.md` 的勾选状态判断进度，说明当前处于降级模式，并在 `state.md` 记录 `mode: degraded`

### Requirement: 归档由 CLI 执行

归档 MUST 通过包内自带的 `wbspec archive <change>` 完成，MUST NOT 手工移动目录、MUST NOT 手工拼接主规格。归档前 MUST 先通过 `wbspec validate`，并校验任务全部勾选。归档过程 MUST 先备份将被修改的主规格，合并后 MUST 输出三项计数的对账单。

#### Scenario: 正常归档

- **WHEN** 所有任务已勾选、验收通过且结构校验无误
- **THEN** 系统执行归档，变更被移入 `openspec/changes/archive/YYYY-MM-DD-<name>/`，主规格同步更新并输出对账单

#### Scenario: 未完成时归档被阻止

- **WHEN** 存在未勾选任务或校验失败
- **THEN** 系统不执行归档、不留下任何文件改动，报告未完成项并要求处理

#### Scenario: 无规格变更的归档

- **WHEN** 该变更为纯工具或文档类改动，不涉及规格变化
- **THEN** 系统使用跳过规格同步的归档方式，并在报告中说明

#### Scenario: 合并对不上号

- **WHEN** delta 中声明的需求在主规格里找不到对应名字
- **THEN** 归档中止，指出该需求名，主规格保持备份前状态

#### Scenario: 降级模式下归档

- **WHEN** 运行环境缺少 Node，只能按协议手工归档
- **THEN** 系统仍先备份主规格，合并后仍输出对账单，不因降级而降低强度

### Requirement: 变更模式声明

每个变更 MUST 在 `openspec/changes/<name>/state.md` 记录 `mode`，取值为 `standard`、`fast` 或 `degraded`。主理人开工第一条消息与每次闸门摘要 MUST 声明当前模式与变更名。模式从 `standard` 降为 `fast`，或因环境不可用降为 `degraded`，MUST 说明理由并写回 `state.md`；未声明的降档 MUST 视为违规。

#### Scenario: 开工声明

- **WHEN** 主理人开始处理一个变更
- **THEN** 第一条消息包含模式、变更名与恢复命令，不省略

#### Scenario: 声明的降档

- **WHEN** 主理人判断某个需求符合 `fast` 条件
- **THEN** 它在开工消息中说明理由，把 `mode: fast` 写入 `state.md`，并按 `fast` 产物集推进

#### Scenario: 未声明的降档

- **WHEN** 主理人跳过探路或蓝图，却没有在消息与 `state.md` 中声明 `fast`
- **THEN** 该行为被判定为违规，必须补声明或回到 `standard` 重新对齐

#### Scenario: 环境降级

- **WHEN** `wbspec` 的所有调用方式都不可用
- **THEN** 系统把 `mode: degraded` 写入 `state.md`，在消息中说明原因，并按协议手工执行

### Requirement: S 级精简路径

同时满足以下条件的需求 MAY 以 `fast` 模式推进：目标文件不超过 3 个、不涉及数据结构或迁移、不涉及鉴权与权限、任务不超过 6 条。`fast` 模式 MUST 只产出 `state.md`、一个能力下的一条需求规格与 `tasks.md`，MUST NOT 产出 `proposal.md` 与 `design.md`。`fast` 模式 MUST 由主理人编写最小规格，MUST NOT 跳过锻工与验官，MUST NOT 允许主理人直接编写应用代码。

#### Scenario: 符合条件走快车道

- **WHEN** 需求为单页小游戏、单文件工具或单个交互点，且任务不超过 6 条
- **THEN** 主理人声明 `fast`，写 `state.md`、一条需求与任务清单，停下等待批准，然后依次派发锻工与验官

#### Scenario: 超界升档

- **WHEN** 实现过程中发现涉及第 4 个文件、数据结构变更或任务超过 6 条
- **THEN** 主理人把模式升回 `standard`，说明升档原因并补写 proposal / design

#### Scenario: 不得用快车道跳过写查分离

- **WHEN** 变更以 `fast` 模式推进
- **THEN** 应用代码仍由锻工编写、验官验收，主理人不直接修改源码
