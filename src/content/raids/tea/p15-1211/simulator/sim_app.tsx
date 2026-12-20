import { useEffect, useRef, useState, type CSSProperties, type ChangeEvent, type PointerEvent } from "react";

// ===== 機制資料（依影片圖解 0:44～1:16 與 1～8 號實戰視角校正）=====
type V = { x: number; y: number };
type Cmd = { at: number; pts: V[]; follow?: boolean; sprint?: boolean };
type Actor = {
  n: number; x: number; y: number; face: number; human: boolean; ghost: boolean;
  cmds: Cmd[]; ci: number; pj: number; off: V; moving: boolean;
  vulnUntil: number; kb: { dx: number; dy: number; left: number } | null;
  armUntil: number; armCd: number; sprintUntil: number; sprintCd: number; mistakes: string[]; dead: boolean;
};
type Boom = { idx: number; det: number; centers: V[]; r: number; done: boolean };
type LC = { odd: number; even: number; spawn: number; cleave: number; dash: number;
  origin: V | null; dir: V | null; doneC: boolean; doneD: boolean; dashFrom: V | null; dashDir: V | null };
type LogItem = { t: number; text: string; bad: boolean };
type G = { t: number; actors: Actor[]; ghost: Actor; booms: Boom[]; lcs: LC[]; pattern: number; base: number;
  log: LogItem[]; over: boolean; result: string; lenient: boolean };

const D = Math.PI / 180;
const D1 = 5.0;            // 第1次爆炸引爆時間（秒）
const DT = 2.4;            // 爆炸間隔
const det = (i: number) => D1 + (i - 1) * DT;
const hitT = (k: number) => det(4) + (k - 1) * DT + 0.5;   // 巡航追擊者第k擊：1號扇形在第4次爆炸、2號突進在第5次…
const END_T = hitT(8) + 3.2;
const TELE = 1.8;          // 爆炸預兆時間
const FLASH = 0.3;
const LINGER = 1.4;
const SIDE_D = 0.73;
const SIDE_R = 0.47;
const CENTER_R = 0.48;
const SPEED = 0.32;
const SPRINT = 1.3;
const PR = 0.03;
const CONE_HALF = 45;
const CONE_LEN = 1.1;
const DASH_HALF = 0.1;
const KB_DIST = 0.45;

const P = (deg: number, r: number): V => ({ x: r * Math.sin(deg * D), y: r * Math.cos(deg * D) });
const dist = (a: V, b: V) => Math.hypot(a.x - b.x, a.y - b.y);
const norm = (v: V): V => { const l = Math.hypot(v.x, v.y) || 1; return { x: v.x / l, y: v.y / l }; };
const rotV = (v: V, base: number): V => { const r = Math.hypot(v.x, v.y); if (r < 1e-9) return { x: 0, y: 0 }; return P(Math.atan2(v.x, v.y) / D + base, r); };

// 起點＝第1次爆炸中北側（正左右時取右邊／東）那一發的方向；之後一律順時針
const baseFor = (p: number) => (p === 1 ? 315 : p === 2 ? 0 : p === 3 ? 45 : 90);
const boomAngle = (i: number) => (i <= 4 ? (i - 1) * 45 : (i - 6) * 45);

// 大家（本隊）的位置：每次爆炸引爆後跑進剛爆炸的位置，停在下一發爆炸外
const GROUP: { at: number; p: V }[] = [
  { at: 0, p: P(0, 0) },
  { at: det(1) + 0.15, p: P(355, 0.58) },
  { at: det(2) + 0.15, p: P(40, 0.56) },
  { at: det(3) + 0.15, p: P(86, 0.57) },
  { at: det(4) + 0.15, p: P(118, 0.6) },   // 第3條線手前停下等待
  { at: det(6) + 0.15, p: P(176, 0.6) },
  { at: det(7) + 0.15, p: P(217, 0.6) },
  { at: det(8) + 0.15, p: P(262, 0.62) },
  { at: det(10) + 0.3, p: P(0, 0) },       // 第10次（中央）爆炸後到中央集合
];

function plan(n: number): Cmd[] {
  const f: Cmd = { at: 0, pts: [], follow: true };
  switch (n) {
    case 1: return [f, { at: det(2) + 0.1, pts: [P(45, 0.9)] }, { at: hitT(1) + 0.1, pts: [P(72, 0.72)], follow: true, sprint: true }];
    case 2: return [f, { at: det(2) + 0.1, pts: [P(37, 0.55)] }, { at: hitT(2) + 0.1, pts: [P(80, 0.62)], follow: true, sprint: true }];
    case 3: return [f, { at: det(4) + 0.15, pts: [P(135, 0.92)] }, { at: hitT(3) + 0.1, pts: [P(155, 0.75)], follow: true, sprint: true }];
    case 4: return [f, { at: det(4) + 0.15, pts: [P(128, 0.58)] }, { at: hitT(4) + 0.1, pts: [P(178, 0.64)], follow: true, sprint: true }];
    case 5: return [f, { at: det(6) + 0.15, pts: [P(180, 0.92)] }, { at: hitT(5) + 0.1, pts: [P(205, 0.75)], follow: true, sprint: true }];
    case 6: return [f, { at: det(6) + 0.15, pts: [P(172, 0.55)] }, { at: hitT(5) + 0.3, pts: [P(190, 0.56)] }, { at: hitT(6) + 0.1, pts: [P(225, 0.62)], follow: true, sprint: true }];
    case 7: return [f, { at: det(7) + 0.15, pts: [P(225, 0.9)] }, { at: hitT(8) + 0.2, pts: [], follow: true }];
    default: return [f, { at: det(7) + 0.15, pts: [P(218, 0.6)] }, { at: hitT(8) + 0.1, pts: [], follow: true }];
  }
}

function makeActor(n: number, base: number, human: boolean, ghost: boolean): Actor {
  const off = rotV(P(n * 45 + 20, 0.03), base);
  const cmds = plan(n).map((c) => ({ ...c, pts: c.pts.map((q) => rotV(q, base)) }));
  return { n, x: off.x, y: off.y, face: base * D, human, ghost, cmds, ci: 0, pj: 0, off, moving: false,
    vulnUntil: -1, kb: null, armUntil: -1, armCd: 0, sprintUntil: -1, sprintCd: 0, mistakes: [], dead: false };
}

function makeGame(pattern: number, me: number, lenient: boolean): G {
  const base = baseFor(pattern);
  const actors: Actor[] = [];
  for (let n = 1; n <= 8; n++) actors.push(makeActor(n, base, n === me, false));
  const ghost = makeActor(me, base, false, true);
  const booms: Boom[] = [];
  for (let i = 1; i <= 10; i++) {
    const center = i === 5 || i === 10;
    const a = base + boomAngle(i);
    booms.push({ idx: i, det: det(i), centers: center ? [{ x: 0, y: 0 }] : [P(a, SIDE_D), P(a + 180, SIDE_D)], r: center ? CENTER_R : SIDE_R, done: false });
  }
  const lcs: LC[] = [];
  for (let p = 0; p < 4; p++) {
    const odd = 2 * p + 1;
    lcs.push({ odd, even: odd + 1, spawn: hitT(odd) - 1.5, cleave: hitT(odd), dash: hitT(odd + 1), origin: null, dir: null, doneC: false, doneD: false, dashFrom: null, dashDir: null });
  }
  return { t: 0, actors, ghost, booms, lcs, pattern, base, log: [], over: false, result: "", lenient };
}

function groupPos(g: G, t: number): V {
  let p = GROUP[0].p;
  for (const k of GROUP) if (t >= k.at) p = k.p;
  return rotV(p, g.base);
}

function botMove(a: Actor, g: G, dt: number) {
  while (a.ci + 1 < a.cmds.length && g.t >= a.cmds[a.ci + 1].at) { a.ci++; a.pj = 0; }
  const c = a.cmds[a.ci];
  let target: V | null = null;
  if (a.pj < c.pts.length) target = c.pts[a.pj];
  else if (c.follow) { const gp = groupPos(g, g.t); target = { x: gp.x + a.off.x, y: gp.y + a.off.y }; }
  a.moving = false;
  if (!target) return;
  const dx = target.x - a.x, dy = target.y - a.y, d = Math.hypot(dx, dy);
  const sp = SPEED * (c.sprint ? SPRINT : 1) * dt;
  if (d <= sp) { a.x = target.x; a.y = target.y; if (a.pj < c.pts.length) a.pj++; }
  else { a.x += (dx / d) * sp; a.y += (dy / d) * sp; a.moving = true; a.face = Math.atan2(dx, dy); }
}

function ccPos(g: G, l: LC): V {
  if (l.origin) return l.origin;
  const o = g.actors[l.odd - 1];
  return { x: o.x - Math.sin(o.face) * 0.12, y: o.y - Math.cos(o.face) * 0.12 };
}

function autoFace(a: Actor, g: G) {
  const t = g.t;
  const lo = g.lcs.find((l) => l.odd === a.n && t > l.spawn - 1.2 && t < l.cleave + 0.2);
  if (lo && !a.moving) a.face = Math.atan2(a.x, a.y);
  const le = g.lcs.find((l) => l.even === a.n && t > l.spawn && t < l.dash + 0.2);
  if (le) { const c = ccPos(g, le); a.face = Math.atan2(c.x - a.x, c.y - a.y); }
}

