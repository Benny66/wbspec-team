## MODIFIED Requirements

### Requirement: 零三方依赖且可离线运行

`wbspec` MUST 只使用 Node 标准库，MUST NOT 引入任何 npm 依赖、MUST NOT 发起网络请求。

#### Scenario: 干净环境直接可用

- **WHEN** 在只有 Node（>= 18）的机器上运行 `wbspec --version`
- **THEN** 输出工具版本并返回退出码 0，不触发任何安装步骤

#### Scenario: 无网络时功能完整

- **WHEN** 机器处于断网状态
- **THEN** 全部命令都能正常执行，行为与联网时一致

### Requirement: 初始化与创建变更

`wbspec init` MUST 创建 `openspec/specs/`、`openspec/changes/`、`openspec/changes/archive/` 三个目录，已存在时跳过而不是报错；MUST 在 `openspec/AGENTS.md` 不存在时写入交接说明，已存在时不覆盖。`wbspec new <name>` MUST 创建变更目录，写入含 `schema` 与 `created` 两行的 `.openspec.yaml`，并写入含 `mode`、`档位`、`形态`、`技术栈`、`验收方式` 占位值的 `state.md`。

#### Scenario: 空项目初始化

- **WHEN** 在没有任何 `openspec/` 目录的项目里执行 `wbspec init`
- **THEN** 三个目录与 `AGENTS.md` 被创建，命令返回退出码 0

#### Scenario: 重复初始化幂等

- **WHEN** 对已初始化的项目再次执行 `wbspec init`
- **THEN** 不报错、不覆盖 `AGENTS.md` 与已有内容，退出码仍为 0

#### Scenario: 新变更带状态模板

- **WHEN** 执行 `wbspec new add-snake` 且目录不存在
- **THEN** 变更目录包含 `.openspec.yaml` 与 `state.md`，`state.md` 的 `mode` 为未声明占位值

#### Scenario: 变更重名被拒绝

- **WHEN** 执行 `wbspec new` 且目标目录已存在
- **THEN** 命令以非 0 退出码结束并说明重名，不覆盖已有变更

## ADDED Requirements

### Requirement: 入口不可执行时的调用阶梯

当 `bin/wbspec` 没有执行位或不在 PATH 时，系统 MUST 依次尝试 `sh <pkg>/bin/wbspec` 与 `node <pkg>/bin/wbspec.cjs`，MUST NOT 停在第一个 `permission denied` 报错。三种方式都失败时，MUST 显式声明降级并把 `mode: degraded` 写入 `state.md`。

#### Scenario: 入口无执行位

- **WHEN** 直接运行 `wbspec --version` 返回 `permission denied`
- **THEN** 系统改用 `sh <pkg>/bin/wbspec --version`，并继续后续命令

#### Scenario: 包装脚本也不可用

- **WHEN** `sh` 方式同样失败
- **THEN** 系统改用 `node <pkg>/bin/wbspec.cjs --version`，仍失败才声明降级

#### Scenario: 降级必须可见

- **WHEN** 三种调用方式都失败
- **THEN** 主理人在消息首行声明「降级模式」与原因，按协议手工执行，不在无提示的情况下继续

### Requirement: 在途变更查询

`wbspec resume` MUST 在不指定变更名的情况下扫描 `openspec/changes/`（排除 `archive/`），输出每个在途变更的名称、模式、任务完成数、下一条未勾选任务与最近更新时间。没有在途变更时 MUST 返回退出码 0 并给出可读说明。`--json` MUST 输出机器可读结果。

#### Scenario: 列出在途变更

- **WHEN** `changes/` 下有两个未归档变更
- **THEN** `resume` 按最近更新时间排序列出两者，并给出各自的下一条任务

#### Scenario: 空目录不报错

- **WHEN** `changes/` 下没有未归档变更
- **THEN** 命令输出「没有在途变更」并返回退出码 0

#### Scenario: 状态不完整也能读

- **WHEN** 某个变更缺少 `state.md`
- **THEN** 命令仍列出该变更，模式显示为「未声明」，不中断整次查询
