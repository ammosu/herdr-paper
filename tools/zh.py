"""把 Herdr 內建模組複製成 zh-<名稱>，介面文字換成繁體中文。

Herdr 更新後重跑即可（每次都從目前內建版本重新產生）：
    python3 -I tools/zh.py
"""
import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

H = Path.home() / ".config/herdr-app"
MODS = ["sheet-side", "sheet-pane", "menu", "new-menu", "files", "changes", "toast", "confirm",
        "prompt", "picker", "help", "workspace-chrome", "machine-add", "worktree"]

# 整句（含空白、夠長、不會是程式判斷用的值）：原文出現在哪都直接換，樣板字串也適用。長的先換。
PHRASES = {
    'Agents on ${m.name} stop when you disconnect': '${m.name} 上的 AI 代理會在中斷連線時停止',
    'Open the setting on ${mac.name}': '在 ${mac.name} 上打開設定',
    'Run this on ${m.name} once:': '在 ${m.name} 上執行一次：',
    '${mac.name} is a Mac: allow its folders once': '${mac.name} 是 Mac：請先允許一次資料夾存取',
    'Send back to ${parent.name || parent.address}': '送回 ${parent.name || parent.address}',
    'earlier: ${r.count} quiet space${r.count > 1 ? "s" : ""}': '較早：${r.count} 個沒有動靜的工作區',
    'new space on ${r.machine}': '在 ${r.machine} 開新工作區',
    '${m} needs a login: run ${login}. Click for Copy.': '${m} 需要登入：執行 ${login}。點一下複製。',
    'New space on ${m ?? "this computer"}': '在 ${m ?? "這台電腦"} 開新工作區',
    'Sort agents: ': '排序 AI 代理：',
    ' is not in a git repository.': ' 不在 git 儲存庫中。',
    'A new space on a checkout in ${tilde(this.root, this.userHome)}/${r.name}/. A branch that exists is checked out; a new one starts from here.':
        '在 ${tilde(this.root, this.userHome)}/${r.name}/ 建立 checkout 並開新工作區。已有的分支直接 checkout，新分支從這裡開始。',
    'Closes the space and deletes ${tilde(r.top, this.userHome)}. The branch stays.': '關閉工作區並刪除 ${tilde(r.top, this.userHome)}，分支會保留。',
    "Couldn't check submodule ${m.name}.": '無法檢查子模組 ${m.name}。',
    'Remove worktree ${s?.name ?? ""}?': '移除工作樹 ${s?.name ?? ""}？',
    'Submodule ${this.unpushed.join(", ")} has commits that aren\'t pushed anywhere: they will be lost.':
        '子模組 ${this.unpushed.join(", ")} 有尚未推送的提交，將會遺失。',
    'This worktree is locked: ': '這個工作樹已鎖定：',
    'Commit failed: ': '提交失敗：',
    'Zoomed · ${all.filter(o => o.tab === p.tab).length} panes': '已放大・${all.filter(o => o.tab === p.tab).length} 個窗格',
    '`${needs} ${needs === 1 ? "needs" : "need"} you`': '`${needs} 個等你回覆`',
    'Agents show up here once they report their status.': 'AI 代理回報狀態後會出現在這裡。',
    'Agents stop when you disconnect. Click for the fix.': '中斷連線時 AI 代理會停止。點一下看解法。',
    'Binary file changed': '二進位檔已變更',
    'Binary file · no text diff': '二進位檔・沒有文字差異',
    'Binary file · no text preview': '二進位檔・無法預覽文字',
    'Cannot list this folder': '無法列出這個資料夾',
    'Cannot preview this diff (too large or unreadable)': '無法預覽這份差異（太大或無法讀取）',
    'Cannot preview this file (binary, too large, or unreadable)': '無法預覽這個檔案（二進位、太大或無法讀取）',
    'Checking installed agents…': '正在檢查已安裝的 AI 代理…',
    'Could not check installed agents': '無法檢查已安裝的 AI 代理',
    'Could not find the remote home folder.': '找不到遠端的家目錄。',
    'File list limited to 500 entries per folder and 5,000 total': '檔案清單上限：每個資料夾 500 筆、總共 5,000 筆',
    'Go to a tab, space or agent…': '前往分頁、工作區或 AI 代理…',
    "It changed since this opened. Enter again removes it anyway.": '打開後內容有變動，再按一次 Enter 仍會移除。',
    'It has uncommitted changes: they will be lost.': '有尚未提交的變更，將會遺失。',
    "It's open on the Mac's screen.": '已經在 Mac 的螢幕上打開。',
    'Older versions and agents inside tmux may not report it.': '舊版本或在 tmux 裡的 AI 代理可能不會回報。',
    'Select a file to view its changes': '選一個檔案查看變更',
    'Showing the first 1,000 changed files': '只顯示前 1,000 個變更的檔案',
    "The space's terminals haven't stopped yet. Press Enter to check again.": '工作區的終端機還沒停止，按 Enter 再檢查一次。',
    "This is the repository's main checkout, not a worktree.": '這是儲存庫的主要 checkout，不是工作樹。',
    'This machine was rebuilt or replaced. Click to connect to the new one.': '這台機器已重建或更換，點一下連到新的機器。',
    'Or type how ssh reaches it': '或輸入 ssh 怎麼連到它',
    'Your ssh config lists no hosts': '你的 ssh 設定裡沒有主機',
    'Use Herdr right-click menu': '使用 Herdr 的右鍵選單',
    'Send right-clicks to pane': '右鍵交給窗格裡的程式',
    'No uncommitted changes': '沒有未提交的變更',
    'No text diff available': '沒有文字差異',
    'This file is no longer available': '這個檔案已經不存在',
    'No matching worktrees.': '沒有符合的工作樹。',
    'This worktree is locked.': '這個工作樹已鎖定。',
    'Reading ~/.ssh/config…': '讀取 ~/.ssh/config…',
    'From your ssh config': '來自你的 ssh 設定',
    'Type a branch name.': '輸入分支名稱。',
    'Type to filter…': '輸入以篩選…',
    'Loading changes…': '載入變更中…',
    'Loading files…': '載入檔案中…',
    'Loading file…': '載入檔案中…',
    'Theme: atom one dark': '主題：atom one dark',
    'Theme: graphite': '主題：graphite',
    'Theme: moss': '主題：moss',
    'Theme: ink': '主題：ink',
    'Not a git repository': '不是 git 儲存庫',
    'Grouped by space': '依工作區分組',
    'Couldn\'t connect.': '無法連線。',
}

