"""從中文版內建模組產生摺紙風格的 paper-side（側欄工作區清單）與 paper-pane（窗格標題列）。

要先跑 tools/zh.py。每段替換都會檢查原文還在，Herdr 改版對不上時會直接報錯，不會默默套錯。
"""
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

H = Path.home() / ".config/herdr-app"
ROOT = Path(__file__).resolve().parent.parent
INK, FRONT, BACK, MID = "#2b2240", "#f4ead6", "#5e4630", "#b99a6c"


def patch(text, pairs, where):
    for old, new in pairs:
        if old not in text:
            sys.exit(f"{where}：找不到要替換的原文（Herdr 可能改版了）：\n{old[:200]}")
        text = text.replace(old, new)
    return text


SIDE = {
    "spaces.js": [
        ('import { div, svg } from "gpui-kit";', 'import { div, svg, image } from "gpui-kit";'),
        # 目前所在的工作區：奶油色摺紙標籤＋摺角＋右下紙邊；其他的滑過時微亮
        ("""      .rounded(7)
      .when(on, (el) => el.bg(t.selected))
      .when(!on, (el) => el.hover((s) => s.bg(t.hover)))""",
         f"""      .rounded(4)
      .when(on, (el) => el.bg("{FRONT}").border_b(3).border_r(3).border_color("{BACK}")
        .child(image("mods/paper-tabs/fold.svg").size(10).absolute().top(0).right(0)))
      .when(!on, (el) => el.hover((s) => s.bg("#f4ead622")))"""),
        (".child(div().flex_initial().min_w(SIDE_MIN).truncate().text_color(on ? t.foreground : t.muted)",
         f'.child(div().flex_initial().min_w(SIDE_MIN).truncate().when(on, el => el.font_medium()).text_color(on ? "{INK}" : t.muted)'),
        # 窄欄：選中的也是紙片
        ("""      .when(w.active, (el) => el.bg(t.selected))
      .when(!w.active, (el) => el.hover((s) => s.bg(t.hover)))
      .on_click(() => run("space.select", { id: w.id }))""",
         f"""      .when(w.active, (el) => el.bg("{FRONT}").border_b(2).border_r(2).border_color("{BACK}"))
      .when(!w.active, (el) => el.hover((s) => s.bg("#f4ead622")))
      .on_click(() => run("space.select", {{ id: w.id }}))"""),
    ],
    "main.js": [
        # 區塊標題做成一張小紙條
        ("""  heading(t, title) {
    return h_flex().h(30).flex_none().px(8).items_center().justify_between()
      .text_size(11.5).font_medium().text_color(t.dim).child(title);
  }""",
         f"""  heading(t, title) {{
    const tag = typeof title === "string" && title
      ? div().relative().px(9).py(2).rounded(3).bg("{FRONT}").border_b(2).border_r(2).border_color("{BACK}")
        .text_color("{INK}").font_semibold().child(title)
      : title;
    return h_flex().h(30).flex_none().px(8).items_center().justify_between()
      .text_size(11.5).font_medium().text_color(t.dim).child(tag);
  }}"""),
    ],
}

PANE = [
    ('import { panes, props, run, theme, home } from "herdr";',
     'import { panes, props, run, theme, home } from "herdr";\nimport ASSETS from "./assets.js";\n'
     'const CHAR = { "claude-code": "fox", claude: "fox", codex: "owl", antigravity: "whale", agy: "whale" };\n'
     'function charPic(program, status) {\n'
     '  if (!program?.agent) return null;\n'
     '  const ch = CHAR[program.key] ?? "crane", have = ASSETS[ch] ?? [];\n'
     '  return `mods/paper-agents/img/${ch}_${have.includes(status) ? status : "idle"}.png`;\n'
     '}'),
    # 不跟著程式背景色走：一律用摺紙樣式
    ("    const t = background ? programInk(base, background) : base;",
     f'    const t = {{ ...base, foreground: "{INK}", muted: "{INK}", dim: "#6b5d73", hover: "#2b224018" }};'),
    ("""    const pic = icon(p.program, 14, p.focused ? t.foreground : t.dim);""",
     """    const cpic = charPic(p.program, p.status);
    const pic = cpic ? image(cpic).size(24).flex_none() : icon(p.program, 14, t.foreground);"""),
    ("""      .when(!background, el => el.bg(t.background))
      .text_size(12.5)""",
     """      .relative()
      .child(image("mods/paper-tabs/strip.svg").absolute().top(-8).left(0).w(2400).h(48))
      .text_size(12.5)"""),
    # 名牌：角色＋名稱放在奶油色紙條上
    ("""      .when(Boolean(pic), (el) => el.child(div().flex_none().opacity(p.focused || background ? 1 : 0.6).child(pic)))
      .child(div().flex_none().truncate().max_w(260).font_medium().text_color(p.focused ? t.foreground : t.muted).child(name))""",
     f"""      .child(h_flex().relative().flex_none().h(24).pl(4).pr(14).gap(6).items_center().rounded(3)
        .bg(p.focused ? "{FRONT}" : "#d8c7a6").border_b(2).border_r(2).border_color("{BACK}")
        .child(image("mods/paper-tabs/fold.svg").size(9).absolute().top(0).right(0))
        .when(Boolean(pic), (el) => el.child(div().flex_none().opacity(p.focused ? 1 : 0.75).child(pic)))
        .child(div().flex_none().truncate().max_w(260).font_medium().text_color(t.foreground).child(name)))"""),
    (""".child(div().flex_1().truncate().text_color(t.dim).child(""",
     """.child(div().flex_1().truncate().text_color("#c9bfd8").child("""),
    # 按鈕在深色紙帶上用淺色
    (""".text_color(t.dim)
      .hover((s) => s.bg(t.hover).text_color(t.foreground))""",
     """.text_color("#c9bfd8")
      .hover((s) => s.bg("#f4ead633").text_color("#fff6e6"))"""),
]


def install(name, src, files_patch):
    final = H / "mods" / name
    tmp = Path(tempfile.mkdtemp()) / name
    shutil.copytree(src, tmp, ignore=shutil.ignore_patterns("gpui-kit.d.ts", "jsconfig.json"))
    for f in tmp.rglob("*.js"):
        s = f.read_text().replace(f"mods/{src.name}/", f"mods/{name}/").replace(f'"{src.name}"', f'"{name}"')
        for fname, pairs in files_patch.items():
            if f.name == fname:
                s = patch(s, pairs, f"{name}/{fname}")
        f.write_text(s)
    if "main.js" in files_patch and files_patch.get("_assets"):
        shutil.copy(ROOT / "mod/paper-agents/assets.js", tmp / "assets.js")
    if final.exists():
        shutil.rmtree(final)
    shutil.move(str(tmp), str(final))
    r = subprocess.run(["herdr-app", "check", str(final)], capture_output=True, text=True)
    print((r.stdout + r.stderr).strip().splitlines()[-1])
    if r.returncode != 0:
        sys.exit(1)


if __name__ == "__main__":
    install("paper-side", H / "mods/zh-sheet-side", SIDE)
    install("paper-pane", H / "mods/zh-sheet-pane", {"main.js": PANE, "_assets": True})
