#!/bin/bash
# 把 mod/ 與佈景同步到 Herdr 設定目錄，並重寫 assets.js
set -e
root=$(cd "$(dirname "$0")/.." && pwd); H=${HERDR_APP_HOME:-$HOME/.config/herdr-app}
python3 "$root/tools/post.py" >/dev/null
python3 - "$root/mod/paper-agents" <<'PY'
import sys, os, json, re
d = sys.argv[1]; m = {}
for f in sorted(os.listdir(os.path.join(d, "img"))):
    r = re.match(r"(\w+?)_(idle|working|blocked|done)\.png$", f)
    if r: m.setdefault(r[1], []).append(r[2])
open(os.path.join(d, "assets.js"), "w").write("// 由 tools/install.sh 產生：每個角色有哪些狀態圖。\nexport default " + json.dumps(m) + ";\n")
PY
mkdir -p "$H/mods/paper-agents"
rsync -a --delete "$root/mod/paper-agents/" "$H/mods/paper-agents/"
cp "$root/themes-paper-lantern.json" "$H/themes/paper-lantern.json"
[ -f "$root/layout/paper.json" ] && cp "$root/layout/paper.json" "$H/layouts/paper.json"
cp "$root/mod/paper-agents/assets.js" "$root/mod/paper-tabs/assets.js"
for m in paper-projects paper-tabs; do rsync -a --delete --exclude gpui-kit.d.ts --exclude jsconfig.json "$root/mod/$m/" "$H/mods/$m/"; done
# 快捷鍵：紙雕版型裡 Ctrl+Shift+O 開專案
jq '."layout:paper" = ((."layout:paper" // {}) + {"ctrl-shift-o": "mod.open:paper-projects", "ctrl-shift-k": "mod.open:zh-picker"})' "$H/keys.json" > "$H/keys.json.tmp" && mv "$H/keys.json.tmp" "$H/keys.json"
# 中文版內建模組（Herdr 更新後重跑會重新產生）
python3 -I "$root/tools/zh.py" | tail -2
python3 -I "$root/tools/paper_patch.py"
touch "$H/mods/paper-agents/main.js"
for m in paper-agents paper-projects paper-tabs; do herdr-app check "$H/mods/$m" | tail -1; done
