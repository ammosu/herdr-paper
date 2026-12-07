// 紙雕燈箱風格的 agent 卡片：每種 agent 一個紙雕角色，依狀態換圖。
import { View, div, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { agents, run, theme, settings } from "herdr";
import ASSETS from "./assets.js";

const BASE = "mods/paper-agents/img";
const BG = { path: "mods/paper-agents/bg_side.jpg", w: 1024, h: 1536 };
const CHAR = { "claude-code": "fox", claude: "fox", codex: "owl", antigravity: "whale", agy: "whale" };
const STATE = {
  blocked: { label: "等你回覆", color: "#e0623f", rank: 4 },
  done: { label: "完成", color: "#7fae6f", rank: 3 },
  working: { label: "工作中", color: "#f0b04a", rank: 2 },
  idle: { label: "閒置", color: "#9a9cb5", rank: 1 },
};
const PAPER = { front: "#f4ead6", mid: "#d9c3a0", back: "#7a5a3c", ink: "#2b2240", inkSoft: "#6b5d73", night: "#262040" };

const charOf = (a) => CHAR[a.app] ?? CHAR[a.program?.key] ?? "crane";
function picture(ch, status) {
  const have = ASSETS[ch] ?? [];
  const s = have.includes(status) ? status : "idle";
  return `${BASE}/${ch}_${s}.png`;
}
function ago(ms) {
  if (!ms) return "";
  const m = Math.floor((Date.now() - ms) / 60000);
  if (m < 1) return "剛剛";
  if (m < 60) return `${m} 分`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} 小時` : `${Math.floor(h / 24)} 天`;
}
const clean = (s) => (s ?? "").replace(/^[^\p{L}\p{N}\[(]+/u, "").trim();
const nameOf = (a) => a.pane_name || (a.tab_name && !/^\d+$/.test(a.tab_name) ? a.tab_name : clean(a.title) || a.program?.name || a.address);

export default class PaperAgents extends View {
  init(_props, cx) {
    this.size = null;
    cx.timer.every(60000, (cx) => cx.notify()); // 只為了更新「幾分鐘前」
  }

  card(a) {
    const st = STATE[a.status] ?? STATE.idle;
    const ch = charOf(a);
    let pic = image(picture(ch, a.status)).w(80).h(80).flex_none();
    if (a.status === "working") pic = pic.relative().loop("top", { from: 0, to: -4, period: 1600 });
    const glow = div().absolute().top(8).left(8).w(68).h(68).rounded(34).bg(st.color + "55");
    const halo = a.status === "blocked" ? glow.loop("opacity", { from: 0.25, to: 1, period: 1100 }) : glow.opacity(a.status === "idle" ? 0.35 : 0.8);

    const front = h_flex().relative().mr(6).mb(6).p(8).gap(10).items_center().rounded(10).bg(PAPER.front)
      .border(1).border_color(a.focused ? st.color : "#00000000")
      .child(div().relative().w(88).h(88).flex_none().flex().items_center().justify_center().rounded(8).bg(PAPER.night)
        .border(2).border_color(PAPER.mid).child(halo).child(pic))
      .child(v_flex().flex_1().min_w(0).gap(3)
        .child(div().text_size(14).font_semibold().text_color(PAPER.ink).truncate().child(nameOf(a)))
        .child(h_flex().gap(6).items_center()
          .child(div().px(7).py(1).rounded(9).bg(st.color).text_size(11).font_semibold().text_color("#2b2240").child(st.label))
          .child(div().text_size(11).text_color(PAPER.inkSoft).child(ago(a.since))))
        .child(div().text_size(11).text_color(PAPER.inkSoft).truncate().child(`${a.program?.name ?? a.app ?? ""} · ${a.space_name ?? ""}`)));

    return div().id(`card-${a.address}`).relative().cursor_pointer()
      .on_click(() => run("agent.focus", { terminal: a.address }))
      .hover((s) => s.opacity(0.94))
      .child(div().absolute().top(6).left(6).right(0).bottom(0).rounded(10).bg(PAPER.back).opacity(0.85))
      .child(div().absolute().top(3).left(3).right(3).bottom(3).rounded(10).bg(PAPER.mid))
      .child(front);
  }

  // 紙雕夜景鋪滿（cover），底部對齊，讓小徑與燈籠露出來
  backdrop() {
    const z = settings()?.zoom ?? 1;
    const W = this.size.width / z, H = this.size.height / z;
    const k = Math.max(W / BG.w, H / BG.h), w = BG.w * k, h = BG.h * k;
    return div().absolute().top(0).left(0).right(0).bottom(0)
      .child(image(BG.path).absolute().left((W - w) / 2).top(H - h).w(w).h(h))
      .child(div().absolute().top(0).left(0).right(0).bottom(0).bg("#15122a").opacity(0.35));
  }

  // 所有狀態圖先以 1px、透明的方式畫一次，切換狀態時才不會空白一下
  preload() {
    const all = Object.entries(ASSETS).flatMap(([ch, states]) => states.map((st) => `${BASE}/${ch}_${st}.png`));
    return h_flex().absolute().left(0).bottom(0).w(1).h(1).overflow_hidden().opacity(0.01)
      .children(all.map((path) => image(path).w(1).h(1).flex_none()));
  }

  // 窄側欄：只留角色小方塊，外框顏色代表狀態，滑過顯示名稱
  mini(a) {
    const st = STATE[a.status] ?? STATE.idle;
    let pic = image(picture(charOf(a), a.status)).w(30).h(30).flex_none();
    if (a.status === "working") pic = pic.relative().loop("top", { from: 0, to: -2, period: 1600 });
    const box = div().id(`mini-${a.address}`).relative().w(36).h(36).flex_none().flex().items_center().justify_center()
      .rounded(7).bg(PAPER.night).border(2).border_color(a.status === "idle" ? PAPER.mid : st.color).cursor_pointer()
      .tooltip(`${nameOf(a)}・${st.label}`).on_click(() => run("agent.focus", { terminal: a.address }))
      .child(pic);
    return a.status === "blocked" ? box.loop("opacity", { from: 0.55, to: 1, period: 1100 }) : box;
  }

  render() {
    const t = theme();
    const zoom = settings()?.zoom ?? 1;
    const narrow = this.size && this.size.width / zoom < 140;
    const list = [...agents()].sort((x, y) => (STATE[y.status]?.rank ?? 0) - (STATE[x.status]?.rank ?? 0) || (y.since ?? 0) - (x.since ?? 0));
    const waiting = list.filter((a) => a.status === "blocked").length;
    const open = div().id("open-project").px(10).py(5).rounded(8).bg(PAPER.front).cursor_pointer()
      .text_size(12).font_semibold().text_color(PAPER.ink).hover((s) => s.bg("#fff6e6")).tooltip("開專案（Ctrl+Shift+O）")
      .on_click(() => run("mod.open", { name: "paper-projects" })).child("＋ 開專案");
    const head = h_flex().px(4).pb(6).gap(6).items_center().child(open).child(div().flex_1())
      .child(div().text_size(12).font_semibold().text_color(t.foreground).child(`AI 代理 ${list.length}`))
      .when(waiting > 0, (el) => el.child(div().px(7).py(1).rounded(9).bg(STATE.blocked.color).text_size(11).font_semibold().text_color("#2b2240").child(`${waiting} 個等你`)));
    const plus = div().id("open-project-mini").w(30).h(30).rounded(8).bg(PAPER.front).flex().items_center().justify_center()
      .cursor_pointer().text_size(16).font_semibold().text_color(PAPER.ink).tooltip("開專案（Ctrl+Shift+O）")
      .on_click(() => run("mod.open", { name: "paper-projects" })).child("＋");
    const body = narrow
      ? v_flex().id("paper-list").size_full().pt(8).pb(12).gap(8).items_center().overflow_y_scrollbar()
        .child(plus).children(list.map((a) => this.mini(a)))
      : v_flex().id("paper-list").size_full().px(12).pt(8).pb(12).gap(10).overflow_y_scrollbar()
      .child(head)
      .children(list.map((a) => this.card(a)))
      .when(list.length === 0, (el) => el.child(div().p(12).text_size(12).text_color(t.muted).child("還沒有 agent")));
    return div().id("paper-root").relative().size_full().overflow_hidden()
      .on_size_change((size, cx) => { this.size = size; cx.notify(); })
      .when(Boolean(this.size), (el) => el.child(this.backdrop()))
      .child(div().absolute().top(0).left(0).right(0).bottom(0).child(body))
      .child(this.preload());
  }
}
