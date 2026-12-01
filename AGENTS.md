# 仓库约定

本仓库维护 WorkBuddy 交付团专家包（`workbuddy-team/`）。改包前先读这份约定。

## 版本与发版

- 每次改动 `workbuddy-team/` 都必须同时更新两处版本号，并保持相等：
  - `workbuddy-team/.codebuddy-plugin/plugin.json` 的 `version`
  - `workbuddy-team/bin/wbspec.cjs` 的 `VERSION`
- 新功能升 minor，修复升 patch。当前版本：`1.1.1`。
- 版本变化后必须重新打包，不要提交或上传旧包。压缩包文件名必须带版本号，版本从 `plugin.json` 读取，不手写：

```bash
VERSION=$(node -p "require('./workbuddy-team/.codebuddy-plugin/plugin.json').version")
mkdir -p dist
rm -f "dist/workbuddy-dev-team-${VERSION}.zip"
zip -r "dist/workbuddy-dev-team-${VERSION}.zip" workbuddy-team -x "*.DS_Store"
```

- `dist/` 被 git 忽略；提审与分发使用最新 zip（如 `dist/workbuddy-dev-team-<version>.zip`）。

## 独立技能包

技能 `workbuddy-spec-pipeline` 可以单独分发，包内自带 `bin/wbspec`，不依赖整个专家包：

```bash
sh scripts/package-skill.sh
```

产物是 `dist/workbuddy-spec-pipeline-<version>.zip`，内部根目录为 `workbuddy-spec-pipeline/`；解压到 `~/.codebuddy/skills/` 即可单独使用。

## 验证

```bash
node tests/run.cjs
python3 scripts/validate_expert.py
openspec validate --all --strict
```

三条都通过再提交。涉及 `fast` 流程时，额外在临时项目走一遍 `new` → `validate` → `resume` → `archive`。

## 归档

- 用 `node workbuddy-team/bin/wbspec.cjs archive <change>` 归档，不要手工移动目录或拼接主规格。
- 归档会写 `spec.md.bak` 并输出 `+N / ~N / -N` 对账单；两者都保留。

## 约束

- `wbspec` 只用 Node 标准库，不引入三方依赖、不联网。
- 不修改 `skills/workbuddy-spec-pipeline/references/protocol/` 里的 schema 与四个模板；与上游格式兼容是硬要求。
- 不提交 `dist/`、`node_modules/`、`__pycache__/`。
- 专家指令与 OpenSpec 产物用中文；代码标识符、路径与命令保持原样。
