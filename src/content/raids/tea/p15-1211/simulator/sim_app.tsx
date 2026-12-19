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
    note(g, a.n + "號沒有面向追擊者也沒開防擊退，被擊退", true);
    if (Math.hypot(end.x, end.y) > 1.0) fail(g, a, "被擊退出白線外（場外）");
    else if (a.human) a.mistakes.push("被擊退");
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
  6: [...COMMON_START, { at: det(2), text: "跟著大家順時針追爆炸，數地板內側的線" }, WAIT3, { at: det(6), text: "6號：在「第4條線」後方（內側）的手前停下" }, { at: hitT(5) + 0.3, text: "5號吃完扇形後，跨過第4條線躲第9次爆炸！" }, { at: det(9), text: "面向追擊者，按 Q 防擊退，等突進" }, { at: hitT(6) + 0.1, text: "按 E 疾跑，從內周追上大家" }, { at: det(10), text: "第10次（中央）爆炸後到中央集合" }],
  7: [...COMMON_START, { at: det(2), text: "跟著大家順時針追爆炸，數地板內側的線" }, WAIT3, { at: det(7), text: "7號：第7次爆炸後到「第5條線」的外側（前），面向外側" }, { at: hitT(7) - 1.6, text: "按 Q 防擊退" }, { at: hitT(7) + 0.1, text: "先別動！確認追擊者突進8號之後才往中央" }, { at: hitT(8) + 0.2, text: "往中央集合" }],
  8: [...COMMON_START, { at: det(2), text: "跟著大家順時針追爆炸，數地板內側的線" }, WAIT3, { at: det(7), text: "8號：在「第5條線」手前的內側（後），面向追擊者" }, { at: hitT(8) - 1.6, text: "按 Q 防擊退" }, { at: hitT(8) + 0.1, text: "確認突進後往中央集合" }],
};
function cueFor(n: number, t: number) {
  let c = CUES[n][0].text;
  for (const k of CUES[n]) if (t >= k.at) c = k.text;
  return c;
}