function note(g: G, text: string, bad: boolean) { g.log.unshift({ t: g.t, text, bad }); if (g.log.length > 60) g.log.pop(); }

function fail(g: G, a: Actor, why: string) {
  if (a.ghost) return;
  const msg = a.n + "號：" + why;
  if (a.human && !g.lenient) { a.dead = true; g.over = true; g.result = "失敗 — " + msg; note(g, msg, true); }
  else { a.mistakes.push(why); note(g, msg + (a.human ? "（練習模式，繼續）" : ""), true); }
}

function applyHit(g: G, a: Actor, src: V, intended: boolean, kind: string) {
  if (a.vulnUntil > g.t) { fail(g, a, "帶著魔法受傷又被" + kind + "擊中（死亡）"); return; }
  a.vulnUntil = g.t + 12;
  if (!intended) fail(g, a, "被別人的" + kind + "波及");
  const toC = norm({ x: src.x - a.x, y: src.y - a.y });
  const facing = Math.sin(a.face) * toC.x + Math.cos(a.face) * toC.y > Math.cos(60 * D);
  const immune = a.armUntil > g.t;
  if (!facing && !immune) {
    const away = norm({ x: a.x - src.x, y: a.y - src.y });
    a.kb = { dx: away.x, dy: away.y, left: KB_DIST };
    const end = { x: a.x + away.x * KB_DIST, y: a.y + away.y * KB_DIST };
    const kbWhy = a.n % 2 === 1 ? "未開防擊退 (Q)，被" + kind + "擊退（奇數號面向場外，必須開防擊退）" : "沒有面向追擊者、也未開防擊退 (Q)，被" + kind + "擊退（偶數號要面向追擊者）";
    note(g, a.n + "號" + kbWhy, true);
    if (Math.hypot(end.x, end.y) > 1.0) fail(g, a, "被擊退出白線外（場外）");
    else if (a.human) a.mistakes.push(kbWhy);
  } else {
    note(g, a.n + "號承受" + kind + (facing ? "（面向追擊者，不會被擊退）" : "（防擊退生效）"), false);
  }
}

function step(g: G, dt: number, input: { mx: number; my: number; face: number | null; turn: number; demo: boolean }) {
  if (g.over) return;
  g.t += dt;
  const t = g.t;
  for (const a of [...g.actors, g.ghost]) {
    if (a.kb) {
      const m = Math.min(1.6 * dt, a.kb.left);
      a.x += a.kb.dx * m; a.y += a.kb.dy * m; a.kb.left -= m;
      if (a.kb.left <= 1e-6) a.kb = null;
    } else if (a.human && !input.demo) {
      const l = Math.hypot(input.mx, input.my);
      a.moving = l > 0;
      if (l > 0) {
        const sp = SPEED * (a.sprintUntil > t ? SPRINT : 1) * dt;
        a.x += (input.mx / l) * sp; a.y += (input.my / l) * sp;
        a.face = Math.atan2(input.mx, input.my);
      }
      if (input.turn !== 0) a.face += input.turn * dt;
      if (input.face !== null) a.face = input.face;
    } else {
      botMove(a, g, dt);
      autoFace(a, g);
      a.armUntil = t + 1;
    }
    const r = Math.hypot(a.x, a.y);
    if (r > 1.06) { a.x *= 1.06 / r; a.y *= 1.06 / r; }
  }

  for (const b of g.booms) {
    if (!b.done && t >= b.det) {
      b.done = true;
      for (const a of g.actors) if (b.centers.some((c) => dist(c, a) < b.r + PR * 0.5)) fail(g, a, "被第" + b.idx + "次爆炸擊中");
      if (!g.over) note(g, "第" + b.idx + "次爆炸" + (b.centers.length === 1 ? "（中央）" : ""), false);
    }
  }

  for (const l of g.lcs) {
    const odd = g.actors[l.odd - 1];
    const even = g.actors[l.even - 1];
    if (!l.doneC && t >= l.cleave) {
      l.doneC = true;
      l.dir = { x: Math.sin(odd.face), y: Math.cos(odd.face) };
      l.origin = { x: odd.x - l.dir.x * 0.12, y: odd.y - l.dir.y * 0.12 };
      const o = l.origin, dir = l.dir;
      for (const a of g.actors) {
        const v = { x: a.x - o.x, y: a.y - o.y };
        const d = Math.hypot(v.x, v.y);
        const ang = Math.acos(Math.max(-1, Math.min(1, (v.x * dir.x + v.y * dir.y) / (d || 1)))) / D;
        if (d < 0.06 || (d < CONE_LEN && ang < CONE_HALF + 4)) applyHit(g, a, o, a.n === l.odd, "追擊者扇形斬");
      }
    }
    if (l.doneC && !l.doneD && t >= l.dash) {
      l.doneD = true;
      const from = l.origin as V;
      const dd = norm({ x: even.x - from.x, y: even.y - from.y });
      l.dashFrom = from; l.dashDir = dd;
      for (const a of g.actors) {
        const v = { x: a.x - from.x, y: a.y - from.y };
        const proj = v.x * dd.x + v.y * dd.y;
        const perp = Math.abs(v.x * dd.y - v.y * dd.x);
        if (proj > -0.03 && perp < DASH_HALF + PR) applyHit(g, a, from, a.n === l.even, "追擊者突進");
      }
    }
  }

  if (t >= END_T && !g.over) {
    g.over = true;
    const me = g.actors.find((a) => a.human) ?? g.actors[0];
    g.result = me.mistakes.length === 0 ? "成功！完整通過骰子階段" : "結束 — 你共有 " + me.mistakes.length + " 次失誤";
  }
}

// ===== 每個號碼的提示（依影片旁白）=====
const COMMON_START = [
  { at: 0, text: "確認頭上的骰子號碼（1～8）。全員先在中央集合" },
  { at: D1 - TELE, text: "看第1次爆炸：選北側（正左右時取右邊／東）那一發，它就是起點方向" },
  { at: D1, text: "第1次爆炸一結束就跑進它的位置（追著爆炸走）" },
];
const WAIT3 = { at: det(4), text: "跟大家在「第3條線」手前停下等，第6次爆炸前不要過線" };
const CUES: Record<number, { at: number; text: string }[]> = {
  1: [...COMMON_START, { at: det(2), text: "1號：到「第1條線」的外側（前），背對中央面向外側" }, { at: hitT(1) - 1.6, text: "追擊者會出現在你背後 → 按 Q 防擊退（忘了會被打出場）" }, { at: hitT(1) + 0.1, text: "走外周會吃到扇形，從內周追上大家" }, { at: det(10), text: "第10次（中央）爆炸後到中央集合" }],
  2: [...COMMON_START, { at: det(2), text: "2號：在「第1條線」手前的內側（後），面向追擊者" }, { at: hitT(2) - 1.6, text: "面向追擊者就不會被擊退；保險起見按 Q 防擊退" }, { at: hitT(2) + 0.1, text: "按 E 疾跑，從內周追上大家" }, { at: det(10), text: "第10次（中央）爆炸後到中央集合" }],
  3: [...COMMON_START, { at: det(2), text: "跟著大家順時針追爆炸，數地板內側的線" }, { at: det(4), text: "3號：第4次爆炸後到「第3條線」的外側（前），面向外側" }, { at: hitT(3) - 1.6, text: "按 Q 防擊退" }, { at: hitT(3) + 0.1, text: "按 E 疾跑，從內周追上大家" }, { at: det(10), text: "第10次（中央）爆炸後到中央集合" }],
  4: [...COMMON_START, { at: det(2), text: "跟著大家順時針追爆炸，數地板內側的線" }, { at: det(4), text: "4號：第4次爆炸後在「第3條線」手前的內側（後），面向追擊者" }, { at: hitT(4) - 1.6, text: "按 Q 防擊退" }, { at: hitT(4) + 0.1, text: "按 E 疾跑，從內周追上大家" }, { at: det(10), text: "第10次（中央）爆炸後到中央集合" }],
  5: [...COMMON_START, { at: det(2), text: "跟著大家順時針追爆炸，數地板內側的線" }, WAIT3, { at: det(6), text: "5號：第6次爆炸後到「第4條線」的外側（前），面向外側" }, { at: hitT(5) - 1.6, text: "按 Q 防擊退" }, { at: hitT(5) + 0.1, text: "從內周追上大家" }, { at: det(10), text: "第10次（中央）爆炸後到中央集合" }],
  6: [...COMMON_START, { at: det(2), text: "跟著大家順時針追爆炸，數地板內側的線" }, WAIT3, { at: det(6), text: "6號：停在「第4條線」手前（逆時針側）、內側後方；5號吃完扇形前不要過線" }, { at: hitT(5) + 0.3, text: "5號吃完扇形後，順時針跨過第4條線躲第9次爆炸！" }, { at: det(9), text: "面向追擊者，按 Q 防擊退，等突進" }, { at: hitT(6) + 0.1, text: "按 E 疾跑，從內周追上大家" }, { at: det(10), text: "第10次（中央）爆炸後到中央集合" }],
  7: [...COMMON_START, { at: det(2), text: "跟著大家順時針追爆炸，數地板內側的線" }, WAIT3, { at: det(7), text: "7號：第7次爆炸後到「第5條線」的外側（前），面向外側" }, { at: hitT(7) - 1.6, text: "按 Q 防擊退" }, { at: hitT(7) + 0.1, text: "先別動！確認追擊者突進8號之後才往中央" }, { at: hitT(8) + 0.2, text: "往中央集合" }],
  8: [...COMMON_START, { at: det(2), text: "跟著大家順時針追爆炸，數地板內側的線" }, WAIT3, { at: det(7), text: "8號：在「第5條線」手前的內側（後），面向追擊者" }, { at: hitT(8) - 1.6, text: "按 Q 防擊退" }, { at: hitT(8) + 0.1, text: "確認突進後往中央集合" }],
};
function cueFor(n: number, t: number) {
  let c = CUES[n][0].text;
  for (const k of CUES[n]) if (t >= k.at) c = k.text;
  return c;
}