# 單字或短語：只換整個引號裡剛好是它的字串
WORDS = {
    "Add": "新增", "Add a machine": "新增機器", "Add machine": "新增機器", "Added": "已新增",
    "Agents": "AI 代理", "Are you sure?": "確定嗎？", "Cancel": "取消", "Changes": "變更",
    "Close": "關閉", "Close pane": "關閉窗格", "Close space?": "關閉工作區？", "Close tab": "關閉分頁",
    "Color": "顏色", "Commit": "提交", "Commit message": "提交訊息", "Committing…": "提交中…",
    "Confirm": "確認", "Connect": "連線", "Connecting": "連線中", "Connecting…": "連線中…",
    "Copied": "已複製", "Copy": "複製", "Done": "完成", "Expand sidebar": "展開側欄",
    "Files": "檔案", "Fold sidebar": "收合側欄", "Go to…": "前往…", "Hide helpers": "隱藏子代理",
    "Hide sidebar": "隱藏側欄", "Idle": "閒置", "Keybinds": "快捷鍵", "Loading…": "載入中…",
    "Manage machines": "管理機器", "Name": "名稱", "Needs you": "等你回覆", "New space": "新工作區",
    "New space there": "在那裡開新工作區", "New tab": "新分頁", "New worktree": "新工作樹",
    "New worktree…": "新工作樹…", "No files": "沒有檔案", "No folder": "沒有資料夾",
    "Open worktree": "開啟工作樹", "Open worktree\\u2026": "開啟工作樹…", "Pin to the top": "釘選到最上面",
    "Pinned": "已釘選", "Priority": "依優先順序", "Remove worktree": "移除工作樹", "Rename": "重新命名",
    "Save": "儲存", "Search or run": "搜尋或執行", "Settings": "設定", "Show all panes": "顯示所有窗格",
    "Show helpers": "顯示子代理", "Spaces": "工作區", "Split down": "向下分割", "Split right": "向右分割",
    "Start an agent": "啟動 AI 代理", "Terminal": "終端機", "This computer": "這台電腦",
    "This folder": "這個資料夾", "Unpin": "取消釘選", "Working": "工作中", "Zoom": "放大",
    "Blue": "藍", "Cyan": "青", "Green": "綠", "Magenta": "洋紅", "Red": "紅", "Yellow": "黃",
    "Minimize": "最小化", "Maximize": "最大化", "Restore": "還原", "Close window": "關閉視窗",
    "Show sidebar": "顯示側欄",
    "branch name": "分支名稱", "esc close": "Esc 關閉", "filter worktrees": "篩選工作樹",
    "main checkout": "主要 checkout", "needs you": "等你回覆", "new space": "新工作區",
    "new tab": "新分頁", "not installed": "未安裝", "terminal": "終端機",
}


def build():
    names = [m for m in MODS if (H / "mods" / m).is_dir()]
    zh = {m: f"zh-{m}" for m in names}
    for m in names:
        # 先在暫存目錄改好再搬進去，避免 Herdr 看到改到一半的資料夾就自動擺進版型
        src, final = H / "mods" / m, H / "mods" / zh[m]
        dst = Path(tempfile.mkdtemp()) / zh[m]
        shutil.copytree(src, dst, ignore=shutil.ignore_patterns("gpui-kit.d.ts", "jsconfig.json"))
        for f in dst.rglob("*.js"):
            s = f.read_text()
            for a, b in sorted(PHRASES.items(), key=lambda kv: -len(kv[0])):
                s = s.replace(a, b)
            for a, b in WORDS.items():
                for q in ('"', "'", "`"):
                    s = s.replace(f"{q}{a}{q}", f"{q}{b}{q}")
            # 自己的素材路徑，與對其他中文版模組的呼叫
            for o, n in zh.items():
                s = s.replace(f"mods/{o}/", f"mods/{n}/")
                s = re.sub(rf'(\bmod:\s*)"{re.escape(o)}"', rf'\1"{n}"', s)
                s = re.sub(rf'("mod\.open",\s*\{{\s*name:\s*)"{re.escape(o)}"', rf'\1"{n}"', s)
                s = s.replace(f'"mod.open:{o}"', f'"mod.open:{n}"')
            f.write_text(s)
        mj = dst / "mod.json"
        if mj.exists():
            j = json.loads(mj.read_text())
            j["place"] = "none"
            mj.write_text(json.dumps(j, ensure_ascii=False))
        if final.exists():
            shutil.rmtree(final)
        shutil.move(str(dst), str(final))
    bad = []
    for m in names:
        r = subprocess.run(["herdr-app", "check", str(H / "mods" / zh[m])], capture_output=True, text=True)
        if r.returncode != 0:
            bad.append((zh[m], (r.stdout + r.stderr).strip().splitlines()[-3:]))
    print(f"產生 {len(names)} 個中文版模組；檢查失敗 {len(bad)} 個")
    for b in bad:
        print(" ", b)
    return zh


if __name__ == "__main__":
    build()