// ===== 介面 =====
export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pattern, setPattern] = useState<number>(0);
  const [me, setMe] = useState<number>(1);
  const [speed, setSpeed] = useState<number>(1);
  const [running, setRunning] = useState<boolean>(false);
  const [demo, setDemo] = useState<boolean>(false);
  const [guide, setGuide] = useState<boolean>(true);
  const [lenient, setLenient] = useState<boolean>(false);
  const [faceMouse, setFaceMouse] = useState<boolean>(false);
  const [hud, setHud] = useState<{ t: number; result: string; cue: string; log: LogItem[]; vuln: boolean; arm: number; sprint: number; next: string; cc: string; mistakes: number }>({ t: 0, result: "", cue: CUES[1][0].text, log: [], vuln: false, arm: 0, sprint: 0, next: "", cc: "", mistakes: 0 });
  const [, force] = useState(0);

  const gRef = useRef<G>(makeGame(2, 1, false));
  const shownRef = useRef<number>(2);
  const keys = useRef<Record<string, boolean>>({});
  const mouse = useRef<{ x: number; y: number; inside: boolean }>({ x: 0, y: 0, inside: false });
  const cfg = useRef({ speed, running, demo, guide, faceMouse });
  cfg.current = { speed, running, demo, guide, faceMouse };

  const reset = (p?: number, m?: number, len?: boolean) => {
    const pat = p ?? (pattern === 0 ? 1 + Math.floor(Math.random() * 4) : pattern);
    gRef.current = makeGame(pat, m ?? me, len ?? lenient);
    shownRef.current = pat;
    setRunning(false);
    force((x) => x + 1);
  };

  useEffect(() => { reset(); }, []);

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
      if (k === "r" || c === "KeyR") reset();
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
      draw(canvasRef.current, g, c.guide && !c.demo, now / 1000);
      hudTick += dtReal;
      if (hudTick > 0.1) {
        hudTick = 0;
        const nb = g.booms.find((b) => !b.done);
        const nl = g.lcs.find((l) => !l.doneD);
        let cc = "";
        if (nl) cc = !nl.doneC ? "下一擊：扇形斬 → " + nl.odd + "號（" + Math.max(0, nl.cleave - g.t).toFixed(1) + " 秒）" : "下一擊：突進 → " + nl.even + "號（" + Math.max(0, nl.dash - g.t).toFixed(1) + " 秒）";
        setHud({ t: g.t, result: g.result, cue: cueFor(meA.n, g.t), log: g.log.slice(0, 10), vuln: meA.vulnUntil > g.t, arm: Math.max(0, meA.armUntil - g.t), sprint: Math.max(0, meA.sprintUntil - g.t),
          next: nb ? "下一次爆炸：第" + nb.idx + "次（" + Math.max(0, nb.det - g.t).toFixed(1) + " 秒）" : "爆炸已全部結束", cc, mistakes: meA.mistakes.length });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const cv = canvasRef.current; if (!cv) return;
    const r = cv.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * cv.width;
    const py = ((e.clientY - r.top) / r.height) * cv.height;
    const R = cv.width * SCALE;
    mouse.current = { x: (px - cv.width / 2) / R, y: (cv.height / 2 - py) / R, inside: true };
  };

  const btn: CSSProperties = { padding: "6px 12px", borderRadius: 8, border: "1px solid #8a7a5a", background: "#2b2620", color: "#f3ead6", cursor: "pointer", fontSize: 14 };
  const sel: CSSProperties = { ...btn, padding: "5px 8px" };
  const box: CSSProperties = { background: "#241f18", border: "1px solid #4a4030", borderRadius: 10, padding: 10 };

  return (
    <div style={{ minHeight: "100vh", background: "#17140f", color: "#f1e8d4", fontFamily: "system-ui, 'Noto Sans TC', sans-serif", padding: 16, boxSizing: "border-box" }}>
      <h1 style={{ margin: "0 0 4px", fontSize: 24 }}>絕亞歷山大・骰子階段（限制解除）1211式 模擬器</h1>
      <p style={{ margin: "0 0 12px", color: "#cdbf9f", fontSize: 14 }}>依影片〈サイコロフェーズ 1～8番視点 1211式〉的圖解與 1～8 號實戰視角製作。畫面上方＝頭的方向。地板內側的放射線依起點順時針標為第1～5條線。</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start" }}>
        <canvas ref={canvasRef} width={680} height={680} tabIndex={0} onPointerDown={() => { canvasRef.current?.focus(); }} onPointerMove={onMove} onPointerLeave={() => { mouse.current.inside = false; }}
          style={{ width: "min(680px, 100%)", aspectRatio: "1 / 1", height: "auto", borderRadius: 12, outline: "none", touchAction: "none", background: "#1d1812" }} />
        <div style={{ flex: "1 1 300px", minWidth: 280, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <label>我的號碼
              <select style={sel} value={String(me)} onChange={(e: ChangeEvent<HTMLSelectElement>) => { const v = Number(e.target.value); setMe(v); reset(undefined, v); }}>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={String(n)}>{n}號{n % 2 ? "（奇數・外側前）" : "（偶數・內側後）"}</option>)}
              </select>
            </label>
            <label>爆炸模式
              <select style={sel} value={String(pattern)} onChange={(e: ChangeEvent<HTMLSelectElement>) => { const v = Number(e.target.value); setPattern(v); reset(v === 0 ? undefined : v); }}>
                <option value="0">隨機</option>
                <option value="1">模式1：西北＋東南（起點西北）</option>
                <option value="2">模式2：北＋南（起點北）</option>
                <option value="3">模式3：東北＋西南（起點東北）</option>
                <option value="4">模式4：西＋東（起點東／右）</option>
              </select>
            </label>
            <label>速度
              <select style={sel} value={String(speed)} onChange={(e: ChangeEvent<HTMLSelectElement>) => setSpeed(Number(e.target.value))}>
                <option value="0.35">0.35×</option>
                <option value="0.5">0.5×</option>
                <option value="0.75">0.75×</option>
                <option value="1">1×</option>
              </select>
            </label>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button style={{ ...btn, background: "#6b4f1d" }} onClick={() => { if (gRef.current.over) reset(); setRunning((r) => !r); }}>{running ? "暫停（空白鍵）" : "開始／繼續（空白鍵）"}</button>
            <button style={btn} onClick={() => reset()}>重置（R）</button>
          </div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 14 }}>
            <label><input type="checkbox" checked={demo} onChange={(e: ChangeEvent<HTMLInputElement>) => setDemo(e.target.checked)} /> 示範模式（自動走位）</label>
            <label><input type="checkbox" checked={guide} onChange={(e: ChangeEvent<HTMLInputElement>) => setGuide(e.target.checked)} /> 顯示建議站位與路線</label>
            <label><input type="checkbox" checked={lenient} onChange={(e: ChangeEvent<HTMLInputElement>) => { setLenient(e.target.checked); reset(undefined, undefined, e.target.checked); }} /> 練習模式（失誤不結束）</label>
            <label><input type="checkbox" checked={faceMouse} onChange={(e: ChangeEvent<HTMLInputElement>) => setFaceMouse(e.target.checked)} /> 面向滑鼠游標</label>
          </div>
          <div style={box}>
            <div style={{ fontSize: 13, color: "#bbaa86" }}>時間 {hud.t.toFixed(1)} 秒　本次模式：{shownRef.current}</div>
            <div style={{ fontSize: 13, color: "#e3c27a", marginTop: 2 }}>{hud.next}{hud.cc ? "　｜　" + hud.cc : ""}</div>
            <div style={{ fontSize: 17, marginTop: 6 }}>提示：{hud.cue}</div>
            <div style={{ fontSize: 14, marginTop: 4 }}>
              {hud.vuln ? <span style={{ color: "#ff9a6b" }}>魔法受傷中　</span> : null}
              {hud.arm > 0 ? <span style={{ color: "#8fd3ff" }}>防擊退 {hud.arm.toFixed(1)}s　</span> : null}
              {hud.sprint > 0 ? <span style={{ color: "#a6f0a0" }}>疾跑 {hud.sprint.toFixed(1)}s　</span> : null}
              {lenient ? <span>失誤 {hud.mistakes} 次</span> : null}
            </div>
            {hud.result ? <div style={{ fontSize: 20, marginTop: 6, color: hud.result.startsWith("成功") ? "#9be38a" : "#ff8f70" }}>{hud.result}</div> : null}
          </div>
          <div style={{ ...box, fontSize: 13 }}>
            <div style={{ color: "#bbaa86", marginBottom: 4 }}>操作</div>
            <div>WASD／方向鍵：移動（角色會面向移動方向）　J／L：原地轉身　Q：防擊退（6秒）　E：疾跑（10秒）　空白鍵：暫停　R：重置</div>
            <div style={{ marginTop: 6, color: "#bbaa86" }}>1211式重點（影片）</div>
            <ul style={{ margin: "4px 0 0 18px", padding: 0, lineHeight: 1.6 }}>
              <li>爆炸成對出現，每次順時針轉45°，第5、10次在中央。全隊在中央集合，看第1次爆炸，朝北側（正左右時取右邊／東）那一發的位置出發。</li>
              <li>每次爆炸結束後就跑進剛爆炸的位置（追著爆炸順時針走），數地板內側的線決定站位。</li>
              <li>奇數站線上外側（前）、面向外側；巡航追擊者出現在背後，扇形斬向外，所以一定要開防擊退。偶數站同一條線手前的內側（後）、面向追擊者，突進會穿過場地中央。</li>
              <li>1・2號：第1條線。3・4號：第3條線。5・6號：第4條線。7・8號：第5條線。</li>
              <li>5～8號先在第3條線手前停下，等第6次爆炸後才過線。6號在5號吃完扇形後要跨過第4條線躲第9次爆炸。</li>
              <li>處理完從內周追上大家；第10次（中央）爆炸後、確認追擊者突進8號後全員到中央。</li>
            </ul>
          </div>
          <div style={{ ...box, fontSize: 13, maxHeight: 200, overflow: "auto" }}>
            <div style={{ color: "#bbaa86", marginBottom: 4 }}>紀錄</div>
            {hud.log.length === 0 ? <div>按「開始」後顯示</div> : hud.log.map((l, i) => <div key={i} style={{ color: l.bad ? "#ff9a7a" : "#e8dcc0" }}>{l.t.toFixed(1)}s　{l.text}</div>)}
          </div>
        </div>
      </div>
    </div>
  );
}