// ===== 早八健康步道｜統一風格（只改外觀與版面，不改上方任何機制／判定／畫布繪圖）=====
const THEME_KEYS = { portal: "ff14-raid-portal-theme", own: "tea-sim-theme" };
// 讀取順序：網址參數 ?theme= → 整合站儲存值 → 自己的儲存值 → 預設 dark
(function initTheme() {
  let t: string | null = null;
  try { t = new URLSearchParams(location.search).get("theme"); } catch (e) { /* ignore */ }
  try { t = t || localStorage.getItem(THEME_KEYS.portal) || localStorage.getItem(THEME_KEYS.own); } catch (e) { /* ignore */ }
  document.documentElement.dataset.theme = t === "light" ? "light" : "dark";
  document.title = "早八健康步道｜絕亞歷山大 P1.5 骰子 1211式 模擬器";
})();

const STYLE_CSS = `
:root, html[data-theme="dark"] {
  --bg:#0f1218; --bg-elevated:#171c26; --bg-card:#1c2330; --bg-soft:#222a3a;
  --line:rgba(212,168,83,.22); --line-strong:rgba(230,194,120,.45);
  --text:#f3ead6; --text-muted:#b7ad97; --text-faint:#8d8473;
  --brass:#d4a853; --brass-bright:#e6c278; --brass-deep:#9a7428;
  --danger:#e07a6a; --ok:#7dcea0; --shadow:0 18px 50px rgba(0,0,0,.38);
  --header-bg:rgba(15,18,24,.88); --code-bg:#121722;
  --callout-tip:rgba(212,168,83,.12); --callout-note:rgba(125,176,206,.12); --callout-warning:rgba(224,122,106,.14);
  --focus:#e6c278;
  --surface:var(--bg-card); --surface-elevated:var(--bg-elevated); --border:var(--line); --border-strong:var(--line-strong);
  --accent-gold:var(--brass); --accent-gold-hover:var(--brass-bright);
  --warn:#e6c278; --on-accent:#1b1408; --arena-bg:#0b0d12; --sel-bg:rgba(212,168,83,.16);
}
html[data-theme="light"] {
  --bg:#f6f0e4; --bg-elevated:#fffaf1; --bg-card:#fffdf8; --bg-soft:#efe4cf;
  --line:rgba(122,90,28,.18); --line-strong:rgba(154,116,40,.4);
  --text:#241c12; --text-muted:#5d5344; --text-faint:#7a6f5e;
  --brass:#9a7428; --brass-bright:#b8892f; --brass-deep:#7a5a1c;
  --danger:#b42318; --ok:#1f7a4d; --shadow:0 16px 40px rgba(70,50,16,.12);
  --header-bg:rgba(246,240,228,.9); --code-bg:#f3ead8;
  --callout-tip:rgba(184,137,47,.12); --callout-note:rgba(47,102,144,.1); --callout-warning:rgba(180,35,24,.1);
  --focus:#9a7428; --warn:#8a5a00; --on-accent:#1b1408; --arena-bg:#0b0d12; --sel-bg:rgba(184,137,47,.18);
}
:root {
  --font-sans:"Noto Sans TC","PingFang TC","Microsoft JhengHei","WenQuanYi Micro Hei",sans-serif;
  --font-mono:ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace;
  --radius-sm:8px; --radius-md:12px; --radius-lg:16px; --radius-xl:20px; --radius-pill:999px;
}
* { box-sizing:border-box; }
html, body { height:100%; margin:0; background:var(--bg); }
body { color:var(--text); font-family:var(--font-sans); line-height:1.5; font-size:15px; overflow:hidden; }
.mono, .timer, kbd { font-family:var(--font-mono); font-variant-numeric:tabular-nums; }
kbd { font-size:.82em; padding:1px 6px; border-radius:6px; border:1px solid var(--line-strong); background:var(--code-bg); color:var(--text); margin:0 1px; }
.sim-root { height:100vh; height:100dvh; display:flex; flex-direction:column; background:var(--bg); color:var(--text); }
.sim-topbar { flex:0 0 auto; display:flex; align-items:center; gap:8px 12px; flex-wrap:wrap; padding:8px 14px; background:var(--header-bg); border-bottom:1px solid var(--line); }
.sim-badge { border-radius:999px; padding:2px 10px; font-size:.75rem; font-weight:750; color:var(--brass-bright); background:rgba(212,168,83,.12); border:1px solid var(--line); white-space:nowrap; }
.sim-title { font-weight:800; font-size:1rem; white-space:nowrap; }
.sim-sub { font-size:.74rem; color:var(--text-faint); white-space:nowrap; }
.sim-spacer { margin-left:auto; }
@media (max-width:1520px) { .sim-sub { display:none; } }
@media (max-width:1400px) {
  .sim-topbar { gap:6px 10px; padding:8px 10px; }
  .segmented button { padding:6px 10px; }
  .btn { padding:6px 12px; }
}
.grp { display:inline-flex; align-items:center; gap:6px; }
.grp-label { font-size:.78rem; color:var(--text-muted); white-space:nowrap; }
.pills { display:inline-flex; gap:5px; flex-wrap:nowrap; }
.pill { border-radius:999px; border:1px solid var(--line); background:var(--bg-elevated); color:var(--text); width:30px; height:30px; padding:0; font-weight:750; font-size:.86rem; cursor:pointer; font-family:var(--font-mono); }
.pill:hover { border-color:var(--line-strong); color:var(--brass-bright); }
.pill[aria-pressed="true"] { background:var(--sel-bg); border-color:var(--line-strong); color:var(--brass-bright); }
.segmented { display:inline-flex; border:1px solid var(--line); border-radius:999px; overflow:hidden; background:var(--bg-elevated); }
.segmented button { border:0; background:transparent; color:var(--text-muted); padding:6px 12px; cursor:pointer; font-weight:700; font-size:.84rem; font-family:inherit; white-space:nowrap; }
.segmented button[aria-pressed="true"] { background:var(--sel-bg); color:var(--brass-bright); }
.btn { display:inline-flex; align-items:center; justify-content:center; gap:6px; border-radius:999px; border:1px solid var(--line); background:var(--bg-elevated); color:var(--text); padding:6px 14px; font-size:.86rem; font-weight:650; cursor:pointer; font-family:inherit; white-space:nowrap; }
.btn:focus-visible, .pill:focus-visible, .segmented button:focus-visible, select:focus-visible, summary:focus-visible { outline:2px solid var(--focus); outline-offset:2px; }
.btn-primary { background:linear-gradient(180deg,var(--brass-bright),var(--brass)); color:var(--on-accent); border-color:transparent; }
.btn-primary:hover { filter:brightness(1.05); }
.btn-secondary { background:var(--bg-soft); border-color:var(--line-strong); }
.btn-secondary:hover, .btn-secondary[aria-pressed="true"] { color:var(--brass-bright); background:var(--sel-bg); }
.btn-ghost { background:transparent; color:var(--text-muted); }
.btn-ghost:hover, .btn-ghost[aria-pressed="true"] { border-color:var(--line-strong); color:var(--brass-bright); }
.btn-ghost[aria-pressed="true"] { background:var(--sel-bg); }
select.sel { border-radius:999px; border:1px solid var(--line-strong); background:var(--bg-soft); color:var(--text); padding:5px 10px; font-size:.82rem; font-family:inherit; cursor:pointer; max-width:270px; }
.sim-main { flex:1 1 auto; min-height:0; display:grid; grid-template-columns:minmax(0,1fr) clamp(300px,26vw,360px); gap:12px; padding:10px 12px 12px; }
.arena-col { min-height:0; min-width:0; display:flex; flex-direction:column; align-items:center; gap:8px; }
.arena-info { width:100%; display:flex; justify-content:space-between; gap:4px 8px; font-size:.94rem; line-height:1.35; color:var(--text-muted); flex-wrap:wrap; }
.arena-info .gold { color:var(--brass-bright); }
.arena-stage { flex:1 1 auto; min-height:0; width:100%; container-type:size; display:flex; align-items:center; justify-content:center; }
.arena-box { position:relative; width:min(100cqw,100cqh,720px); height:min(100cqw,100cqh,720px); }
.arena-box canvas { width:100%; height:100%; display:block; border-radius:12px; background:var(--arena-bg); border:1px solid var(--line); touch-action:none; outline:none; }
.ready-overlay { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; text-align:center; padding:16px; border-radius:12px; background:rgba(9,8,14,.66); color:#f3ead6; }
.ready-overlay .ttl { font-size:22px; font-weight:800; }
.ready-overlay .keys { font-size:.82rem; line-height:2; color:#f3ead6; max-width:440px; }
.ready-overlay kbd { background:rgba(255,255,255,.08); border-color:rgba(230,194,120,.45); color:#f3ead6; }
.control-dock { flex:0 0 auto; display:flex; flex-wrap:wrap; justify-content:center; align-items:center; gap:8px; }
.keyhelp { font-size:.78rem; color:var(--text-muted); }
.side-dock { min-height:0; display:flex; flex-direction:column; gap:8px; overflow:auto; padding-right:2px; }
.card { background:linear-gradient(180deg,var(--bg-card),var(--bg-elevated)); border:1px solid var(--line); border-radius:16px; padding:10px 12px; flex:0 0 auto; }
.card h3 { margin:0 0 6px; font-size:.8rem; color:var(--brass-bright); letter-spacing:.04em; }
details.card > summary { cursor:pointer; font-size:.82rem; font-weight:700; color:var(--brass-bright); letter-spacing:.04em; list-style-position:inside; }
details.card[open] > summary { margin-bottom:6px; }
.chips { display:flex; flex-wrap:wrap; gap:6px; }
.chip { border-radius:999px; padding:2px 9px; font-size:.78rem; background:var(--bg-soft); border:1px solid var(--line); }
.chip.ok { color:var(--ok); } .chip.warn { color:var(--warn); } .chip.danger { color:var(--danger); }
.cue { font-size:1rem; line-height:1.5; }
.cue.warn { color:var(--warn); font-weight:750; }
.cue.muted { color:var(--text-muted); font-size:.9rem; }
.result { border-radius:16px; padding:12px 14px; border:1px solid var(--line); flex:0 0 auto; }
.result.pass { background:rgba(125,206,160,.14); border-color:var(--ok); }
.result.fail { background:var(--callout-warning); border-color:var(--danger); }
.result.demo { background:var(--callout-tip); border-color:var(--line-strong); }
.result.demo .rt { color:var(--brass-bright); }
.result .tip { margin-top:8px; padding:6px 8px; border-radius:10px; background:var(--bg-soft); border:1px solid var(--line); font-size:.8rem; line-height:1.5; }
.result .tip b { color:var(--brass-bright); }
.result .rt { font-size:1.15rem; font-weight:800; }
.result.pass .rt { color:var(--ok); } .result.fail .rt { color:var(--danger); }
.result .rt-sub { font-size:.84rem; font-weight:650; color:var(--text-muted); }
.sum-meta { display:flex; flex-wrap:wrap; gap:4px 12px; font-size:.78rem; color:var(--text-muted); margin-top:3px; }
.chk { list-style:none; margin:8px 0 0; padding:0; display:flex; flex-direction:column; gap:3px; }
.chk li { display:grid; grid-template-columns:16px auto 1fr; gap:6px; align-items:baseline; font-size:.8rem; padding:0; }
.chk .ic { font-weight:800; text-align:center; }
.chk .dt { text-align:right; color:var(--text-muted); font-size:.76rem; }
.chk li.ok .ic { color:var(--ok); } .chk li.bad .ic, .chk li.bad .dt { color:var(--danger); } .chk li.na .ic { color:var(--text-faint); }
.result .why { margin-top:8px; font-size:.82rem; }
.result .why ul { margin:3px 0 0; }
.result ul { margin:6px 0 0; padding-left:18px; font-size:.86rem; }
.result .actions { display:flex; gap:8px; flex-wrap:wrap; margin-top:10px; }
.small { font-size:.82rem; line-height:1.6; }
.small ul { margin:4px 0 0 16px; padding:0; }
.logline { font-size:.8rem; }
.logline.bad { color:var(--danger); }
.logbox { max-height:180px; overflow:auto; }
@media (max-width:980px) {
  body { overflow:auto; }
  .sim-root { height:auto; min-height:100dvh; }
  .sim-main { grid-template-columns:1fr; }
  .arena-stage { flex:0 0 auto; aspect-ratio:1/1; width:min(100%,720px); }
}
`;

