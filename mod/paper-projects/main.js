// 開專案：列出設定的根目錄底下的專案（附說明），點一下開工作區，或直接帶 agent 開。
import { View, div, image } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { spaces, run, theme, exec, home, props, closeOverlay, checking, settings, pickFolder, appHome } from "herdr";

const IMG = "mods/paper-agents/img";
// 要列出的根目錄寫在 ~/.config/herdr-app/paper-roots.json（不放進 repo）：
//   [{ "path": "~/projects", "index": true }, { "path": "~/work", "tag": "work" }]
// index：用該根目錄的 CLAUDE.md 表格（| `名稱` | 用途 |）當說明；tag：清單上的小標籤。
// 沒設定時只有「選其他資料夾…」與之前選過的資料夾。
const LOCAL_ROOTS = "paper-roots.json";
const SKIP = /^(venv|\.venv|node_modules|__pycache__)$/;
// 說明檔第一段：略過標題、空行、引入、表格、程式碼區塊
const SCAN = `cd "$1" 2>/dev/null || exit 0
for d in */; do d=\${d%/}; t=$(stat -c %Y "$d"); [ -e "$d/.git/index" ] && i=$(stat -c %Y "$d/.git/index") && [ "$i" -gt "$t" ] && t=$i
  r=; for f in CLAUDE.md AGENTS.md README.md README.zh-TW.md readme.md; do [ -f "$d/$f" ] || continue
    r=$(awk 'BEGIN{c=0} /^\x60\x60\x60/{c=!c; next} c{next} /^[[:space:]]*$/{next} /^[#@<!>|]/{next} /^---/{next} /This file provides guidance|^README *$|^(zip|cd|pip|npm|git|python|sudo|docker) /{next} length($0)<8{next} {gsub(/\t/," "); gsub(/<[^>]*>/,""); print; exit}' "$d/$f"); [ -n "$r" ] && break; done
  printf "%s\\t%s\\t%s\\n" "$t" "$d" "$r"; done`;
const AGENTS = [
  { key: "claude", argv: ["claude"], pic: "fox", tip: "用 Claude Code 開" },
  { key: "codex", argv: ["codex"], pic: "owl", tip: "用 Codex 開" },
  { key: "agy", argv: ["agy"], pic: "whale", tip: "用 agy 開" },
];
const PAPER = { front: "#f4ead6", mid: "#d9c3a0", back: "#7a5a3c", ink: "#2b2240", soft: "#6b5d73", sel: "#f0b04a" };

