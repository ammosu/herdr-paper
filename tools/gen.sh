#!/bin/bash
# 用 codex exec 生一張圖：gen.sh <輸出檔名> <prompt 檔> [參考圖]
out=$1; pf=$2; ref=$3
dir=$(cd "$(dirname "$0")/.." && pwd)/raw
args=(exec -s workspace-write --skip-git-repo-check -C "$dir" -c service_tier='"fast"')
[ -n "$ref" ] && args+=(-i "$ref")
{ cat "$pf"; echo; echo "請用你的圖片生成功能產生這張圖，存成 ./$out（PNG）。只要產生圖檔，不要寫程式。"; } \
  | codex "${args[@]}" > "$dir/$out.log" 2>&1
[ -f "$dir/$out" ] && echo "OK $out" || echo "FAIL $out"