// ===== 結束總結（只讀取 G 的結果，不改任何判定）=====
type Chk = { ok: boolean | null; label: string; detail: string };
type Summary = { n: number; pattern: number; mode: string; t: number; passed: boolean; demo: boolean; count: number; checks: Chk[]; reasons: string[]; tip: string };
const LINE_OF: Record<number, number> = { 1: 1, 2: 1, 3: 3, 4: 3, 5: 4, 6: 4, 7: 5, 8: 5 };
function tipFor(n: number): string {
  if (n === 6) return "先停第4條線手前（逆時針側）內側後排；5號吃完扇形後順時針跨過第4條線躲第9爆，面向追擊者接突進。";
  if (n % 2 === 1) return "站第" + LINE_OF[n] + "條線外側（前排），面向場外引導扇形斬，並開防擊退 (Q)。";
  return "站第" + LINE_OF[n] + "條線手前的內側（後排），面向追擊者接突進。";
}
// 即將被打的提醒（只影響提示文字）：命中前約 1.5 秒內提醒面向與防擊退
function preHitCue(n: number, t: number, armed: boolean): string | null {
  if (t < hitT(n) - 1.5 || t > hitT(n) + 0.05) return null;
  const s = Math.max(0, hitT(n) - t).toFixed(1);
  if (n % 2 === 1) return "⚠ 扇形斬 " + s + " 秒後命中你：面向場外（J／L 或滑鼠）" + (armed ? "，防擊退已開 ✓" : "，並立刻按 Q 防擊退！");
  return "⚠ 突進 " + s + " 秒後穿過你：面向追擊者（J／L 或滑鼠）" + (armed ? "，防擊退已開 ✓" : "；保險可按 Q 防擊退");
}
function summarize(g: G, me: Actor, mode: string): Summary {
  const n = me.n, odd = n % 2 === 1;
  const failedStrict = g.result.startsWith("失敗");
  const reasons = failedStrict ? [g.result.replace(/^失敗\s*—\s*/, "")] : me.mistakes.slice();
  const mine = g.log.filter((l) => l.text.startsWith(n + "號"));
  const lc = g.lcs[Math.ceil(n / 2) - 1];
  const done = odd ? lc.doneC : lc.doneD;
  const died = reasons.some((r) => r.includes("死亡"));
  const kb = mine.filter((l) => /^\d號(未開防擊退|沒有面向追擊者、)/.test(l.text)).length;
  const auto = mode.startsWith("示範");
  const arm = g.log.find((l) => l.text.startsWith("你開啟了防擊退"));
  const spr = g.log.find((l) => l.text.startsWith("你開啟了疾跑"));
  const hitIdx = reasons.map((r) => /被第(\d+)次爆炸擊中/.exec(r)).filter(Boolean).map((m) => Number((m as RegExpExecArray)[1]));
  const kindOf = (center: boolean) => g.booms.filter((b) => (b.centers.length === 1) === center);
  const boomChk = (center: boolean, label: string): Chk => {
    const all = kindOf(center), fin = all.filter((b) => b.done).length;
    const hit = all.filter((b) => hitIdx.includes(b.idx)).length;
    return { ok: hit > 0 ? false : fin === all.length ? true : null, label, detail: (fin - hit) + " / " + all.length + (hit > 0 ? "（被擊中 " + hit + " 次）" : fin < all.length ? "（未跑完）" : "") };
  };
  const checks: Chk[] = [
    { ok: died ? false : done ? true : null, label: "專屬判定：" + (odd ? "追擊者扇形斬" : "追擊者突進"), detail: died ? "帶傷再被擊中（死亡）" : done ? "已承受（" + (odd ? lc.cleave : lc.dash).toFixed(1) + " 秒）" : "尚未到達" },
    { ok: auto ? null : arm ? true : odd ? false : null, label: "防擊退（Q）", detail: auto ? "示範模式自動處理" : arm ? "已開啟（" + arm.t.toFixed(1) + " 秒）" : odd ? "未開啟（奇數必開）" : "未開啟（偶數面向追擊者可不開）" },
    { ok: kb > 0 ? false : done ? true : null, label: "被擊退", detail: kb > 0 ? kb + " 次" : done ? "沒有" : "—" },
    { ok: auto ? null : spr ? true : n <= 6 ? false : null, label: "疾跑（E）", detail: auto ? "示範模式自動處理" : spr ? "已開啟（" + spr.t.toFixed(1) + " 秒）" : n <= 6 ? "未使用（需用來追上大家）" : "未使用（7・8號不需要）" },
    boomChk(false, "外圈爆炸閃避（8 次）"),
    boomChk(true, "中央爆炸閃避（2 次）"),
  ];
  return { n, pattern: g.pattern, mode, t: g.t, passed: g.result.startsWith("成功"), demo: auto, count: reasons.length, checks, reasons, tip: tipFor(n) };
}

