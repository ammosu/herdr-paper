# herdr-paper：Herdr 紙雕燈箱版型

Herdr 桌面版的自製版型「紙雕燈箱」：側欄的 agent 以多層紙雕角色卡片呈現，依狀態換圖。

| agent | 角色 |
|---|---|
| Claude Code | 狐狸提燈人 |
| Codex | 貓頭鷹學者 |
| agy（Antigravity） | 漂浮小鯨魚 |
| 其他 | 紙鶴 |

狀態：閒置 idle／工作中 working（角色上下浮動）／等你回覆 blocked（光暈閃動）／完成 done。

## 檔案
- `mod/paper-agents/`：Herdr 模組（main.js；`assets.js` 與 `img/` 由安裝腳本產生）
- `mod/paper-projects/`：開專案面板（側欄「＋ 開專案」或 Ctrl+Shift+O）：列出 `~/.config/herdr-app/paper-roots.json` 設定的根目錄底下的專案，說明取自根目錄 CLAUDE.md 的表格或專案自己的 CLAUDE/AGENTS/README；底部「選其他資料夾…」會記住選過的；可直接帶 Claude/Codex/agy 開
- `mod/paper-tabs/`：分頁列（由 sheet-tabs 複製）：風琴摺紙帶底紋（strip.svg）、摺紙標籤＋摺角（fold.svg）、分頁上的角色依狀態換圖
- `tools/zh.py`：把 Herdr 內建模組複製成 `zh-*` 並換成繁體中文（對照表在檔案裡）；Herdr 更新後重跑 `tools/install.sh` 即可同步。設定與歡迎畫面是 Herdr 本體的，無法中文化
- `tools/paper_patch.py`：從中文版內建模組再產生摺紙風格的 `paper-side`（工作區清單：摺紙標籤、紙條標題）與 `paper-pane`（窗格標題列：風琴摺底紋＋摺紙名牌＋角色）；原文對不上時會報錯
- `layout/paper.json`：版型（由內建 main 改出：側欄 320px、背景圖、Agents 區換成 paper-agents）
- `themes-paper-lantern.json`：深靛藍＋暖橘佈景
- `raw/`：codex 生圖原檔與 prompt；`tools/gen.sh` 生一張、`tools/states.sh` 依閒置圖產狀態圖 prompt
- `tools/post.py`：裁切縮圖；`tools/install.sh`：同步到 `~/.config/herdr-app` 並 `herdr-app check`

## 使用
```sh
tools/install.sh                                  # 改完後重裝
herdr-app do layout.switch '{"name":"paper"}'      # 切過去；Ctrl+Shift+L 可切回
```

## 安裝到別台電腦
需要 Herdr 桌面版（`herdr-app`）、`jq`、`rsync`、Python 3 + Pillow。
```sh
tools/install.sh
herdr-app do layout.switch '{"name":"paper"}'
```
開專案面板預設不列任何資料夾，只有「選其他資料夾…」。要列出常用的專案根目錄，建立 `~/.config/herdr-app/paper-roots.json`：
```json
[
  { "path": "~/projects", "index": true },
  { "path": "~/work", "tag": "work" }
]
```
`index: true` 表示讀該根目錄的 `CLAUDE.md` 表格（`| \`專案名\` | 用途 |`）當說明；`tag` 是清單上的小標籤。

## 授權
`mod/paper-tabs/` 改自 Herdr app 的 sheet-tabs，`tools/zh.py` 會在本機從 Herdr 內建模組產生中文版；Herdr app 以 Apache-2.0 授權，全文見 `LICENSE-herdr-app.txt`。角色與背景圖由 codex 生成。