// 讀總索引的表格：`名稱` | 用途，與所在的章節。
function parseIndex(md) {
  const info = {};
  let section = "";
  for (const line of md.split("\n")) {
    const h = /^##\s+(.+)/.exec(line);
    if (h) { section = h[1].replace(/\s*[—-].*$/, "").trim(); continue; }
    const row = /^\|\s*(`[^|]+)\|\s*([^|]+)\|/.exec(line);
    const upstream = section.startsWith("外部上游") && line.includes("`");
    if (!row && !upstream) continue;
    const names = [...(row ? row[1] : line).matchAll(/`([^`]+)`/g)].map((m) => m[1]);
    const desc = row ? row[2].trim().replace(/\*\*/g, "") : "外部上游（只當工具用）";
    for (const n of names) if (!/[\s/]/.test(n)) info[n] = { desc, section, upstream };
  }
  return info;
}

const ago = (s) => {
  const d = Math.floor((Date.now() / 1000 - s) / 86400);
  return d < 1 ? "今天" : d < 30 ? `${d} 天前` : d < 365 ? `${Math.floor(d / 30)} 個月前` : `${Math.floor(d / 365)} 年前`;
};

export default class PaperProjects extends View {
  init(_props, cx) {
    this.filter = "";
    this.at = 0;
    this.items = [];
    this.input = InputState.new({ placeholder: "搜尋專案（名稱或用途）" });
    this.input.on("change", (_e, cx) => { this.filter = this.input.value(); this.at = 0; cx.notify(); });
    this.input.on("submit", (_e, cx) => { const r = this.rows()[this.at]; if (r) this.open(r, null); });
    this.input.focus();
    cx.timer.after(400, () => this.input.focus());
    this.handle = cx.focus_handle();
    if (checking()) return;
    cx.spawn(async (cx) => { await this.load(); cx.notify(); });
  }

  async load() {
    const items = [];
    let extra = [];
    const local = await exec("cat", [`${appHome()}/${LOCAL_ROOTS}`]).catch(() => null);
    try { if (local?.code === 0) extra = JSON.parse(local.stdout).filter((r) => typeof r?.path === "string"); } catch {}
    for (const r of extra) {
      const dir = r.path.replace(/^~/, home()).replace(/\/$/, "");
      const md = r.index ? await exec("cat", [`${dir}/CLAUDE.md`]).catch(() => null) : null;
      const info = md?.code === 0 ? parseIndex(md.stdout) : {};
      // 每個資料夾：最近活動時間（資料夾或 git index 較新者）、說明檔的第一段文字
      const ls = await exec("sh", ["-c", SCAN, "sh", dir], { timeout: 20000 }).catch(() => null);
      for (const l of (ls?.stdout ?? "").split("\n").filter(Boolean)) {
        const [t, name, readme] = l.split("\t");
        if (SKIP.test(name)) continue;
        const idx = info[name] ?? null;
        items.push({ name, folder: `${dir}/${name}`, time: Number(t), root: r.tag ?? null, ...(idx ?? {}), desc: idx?.desc ?? ([...(readme ?? "")].slice(0, 120).join("") || undefined) });
      }
    }
    // 之前用「選其他資料夾…」開過的
    for (const f of this.picked()) {
      if (items.some((p) => p.folder === f)) continue;
      const st = await exec("stat", ["-c", "%Y", f]).catch(() => null);
      if (st?.code !== 0) continue;
      items.push({ name: f.split("/").pop(), folder: f, time: Number(st.stdout.trim()), root: f.replace(home(), "~").replace(/\/[^/]+$/, ""), desc: "之前選過的資料夾" });
    }
    this.items = items;
    this.loaded = true;
  }

  picked() {
    try { const v = JSON.parse(localStorage.getItem("picked") ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
  }

  // 系統的資料夾選擇視窗；選好就開，並記起來
  choose(agent, cx) {
    cx.spawn(async () => {
      const folder = await pickFolder({ prompt: "選擇要開的資料夾" }).catch(() => null);
      if (!folder) return this.input.focus();
      localStorage.setItem("picked", JSON.stringify([folder, ...this.picked().filter((f) => f !== folder)].slice(0, 20)));
      this.open({ name: folder.split("/").pop(), folder }, agent);
    });
  }

  close() { closeOverlay(props().overlay); }

  openSpace(folder) { return spaces().find((s) => !s.machine && s.folder.replace(/\/$/, "") === folder); }

  rows() {
    const f = this.filter.trim().toLowerCase();
    const hit = (p) => !f || [p.name, p.desc ?? "", p.section ?? "", p.root ?? ""].join(" ").toLowerCase().includes(f);
    const list = this.items.filter(hit).map((p) => ({ ...p, space: this.openSpace(p.folder) }));
    const rank = (p) => (p.space ? 0 : p.desc && !p.upstream ? 1 : 2);
    return list.sort((a, b) => rank(a) - rank(b) || b.time - a.time);
  }

  open(p, agent) {
    const s = this.openSpace(p.folder);
    if (s && !agent) run("space.select", { id: s.id });
    else if (s) run("tab.new", { space: s.id, folder: p.folder, argv: agent.argv, name: agent.key });
    else run("space.new", { name: p.name, folder: p.folder, ...(agent ? { argv: agent.argv } : {}) });
    this.close();
  }

  row(p, i) {
    const sel = i === this.at;
    const btns = h_flex().gap(4).flex_none().children(AGENTS.map((a) =>
      div().id(`go-${a.key}-${i}`).w(34).h(34).rounded(8).flex().items_center().justify_center().cursor_pointer()
        .bg(sel ? "#ffffff66" : "#00000000").hover((s) => s.bg("#ffffffaa")).tooltip(a.tip)
        .on_click((_e, cx) => { cx.stop_propagation(); this.open(p, a); })
        .child(image(`${IMG}/${a.pic}_idle.png`).w(28).h(28))));
    const tag = p.space ? div().px(6).rounded(8).bg("#7fae6f").text_size(10.5).text_color(PAPER.ink).child("開啟中") : null;
    return h_flex().id(`p-${i}`).px(10).py(6).gap(10).items_center().rounded(8).cursor_pointer()
      .bg(sel ? PAPER.mid : "#00000000").hover((s) => s.bg(sel ? PAPER.mid : "#d9c3a066"))
      .on_mouse_move((_e, cx) => { if (this.at !== i) { this.at = i; cx.notify(); } })
      .on_click(() => this.open(p, null))
      .child(v_flex().flex_1().min_w(0).gap(1)
        .child(h_flex().gap(6).items_center()
          .child(div().text_size(13.5).font_semibold().text_color(p.upstream ? PAPER.soft : PAPER.ink).truncate().child(p.name))
          .when(Boolean(tag), (el) => el.child(tag))
        .when(Boolean(p.root), (el) => el.child(div().px(6).rounded(8).bg("#7d9bd6").text_size(10.5).text_color(PAPER.ink).child(p.root)))
          .child(div().text_size(10.5).text_color(PAPER.soft).flex_none().child(ago(p.time))))
        .when(Boolean(p.desc), (el) => el.child(div().text_size(11.5).text_color(PAPER.soft).truncate().child(p.desc))))
      .child(btns);
  }

  otherRow() {
    const btns = h_flex().gap(4).flex_none().children(AGENTS.map((a) =>
      div().id(`pick-${a.key}`).w(34).h(34).rounded(8).flex().items_center().justify_center().cursor_pointer()
        .hover((st) => st.bg("#ffffffaa")).tooltip(`選資料夾後${a.tip}`)
        .on_click((_e, cx) => { cx.stop_propagation(); this.choose(a, cx); })
        .child(image(`${IMG}/${a.pic}_idle.png`).w(28).h(28))));
    return h_flex().id("pick-other").flex_none().px(10).py(6).gap(10).items_center().rounded(8).cursor_pointer()
      .border_t_1().border_color(PAPER.mid).hover((st) => st.bg("#d9c3a066"))
      .on_click((_e, cx) => this.choose(null, cx))
      .child(div().flex_1().text_size(13.5).font_semibold().text_color(PAPER.ink).child("📁 選其他資料夾…"))
      .child(btns);
  }

  render() {
    const rows = this.rows();
    if (this.at >= rows.length) this.at = Math.max(0, rows.length - 1);
    const shown = rows.slice(0, 80);
    return v_flex().id("pp").track_focus(this.handle).size_full().p(14).gap(10).bg(PAPER.front)
      .on_key_down((e, cx) => {
        if (e.key === "escape") return this.close();
        if (e.key === "down") this.at = Math.min(this.at + 1, shown.length - 1);
        else if (e.key === "up") this.at = Math.max(this.at - 1, 0);
        else if (e.modifiers?.control && ["1", "2", "3"].includes(e.key)) { const r = shown[this.at]; if (r) this.open(r, AGENTS[Number(e.key) - 1]); }
        else return;
        cx.stop_propagation(); cx.notify();
      })
      .child(h_flex().h(38).flex_none().px(12).gap(8).items_center().rounded(9).bg("#fffaf0").border_1().border_color(PAPER.back)
        .child(Input.new(this.input).flex_1().h_full().text_size(13).text_color(PAPER.ink)))
      .child(v_flex().id("pp-list").flex_1().min_h(0).gap(2).overflow_y_scrollbar()
        .children(shown.map((p, i) => this.row(p, i)))
        .when(!rows.length, (el) => el.child(div().p(12).text_size(12).text_color(PAPER.soft).child(this.items.length ? "找不到符合的專案" : this.loaded ? "還沒設定專案資料夾：用下方「選其他資料夾…」，或寫 ~/.config/herdr-app/paper-roots.json" : "讀取中…"))))
      .child(this.otherRow());
  }
}