const PATTERN_NAMES = ["隨機", "模式1：西北＋東南（起點西北）", "模式2：北＋南（起點北）", "模式3：東北＋西南（起點東北）", "模式4：西＋東（起點東／右）"];

// ===== 介面 =====
export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pattern, setPattern] = useState<number>(0);
  const [me, setMe] = useState<number>(1);
  const [speed, setSpeed] = useState<number>(1);
  const [running, setRunning] = useState<boolean>(false);
  const [demo, setDemo] = useState<boolean>(false);
  const [guide, setGuide] = useState<boolean>(true);
  const [lenient, setLenient] = useState<boolean>(true);
  const [faceMouse, setFaceMouse] = useState<boolean>(false);
  const [theme, setTheme] = useState<string>(() => document.documentElement.dataset.theme === "light" ? "light" : "dark");
  const [hud, setHud] = useState<{ t: number; result: string; cue: string; log: LogItem[]; vuln: boolean; arm: number; sprint: number; next: string; cc: string; mistakes: number; cueWarn: boolean; sum: Summary | null }>({ t: 0, result: "", cue: CUES[1][0].text, log: [], vuln: false, arm: 0, sprint: 0, next: "", cc: "", mistakes: 0, cueWarn: false, sum: null });
  const [, force] = useState(0);

  const gRef = useRef<G>(makeGame(2, 1, true));
  const shownRef = useRef<number>(2);
  const keys = useRef<Record<string, boolean>>({});
  const mouse = useRef<{ x: number; y: number; inside: boolean }>({ x: 0, y: 0, inside: false });
  const cfg = useRef({ speed, running, demo, guide, faceMouse });
  cfg.current = { speed, running, demo, guide, faceMouse };

  const reset = (p?: number, m?: number, len?: boolean, keepDemo = false) => {
    const pat = p ?? (pattern === 0 ? 1 + Math.floor(Math.random() * 4) : pattern);
    gRef.current = makeGame(pat, m ?? me, len ?? lenient);
    shownRef.current = pat;
    if (!keepDemo) { setDemo(false); cfg.current.demo = false; }
    setRunning(false);
    force((x) => x + 1);
  };
  const resetRef = useRef(reset);
  resetRef.current = reset;

  useEffect(() => { reset(); }, []);

  // 主題：整合站（同網域 iframe）切換時同步
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_KEYS.portal && e.newValue) {
        const t = e.newValue === "light" ? "light" : "dark";
        document.documentElement.dataset.theme = t; setTheme(t);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const toggleTheme = () => {
    const n = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = n; setTheme(n);
    try { localStorage.setItem(THEME_KEYS.own, n); } catch (e) { /* ignore */ }
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const c = e.code;
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k) || ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(c)) e.preventDefault();
      keys.current[k] = true;
      if (c) keys.current[c] = true;
      if (e.repeat) return;
      const g = gRef.current;
      const a = g.actors.find((q) => q.human);
      if (!a) return;
      if ((k === "q" || c === "KeyQ") && a.armCd <= g.t) { a.armUntil = g.t + 6; a.armCd = g.t + 60; note(g, "你開啟了防擊退（6秒）", false); }
      if ((k === "e" || c === "KeyE") && a.sprintCd <= g.t) { a.sprintUntil = g.t + 10; a.sprintCd = g.t + 30; note(g, "你開啟了疾跑（10秒）", false); }
      if (k === "r" || c === "KeyR") resetRef.current();
      if (k === " " || c === "Space") setRunning((r) => !r);
    };
    const up = (e: KeyboardEvent) => {
      keys.current[e.key.toLowerCase()] = false;
      if (e.code) keys.current[e.code] = false;
    };
    const blur = () => { keys.current = {}; };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", blur); };
  }, [pattern, me, lenient]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let hudTick = 1;
    const loop = (now: number) => {
      const dtReal = Math.min(0.05, (now - last) / 1000);
      last = now;
      const g = gRef.current;
      const c = cfg.current;
      const k = keys.current;
      let mx = 0, my = 0;
      if (k["w"] || k["KeyW"] || k["arrowup"] || k["ArrowUp"]) my += 1;
      if (k["s"] || k["KeyS"] || k["arrowdown"] || k["ArrowDown"]) my -= 1;
      if (k["a"] || k["KeyA"] || k["arrowleft"] || k["ArrowLeft"]) mx -= 1;
      if (k["d"] || k["KeyD"] || k["arrowright"] || k["ArrowRight"]) mx += 1;
      const meA = g.actors.find((q) => q.human) as Actor;
      const turn = ((k["l"] || k["KeyL"]) ? 2.6 : 0) - ((k["j"] || k["KeyJ"]) ? 2.6 : 0);
      let face: number | null = null;
      if (c.faceMouse && mouse.current.inside) face = Math.atan2(mouse.current.x - meA.x, mouse.current.y - meA.y);
      if (c.running && !g.over) {
        const steps = 3;
        for (let i = 0; i < steps; i++) step(g, (dtReal * c.speed) / steps, { mx, my, face, turn, demo: c.demo });
        if (g.over) setRunning(false);
      }
      draw(canvasRef.current, g, c.guide && !c.demo, now / 1000, c.demo);
      hudTick += dtReal;
      if (hudTick > 0.1) {
        hudTick = 0;
        const nb = g.booms.find((b) => !b.done);
        const nl = g.lcs.find((l) => !l.doneD);
        let cc = "";
        if (nl) cc = !nl.doneC ? "下一擊：扇形斬 → " + nl.odd + "號（" + Math.max(0, nl.cleave - g.t).toFixed(1) + " 秒）" : "下一擊：突進 → " + nl.even + "號（" + Math.max(0, nl.dash - g.t).toFixed(1) + " 秒）";
        const pre = g.over ? null : preHitCue(meA.n, g.t, meA.armUntil > g.t);
        setHud({ t: g.t, result: g.result, cue: pre ?? cueFor(meA.n, g.t), cueWarn: pre !== null, log: g.log.slice(0, 10), vuln: meA.vulnUntil > g.t, arm: Math.max(0, meA.armUntil - g.t), sprint: Math.max(0, meA.sprintUntil - g.t),
          next: nb ? (g.t < nb.det - TELE ? "下一次爆炸：第" + nb.idx + "次 ・ 預警前（—）" : "第" + nb.idx + "次爆炸 ・ 引爆倒數 " + Math.max(0, nb.det - g.t).toFixed(1) + " 秒") : "爆炸已全部結束", cc, mistakes: meA.mistakes.length,
          sum: g.over ? summarize(g, meA, c.demo ? "示範（自動走位）" : c.guide ? "練習（有提示）" : "正式挑戰（無提示）") : null });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const onMove = (e: PointerEvent<HTMLElement>) => {
    const cv = canvasRef.current; if (!cv) return;
    const r = cv.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * cv.width;
    const py = ((e.clientY - r.top) / r.height) * cv.height;
    const R = cv.width * SCALE;
    mouse.current = { x: (px - cv.width / 2) / R, y: (cv.height / 2 - py) / R, inside: true };
  };

  // ----- 只改呈現：把「練習模式（失誤不結束）」與「顯示建議站位與路線」合成一個分段切換 -----
  const practice = guide;
  const setMode = (p: boolean) => {
    if (p === guide && p === lenient && !demo) return;
    setDemo(false); cfg.current.demo = false;
    setGuide(p); setLenient(p); reset(undefined, undefined, p, false);
  };
  const toggleRun = () => { if (gRef.current.over) reset(); setRunning((r) => !r); };
  const blurAfter = (fn: () => void) => (e: { currentTarget: HTMLElement }) => { fn(); e.currentTarget.blur(); };

  const g0 = gRef.current;
  const isReady = !running && g0.t === 0 && !g0.over;
  const isPaused = !running && g0.t > 0 && !g0.over;
  const showCue = practice || demo;
  const sum = hud.sum;

  return (
    <div className="sim-root">
      <style>{STYLE_CSS}</style>
      <header className="sim-topbar">
        <span className="sim-badge">TEA P1.5</span>
        <span className="sim-title" title="依影片〈サイコロフェーズ 1～8番視点 1211式〉的圖解與 1～8 號實戰視角製作。畫面上方＝頭的方向。地板內側的放射線依起點順時針標為第1～5條線。">絕亞歷山大・骰子階段 1211式 模擬器</span>
        <span className="sim-sub">限制解除 ・ 上方＝頭的方向</span>
        <div className="grp sim-spacer" role="group" aria-label="我的號碼">
          <span className="grp-label">我的號碼</span>
          <div className="pills">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <button key={n} className="pill" aria-pressed={me === n} title={n + "號" + (n % 2 ? "（奇數・外側前）" : "（偶數・內側後）")}
                onClick={blurAfter(() => { if (n === me) return; setMe(n); reset(undefined, n); })}>{n}</button>
            ))}
          </div>
        </div>
        <div className="segmented" role="group" aria-label="模式">
          <button aria-pressed={practice} title="顯示建議站位與路線；失誤不結束（會累計失誤次數）" onClick={blurAfter(() => setMode(true))}>練習（有提示）</button>
          <button aria-pressed={!practice} title="隱藏提示與建議路線；任何失誤立即失敗" onClick={blurAfter(() => setMode(false))}>正式挑戰（無提示）</button>
        </div>
        <button className="btn btn-secondary" aria-pressed={demo} title="示範模式（自動走位）" onClick={blurAfter(() => { const next = !demo; setDemo(next); cfg.current.demo = next; if (next && gRef.current.over) reset(undefined, undefined, undefined, true); })}>▶ 示範</button>
        <button className="btn btn-ghost" aria-label="切換深淺色" title={"目前：" + (theme === "light" ? "淺色" : "深色")} onClick={blurAfter(toggleTheme)}>◐ 主題</button>
        <button className="btn btn-secondary" onClick={blurAfter(() => reset())}>重新開始 (R)</button>
      </header>

      <main className="sim-main">
        <section className="arena-col">
          <div className="arena-info">
            <span className="mono">時間 {hud.t.toFixed(1)} 秒　<span className="gold">本次模式：{shownRef.current}</span></span>
            <span className="mono">{hud.next}{hud.cc ? "　｜　" + hud.cc : ""}</span>
          </div>
          <div className="arena-stage">
            <div className="arena-box" onPointerMove={onMove} onPointerLeave={() => { mouse.current.inside = false; }}>
              <canvas ref={canvasRef} width={680} height={680} tabIndex={0} onPointerDown={() => { canvasRef.current?.focus(); }} />
              {isReady ? (
                <div className="ready-overlay">
                  <div className="ttl">準備就緒</div>
                  <div>你是 <b>{me} 號</b> ・ {practice ? "練習（有提示）" : "正式挑戰（無提示）"}{demo ? " ・ 示範中" : ""}</div>
                  <div className="keys"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>／方向鍵 移動 ・ <kbd>J</kbd><kbd>L</kbd> 轉身（可在下方開「滑鼠轉向」） ・ <kbd>Q</kbd> 防擊退 ・ <kbd>E</kbd> 疾跑 ・ <kbd>Space</kbd> 暫停 ・ <kbd>R</kbd> 重新開始</div>
                  <button className="btn btn-primary" onClick={blurAfter(toggleRun)}>▶ 開始</button>
                </div>
              ) : null}
              {isPaused ? (
                <div className="ready-overlay" style={{ background: "rgba(9,8,14,.5)" }}>
                  <div className="ttl">已暫停</div>
                  <button className="btn btn-primary" onClick={blurAfter(toggleRun)}>▶ 繼續（Space）</button>
                </div>
              ) : null}
            </div>
          </div>
          <div className="control-dock">
            <button className="btn btn-primary" onClick={blurAfter(toggleRun)}>{running ? "⏸ 暫停（空白鍵）" : "▶ 開始／繼續（空白鍵）"}</button>
            <select className="sel" aria-label="爆炸模式" value={String(pattern)} onChange={(e: ChangeEvent<HTMLSelectElement>) => { const v = Number(e.target.value); setPattern(v); reset(v === 0 ? undefined : v); e.currentTarget.blur(); }}>
              {PATTERN_NAMES.map((nm, i) => <option key={i} value={String(i)}>{i === 0 ? "爆炸模式：隨機" : nm}</option>)}
            </select>
            <select className="sel" aria-label="速度" value={String(speed)} onChange={(e: ChangeEvent<HTMLSelectElement>) => { setSpeed(Number(e.target.value)); e.currentTarget.blur(); }}>
              <option value="0.35">速度 0.35×</option>
              <option value="0.5">速度 0.5×</option>
              <option value="0.75">速度 0.75×</option>
              <option value="1">速度 1.0×</option>
            </select>
            <button className="btn btn-ghost" aria-pressed={faceMouse} title="預設關：用 J／L 轉身。開啟後以滑鼠優先（游標在場地上時角色一直面向游標，會蓋掉 J／L）" onClick={blurAfter(() => setFaceMouse(!faceMouse))}>🖱 滑鼠轉向：{faceMouse ? "開" : "關"}</button>
          </div>
          <div className="keyhelp"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 移動 ・ <kbd>J</kbd><kbd>L</kbd> 轉身（可開滑鼠轉向） ・ <kbd>Q</kbd> 防擊退 ・ <kbd>E</kbd> 疾跑 ・ <kbd>Space</kbd> 暫停 ・ <kbd>R</kbd> 重新開始</div>
        </section>

        <aside className="side-dock">
          {sum ? null : <div className="card">
            <h3>你的狀態</h3>
            <div className="chips">
              <span className="chip">{me} 號</span>
              <span className="chip">{me % 2 ? "奇數・外側前" : "偶數・內側後"}</span>
              <span className="chip">{practice ? "練習（有提示）" : "正式挑戰"}</span>
              {demo ? <span className="chip warn">示範中</span> : null}
              {hud.vuln ? <span className="chip warn">魔法受傷中</span> : null}
              {hud.arm > 0 ? <span className="chip ok">防擊退 {hud.arm.toFixed(1)}s</span> : null}
              {hud.sprint > 0 ? <span className="chip ok">疾跑 {hud.sprint.toFixed(1)}s</span> : null}
              {lenient ? <span className={"chip" + (hud.mistakes ? " danger" : "")}>失誤 {hud.mistakes} 次</span> : null}
            </div>
          </div>}
          {sum ? null : <div className="card">
            <h3>{showCue ? "即時提示" : "即時提示（正式挑戰已隱藏）"}</h3>
            {showCue ? <div className={"cue" + (hud.cueWarn ? " warn" : "")}>{hud.cue}</div> : <div className="cue muted">無提示模式：請憑記憶與判斷走位。需要提示時切換到「練習（有提示）」。</div>}
          </div>}
          {sum ? (
            <div className={"result " + (sum.demo ? "demo" : sum.passed ? "pass" : "fail")} role="status">
              <div className="rt">{sum.demo ? "▶ 示範完成" : sum.passed ? "✓ 通過" : "✗ 失敗"}<span className="rt-sub">　{sum.n} 號 ・ {sum.mode}</span></div>
              <div className="sum-meta mono">
                <span>爆炸模式 {sum.pattern}</span><span>用時 {sum.t.toFixed(1)} 秒</span><span>失誤 {sum.count} 次</span>
              </div>
              <ul className="chk">
                {sum.checks.map((c, i) => (
                  <li key={i} className={c.ok === true ? "ok" : c.ok === false ? "bad" : "na"}>
                    <span className="ic">{c.ok === true ? "✓" : c.ok === false ? "✗" : "–"}</span>
                    <span className="lb">{c.label}</span><span className="dt mono">{c.detail}</span>
                  </li>
                ))}
              </ul>
              {sum.reasons.length > 0 ? <div className="why"><b>失誤原因</b><ul>{sum.reasons.slice(0, 4).map((w, i) => <li key={i}>{w}</li>)}{sum.reasons.length > 4 ? <li>…另 {sum.reasons.length - 4} 項（見「判定紀錄」）</li> : null}</ul></div> : null}
              <div className="tip"><b>正確站位／面向</b>　{sum.tip}</div>
              <div className="actions">
                <button className="btn btn-primary" onClick={blurAfter(() => reset())}>{sum.demo ? "換自己練習 (R)" : "再練一次 (R)"}</button>
              </div>
            </div>
          ) : null}
          <details className="card">
            <summary>判定紀錄</summary>
            <div className="logbox">
              {hud.log.length === 0 ? <div className="logline">按「開始」後顯示</div> : hud.log.map((l, i) => <div key={i} className={"logline mono" + (l.bad ? " bad" : "")}>{l.t.toFixed(1)}s　{l.text}</div>)}
            </div>
          </details>
          <details className="card">
            <summary>操作說明</summary>
            <div className="small">
              <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>／方向鍵：移動（角色會面向移動方向）</div>
              <div><b>滑鼠轉向</b>（預設關）：開啟後以滑鼠優先，角色一直面向游標（移動中也會轉向）；按畫面下方「滑鼠轉向」開關</div>
              <div><kbd>J</kbd>／<kbd>L</kbd>：原地轉身（預設可直接用；若開啟滑鼠轉向，游標在畫布內時以滑鼠優先，會覆蓋 <kbd>J</kbd>／<kbd>L</kbd>）</div>
              <div><kbd>Q</kbd>：防擊退（6秒） ・ <kbd>E</kbd>：疾跑（10秒）</div>
              <div><kbd>Space</kbd>：暫停 ・ <kbd>R</kbd>：重新開始 ・ 示範模式中滑鼠轉向不生效</div>
            </div>
          </details>
          {showCue ? (
            <details className="card">
              <summary>1211式重點（影片）</summary>
              <div className="small">
                <ul>
                  <li>爆炸成對出現，每次順時針轉45°，第5、10次在中央。全隊在中央集合，看第1次爆炸，朝北側（正左右時取右邊／東）那一發的位置出發。</li>
                  <li><b>爆炸共 10 次，不是 8 次：</b>外圈「4 組對角（每組 2 顆）順時針轉 45°」×2 輪＝8 次外圈爆炸（剛好對應外周 8 個方位，每輪走完一整圈），再加上第 5、10 次的中央爆炸。</li>
                  <li>每次爆炸結束後就跑進剛爆炸的位置（追著爆炸順時針走），數地板內側的線決定站位。</li>
                  <li>奇數站線上外側（前）、面向外側；巡航追擊者出現在背後，扇形斬向外，所以一定要開防擊退。偶數站同一條線手前的內側（後）、面向追擊者，突進會穿過場地中央。</li>
                  <li>場標：A＝北、B＝東、C＝南、D＝西（畫在外圈白線外側）。正左右（模式4）時起點取右邊＝B（東）。</li>
                  <li>1・2號：第1條線。3・4號：第3條線。5・6號：第4條線。7・8號：第5條線。</li>
                  <li>5～8號先在第3條線手前停下，等第6次爆炸後才過線。6號停在第4條線手前（內側後方、逆時針側），等5號吃完扇形後再順時針跨過第4條線，躲第9次爆炸。</li>
                  <li>處理完從內周追上大家；第10次（中央）爆炸後、確認追擊者突進8號後全員到中央。</li>
                </ul>
              </div>
            </details>
          ) : null}
        </aside>
      </main>
    </div>
  );
}


