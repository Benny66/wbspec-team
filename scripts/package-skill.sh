#!/bin/sh
# 打独立技能包：dist/workbuddy-spec-pipeline-<version>.zip
# 包内自带 bin/wbspec，解压到 ~/.codebuddy/skills/ 即可单独使用。
set -eu

ROOT=$(cd "$(dirname "$0")/.." && pwd)
NAME=workbuddy-spec-pipeline
SRC="$ROOT/workbuddy-team/skills/$NAME"
BIN="$ROOT/workbuddy-team/bin"
VERSION=$(node -p "require('$ROOT/workbuddy-team/.codebuddy-plugin/plugin.json').version")
STAGE="$ROOT/dist/$NAME"
ZIP="$ROOT/dist/$NAME-$VERSION.zip"
TMP=""

trap 'rm -rf "$TMP" "$STAGE"' EXIT

if [ ! -f "$SRC/SKILL.md" ]; then
  echo "package-skill: 找不到 $SRC/SKILL.md" >&2
  exit 1
fi

rm -rf "$STAGE" "$ZIP"
mkdir -p "$STAGE/bin" "$ROOT/dist"
cp -R "$SRC/." "$STAGE/"
cp "$BIN/wbspec" "$BIN/wbspec.cjs" "$STAGE/bin/"
chmod +x "$STAGE/bin/wbspec"

TMP=$(mktemp -d)
(
  cd "$TMP"
  node "$STAGE/bin/wbspec.cjs" init >/dev/null
  node "$STAGE/bin/wbspec.cjs" new smoke >/dev/null
  node "$STAGE/bin/wbspec.cjs" status smoke --json >/dev/null
  node "$STAGE/bin/wbspec.cjs" resume >/dev/null
)

TOOL_VERSION=$(node "$STAGE/bin/wbspec.cjs" --version)
if [ "$TOOL_VERSION" != "$VERSION" ]; then
  echo "package-skill: 工具版本 $TOOL_VERSION 与包版本 $VERSION 不一致" >&2
  exit 1
fi

(cd "$ROOT/dist" && zip -qr "$(basename "$ZIP")" "$NAME")
echo "已打包 $ZIP"