const SCALE = 0.41;

function draw(cv: HTMLCanvasElement | null, g: G, guide: boolean, now: number) {
  if (!cv) return;
  const ctx = cv.getContext("2d");
  if (!ctx) return;
  const W = cv.width, H = cv.height, cx = W / 2, cy = H / 2, R = W * SCALE;
  const X = (x: number) => cx + x * R;
  const Y = (y: number) => cy - y * R;
  const circ = (r: number) => { ctx.beginPath(); ctx.arc(cx, cy, r * R, 0, Math.PI * 2); };
  const ang = (deg: number) => (deg - 90) * D; // 0°=北，順時針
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
    ctx.font = "bold 13px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const label = k === 0 ? "起點" : k <= 5 ? "第" + k + "條" : "";
    if (label) { ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.75)"; ctx.strokeText(label, X(lp.x), Y(lp.y)); ctx.fillStyle = k === 0 ? "#ffe08a" : "#fff6dc"; ctx.fillText(label, X(lp.x), Y(lp.y)); }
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
      ctx.font = "bold 13px sans-serif"; ctx.fillStyle = "rgba(255,240,200,0.95)";
      ctx.fillText("已爆炸・可進入", X(c.x), Y(c.y) + 24);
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
    ctx.fillStyle = "#231c52"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("追擊", X(ccp.x), Y(ccp.y));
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
      ctx.fillStyle = "rgba(110,225,255,0.8)"; ctx.font = "11px sans-serif"; ctx.textAlign = "center"; ctx.fillText("下一個點", X(q.x), Y(q.y) - 16);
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
    ctx.beginPath(); ctx.arc(X(a.x), Y(a.y), rr, 0, Math.PI * 2);
    const odd = a.n % 2 === 1;
    ctx.fillStyle = a.dead ? "#555" : odd ? "#f6f3ea" : "#d8453a"; ctx.fill();
    ctx.lineWidth = a.human ? 4 : 2;
    ctx.strokeStyle = a.human ? "#39d0ff" : a.vulnUntil > g.t ? "#c060ff" : "#222"; ctx.stroke();
    ctx.fillStyle = odd ? "#1d1a14" : "#ffffff"; ctx.font = "bold 15px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(a.n), X(a.x), Y(a.y) + 1);
  }
  if (meA && meA.armUntil > g.t && !meA.dead) { ctx.beginPath(); ctx.arc(X(meA.x), Y(meA.y), 0.055 * R, 0, Math.PI * 2); ctx.strokeStyle = "rgba(143,211,255,0.8)"; ctx.lineWidth = 2; ctx.stroke(); }

  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  if (g.t < D1 - TELE) { ctx.fillStyle = "#fff"; ctx.font = "bold 20px sans-serif"; ctx.fillText("骰子號碼分配完畢，全員中央集合", cx, 22); }
  else if (g.t < D1) { ctx.fillStyle = "#ffe08a"; ctx.font = "bold 20px sans-serif"; ctx.fillText("看第1次爆炸：北側（正左右取右邊）＝起點", cx, 22); }
  if (g.over) {
    ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(0, H - 56, W, 56);
    ctx.fillStyle = g.result.startsWith("成功") ? "#9be38a" : "#ff9a7a"; ctx.font = "bold 22px sans-serif"; ctx.fillText(g.result, cx, H - 28);
  }
}