const SCALE = 0.41;

function draw(cv: HTMLCanvasElement | null, g: G, guide: boolean, now: number, demo = false) {
  if (!cv) return;
  const ctx = cv.getContext("2d");
  if (!ctx) return;
  const W = cv.width, H = cv.height, cx = W / 2, cy = H / 2, R = W * SCALE;
  const X = (x: number) => cx + x * R;
  const Y = (y: number) => cy - y * R;
  const circ = (r: number) => { ctx.beginPath(); ctx.arc(cx, cy, r * R, 0, Math.PI * 2); };
  const ang = (deg: number) => (deg - 90) * D; // 0°=北，順時針
  // 文字描邊（只用於提升可讀性，不影響任何幾何／判定）
  const halo = (txt: string, x: number, y: number, w: number) => { ctx.save(); ctx.lineJoin = "round"; ctx.lineWidth = w; ctx.strokeStyle = "rgba(10,6,2,0.9)"; ctx.strokeText(txt, x, y); ctx.restore(); };
  ctx.fillStyle = "#1d1812"; ctx.fillRect(0, 0, W, H);

  // --- 地板（依絕亞歷山大實際場地結構）---
  circ(1.1); ctx.fillStyle = "#2c2218"; ctx.fill();
  circ(1.0); ctx.fillStyle = "#694c31"; ctx.fill();
  // 外圍白線內側 16 個向內齒狀標記
  for (let i = 0; i < 16; i++) {
    const a = i * 22.5;
    const p1 = P(a - 2.6, 0.995), p2 = P(a + 2.6, 0.995), p3 = P(a, 0.89);
    ctx.beginPath(); ctx.moveTo(X(p1.x), Y(p1.y)); ctx.lineTo(X(p2.x), Y(p2.y)); ctx.lineTo(X(p3.x), Y(p3.y)); ctx.closePath();
    ctx.fillStyle = "#8f7651"; ctx.fill();
    ctx.strokeStyle = "rgba(28,16,8,0.65)"; ctx.lineWidth = 1.2; ctx.stroke();
  }
  // 外層雙環銅邊
  circ(0.87); ctx.fillStyle = "#765d3d"; ctx.fill();
  circ(0.81); ctx.fillStyle = "#5c452b"; ctx.fill();
  // 中間暗銅色安全跑道環（單排 24 顆白燈，每 45° 區間 3 顆）
  circ(0.74); ctx.fillStyle = "#4b2c1a"; ctx.fill();
  circ(0.56); ctx.fillStyle = "#857153"; ctx.fill();
  for (let i = 0; i < 24; i++) {
    const p = P((i + 0.5) * 15, 0.65);
    ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), 5.2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(35,20,10,0.75)"; ctx.fill();
    ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), 3.6, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(236,225,198,0.9)"; ctx.fill();
  }
  ctx.strokeStyle = "#f3eee2"; ctx.lineWidth = 3.2; circ(1.0); ctx.stroke();
  ctx.strokeStyle = "rgba(22,13,6,0.75)"; ctx.lineWidth = 2;
  circ(0.87); ctx.stroke(); circ(0.81); ctx.stroke(); circ(0.74); ctx.stroke(); circ(0.56); ctx.stroke();
  // 放射線（內盤 8 條線）
  for (let i = 0; i < 8; i++) {
    const a = i * 45;
    const k = (((a - g.base) % 360) + 360) % 360 / 45;
    const p0 = P(a, 0.11), p1 = P(a, 0.56), p2 = P(a, 1.0);
    ctx.strokeStyle = "rgba(255,255,255,0.16)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(X(p1.x), Y(p1.y)); ctx.lineTo(X(p2.x), Y(p2.y)); ctx.stroke();
    ctx.strokeStyle = k >= 1 && k <= 5 ? "rgba(255,248,225,0.95)" : "rgba(255,248,225,0.55)"; ctx.lineWidth = k >= 1 && k <= 5 ? 2.5 : 1.5;
    ctx.beginPath(); ctx.moveTo(X(p0.x), Y(p0.y)); ctx.lineTo(X(p1.x), Y(p1.y)); ctx.stroke();
    const lp = P(a + 7, 0.37);
    ctx.font = "bold 18px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const label = k === 0 ? "起點" : k <= 5 ? "第" + k + "條" : "";
    if (label) { halo(label, X(lp.x), Y(lp.y), 5); ctx.fillStyle = k === 0 ? "#ffe08a" : "#fff6dc"; ctx.fillText(label, X(lp.x), Y(lp.y)); }
  }
  circ(0.11); ctx.fillStyle = "#5b4a33"; ctx.fill(); ctx.strokeStyle = "rgba(20,12,6,0.85)"; ctx.lineWidth = 3; ctx.stroke();
  circ(0.065); ctx.strokeStyle = "rgba(185,155,105,0.6)"; ctx.lineWidth = 1.5; ctx.stroke();
  // 順時針箭頭
  ctx.strokeStyle = "rgba(255,224,138,0.55)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, 1.05 * R, ang(g.base + 8), ang(g.base + 40)); ctx.stroke();
  const ah = P(g.base + 42, 1.05), ab1 = P(g.base + 36, 1.09), ab2 = P(g.base + 36, 1.01);
  ctx.beginPath(); ctx.moveTo(X(ah.x), Y(ah.y)); ctx.lineTo(X(ab1.x), Y(ab1.y)); ctx.lineTo(X(ab2.x), Y(ab2.y)); ctx.closePath(); ctx.fillStyle = "rgba(255,224,138,0.8)"; ctx.fill();

  ctx.save(); circ(1.1); ctx.clip();
  // --- 爆炸 ---
  for (const b of g.booms) {
    const t0 = b.det - TELE, t = g.t;
    if (t < t0 || t > b.det + LINGER) continue;
    for (const c of b.centers) {
      const r = b.r * R;
      ctx.beginPath(); ctx.arc(X(c.x), Y(c.y), r, 0, Math.PI * 2);
      if (t < b.det) {
        const u = (t - t0) / TELE;
        ctx.fillStyle = "rgba(255,150,40," + (0.1 + 0.22 * u).toFixed(3) + ")"; ctx.fill();
        ctx.setLineDash([8, 6]); ctx.strokeStyle = "rgba(255,200,80,0.95)"; ctx.lineWidth = 2.5; ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(X(c.x), Y(c.y), r * u, 0, Math.PI * 2); ctx.strokeStyle = "rgba(255,170,60,0.9)"; ctx.lineWidth = 2; ctx.stroke();
      } else if (t < b.det + FLASH) {
        ctx.fillStyle = "rgba(255,246,200,0.92)"; ctx.fill(); ctx.strokeStyle = "#ffd447"; ctx.lineWidth = 6; ctx.stroke();
      } else {
        const u = (t - b.det - FLASH) / (LINGER - FLASH);
        ctx.fillStyle = "rgba(235,110,25," + (0.6 * (1 - u)).toFixed(3) + ")"; ctx.fill();
        ctx.strokeStyle = "rgba(255,212,71," + (1 - u).toFixed(3) + ")"; ctx.lineWidth = 4; ctx.stroke();
      }
      ctx.font = "bold 28px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = t < b.det ? "rgba(255,240,200,0.9)" : "rgba(80,30,0,0.8)";
      ctx.fillText(String(b.idx), X(c.x), Y(c.y));
    }
    if (t >= b.det + FLASH) {
      const c = b.centers[0];
      ctx.font = "bold 17px sans-serif"; ctx.fillStyle = "rgba(255,240,200,0.95)";
      halo("已爆炸・可進入", X(c.x), Y(c.y) + 26, 4.5); ctx.fillText("已爆炸・可進入", X(c.x), Y(c.y) + 26);
    }
  }

  // --- 巡航追擊者 ---
  const pulse = (0.22 + 0.12 * Math.sin(now * 9)).toFixed(3);
  const cone = (o: V, dir: V, fill: string) => {
    const a0 = Math.atan2(dir.x, dir.y) / D;
    ctx.beginPath(); ctx.moveTo(X(o.x), Y(o.y)); ctx.arc(X(o.x), Y(o.y), CONE_LEN * R, ang(a0 - CONE_HALF), ang(a0 + CONE_HALF)); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  };
  const rect = (o: V, dd: V, fill: string) => {
    const px = -dd.y * DASH_HALF, py = dd.x * DASH_HALF, e = { x: o.x + dd.x * 2.4, y: o.y + dd.y * 2.4 };
    ctx.beginPath(); ctx.moveTo(X(o.x + px), Y(o.y + py)); ctx.lineTo(X(e.x + px), Y(e.y + py)); ctx.lineTo(X(e.x - px), Y(e.y - py)); ctx.lineTo(X(o.x - px), Y(o.y - py)); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  };
  for (const l of g.lcs) {
    const t = g.t;
    if (t < l.spawn || t > l.dash + 0.6) continue;
    const odd = g.actors[l.odd - 1], even = g.actors[l.even - 1];
    let ccp = ccPos(g, l);
    if (!l.doneC) cone(ccp, { x: Math.sin(odd.face), y: Math.cos(odd.face) }, "rgba(255,70,150," + pulse + ")");
    else if (t < l.cleave + 0.4 && l.dir) cone(l.origin as V, l.dir, "rgba(255,50,80,0.6)");
    if (l.doneC && !l.doneD) rect(ccp, norm({ x: even.x - ccp.x, y: even.y - ccp.y }), "rgba(255,70,150," + pulse + ")");
    if (l.doneD && l.dashFrom && l.dashDir) {
      if (t < l.dash + 0.4) rect(l.dashFrom, l.dashDir, "rgba(255,50,80,0.6)");
      const u = Math.min(1, (t - l.dash) / 0.4);
      ccp = { x: l.dashFrom.x + l.dashDir.x * 2.2 * u, y: l.dashFrom.y + l.dashDir.y * 2.2 * u };
    }
    ctx.beginPath(); ctx.arc(X(ccp.x), Y(ccp.y), 0.05 * R, 0, Math.PI * 2); ctx.fillStyle = "#d9d2ff"; ctx.fill(); ctx.strokeStyle = "#4b3fa8"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#231c52"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("追擊", X(ccp.x), Y(ccp.y));
  }
  ctx.restore();

  // --- 建議站位 ---
  const meA = g.actors.find((a) => a.human) as Actor;
  if (guide) {
    const gh = g.ghost;
    const c = gh.cmds[gh.ci];
    const pts: V[] = [{ x: gh.x, y: gh.y }, ...c.pts.slice(gh.pj)];
    const nx = gh.cmds[gh.ci + 1];
    ctx.strokeStyle = "rgba(110,225,255,0.8)"; ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]);
    ctx.beginPath(); pts.forEach((p, i) => { if (i === 0) ctx.moveTo(X(p.x), Y(p.y)); else ctx.lineTo(X(p.x), Y(p.y)); }); ctx.stroke(); ctx.setLineDash([]);
    if (nx && nx.pts.length) {
      const q = nx.pts[nx.pts.length - 1];
      ctx.beginPath(); ctx.arc(X(q.x), Y(q.y), 0.04 * R, 0, Math.PI * 2); ctx.strokeStyle = "rgba(110,225,255,0.45)"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "rgba(140,235,255,0.95)"; ctx.font = "bold 15px sans-serif"; ctx.textAlign = "center"; halo("下一個點", X(q.x), Y(q.y) - 18, 4); ctx.fillText("下一個點", X(q.x), Y(q.y) - 18);
    }
    ctx.beginPath(); ctx.arc(X(gh.x), Y(gh.y), 0.05 * R, 0, Math.PI * 2);
    ctx.strokeStyle = "#6fe0ff"; ctx.lineWidth = 3; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(X(gh.x), Y(gh.y)); ctx.lineTo(X(gh.x + Math.sin(gh.face) * 0.09), Y(gh.y + Math.cos(gh.face) * 0.09)); ctx.strokeStyle = "rgba(110,225,255,0.9)"; ctx.lineWidth = 2; ctx.stroke();
  }

  // --- 玩家 ---
  for (const a of g.actors) {
    const rr = 0.036 * R;
    ctx.beginPath(); ctx.moveTo(X(a.x), Y(a.y)); ctx.lineTo(X(a.x + Math.sin(a.face) * 0.085), Y(a.y + Math.cos(a.face) * 0.085));
    ctx.strokeStyle = a.human ? "#ffffff" : "rgba(255,255,255,0.7)"; ctx.lineWidth = a.human ? 3 : 2; ctx.stroke();
    if (a.human && !a.dead) {
      // 面向箭頭（只畫在玩家自己身上：明亮箭頭，一眼看出面向）
      const fx = Math.sin(a.face), fy = Math.cos(a.face);
      const tip = { x: a.x + fx * 0.165, y: a.y + fy * 0.165 }, b0 = 0.092, hw = 0.034;
      const bl = { x: a.x + fx * b0 - fy * hw, y: a.y + fy * b0 + fx * hw }, br = { x: a.x + fx * b0 + fy * hw, y: a.y + fy * b0 - fx * hw };
      ctx.beginPath(); ctx.moveTo(X(a.x + fx * 0.04), Y(a.y + fy * 0.04)); ctx.lineTo(X(a.x + fx * 0.1), Y(a.y + fy * 0.1));
      ctx.strokeStyle = "#101010"; ctx.lineWidth = 7; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(X(tip.x), Y(tip.y)); ctx.lineTo(X(bl.x), Y(bl.y)); ctx.lineTo(X(br.x), Y(br.y)); ctx.closePath();
      ctx.fillStyle = "#ffe14a"; ctx.fill(); ctx.lineWidth = 2.5; ctx.lineJoin = "round"; ctx.strokeStyle = "#101010"; ctx.stroke(); ctx.lineJoin = "miter";
    }
    ctx.beginPath(); ctx.arc(X(a.x), Y(a.y), rr, 0, Math.PI * 2);
    const odd = a.n % 2 === 1;
    ctx.fillStyle = a.dead ? "#555" : odd ? "#f6f3ea" : "#d8453a"; ctx.fill();
    ctx.lineWidth = a.human ? 4 : 2;
    ctx.strokeStyle = a.human ? "#39d0ff" : a.vulnUntil > g.t ? "#c060ff" : "#222"; ctx.stroke();
    ctx.fillStyle = odd ? "#1d1a14" : "#ffffff"; ctx.font = "bold 15px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(a.n), X(a.x), Y(a.y) + 1);
  }
  if (meA && meA.armUntil > g.t && !meA.dead) { ctx.beginPath(); ctx.arc(X(meA.x), Y(meA.y), 0.055 * R, 0, Math.PI * 2); ctx.strokeStyle = "rgba(143,211,255,0.8)"; ctx.lineWidth = 2; ctx.stroke(); }

  // --- 場標 A(北)/B(東)/C(南)/D(西)：白線外側的細環上，不壓到燈與放射線標籤 ---
  const marks: [string, number, string, string][] = [["A", 0, "#e0483c", "#fff"], ["B", 90, "#f0c53a", "#1b1408"], ["C", 180, "#3aa0e8", "#fff"], ["D", 270, "#a65be0", "#fff"]];
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (const [lb, deg, col, tc] of marks) {
    const p = P(deg, 1.062);
    ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), 10, 0, Math.PI * 2); ctx.fillStyle = col; ctx.globalAlpha = 0.92; ctx.fill(); ctx.globalAlpha = 1;
    ctx.lineWidth = 2; ctx.strokeStyle = "rgba(10,6,2,0.85)"; ctx.stroke();
    ctx.font = "bold 14px sans-serif"; ctx.fillStyle = tc; ctx.fillText(lb, X(p.x), Y(p.y) + 1);
  }
  if (g.t < D1 - TELE) { ctx.font = "bold 15px sans-serif"; ctx.fillStyle = "#fff6dc"; halo("全員集合", cx, cy + 0.2 * R, 4); ctx.fillText("全員集合", cx, cy + 0.2 * R); }
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  if (g.t < D1 - TELE) { ctx.fillStyle = "#fff"; ctx.font = "bold 22px sans-serif"; halo("骰子號碼分配完畢，全員中央集合", cx, 19, 5); ctx.fillText("骰子號碼分配完畢，全員中央集合", cx, 19); }
  else if (g.t < D1) { ctx.fillStyle = "#ffe08a"; ctx.font = "bold 22px sans-serif"; halo("看第1次爆炸：北側（正左右取右邊）＝起點", cx, 19, 5); ctx.fillText("看第1次爆炸：北側（正左右取右邊）＝起點", cx, 19); }
  if (g.over) {
    ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(0, H - 56, W, 56);
    const msg = demo ? "示範完成（自動走位）" : g.result;
    ctx.fillStyle = demo ? "#ffe08a" : g.result.startsWith("成功") ? "#9be38a" : "#ff9a7a"; ctx.font = "bold 24px sans-serif"; halo(msg, cx, H - 28, 5); ctx.fillText(msg, cx, H - 28);
  }
}
