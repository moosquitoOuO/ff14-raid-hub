// Generated verbatim from validated sim_app.tsx model. Run node scripts/workshop/generate-1211-rules.mjs.
// Model SHA-256: 1f308bf4e94742d66a3d5cbe69c193b6782e30ee04cab14fb183f899744ed95c
const D = Math.PI / 180;
const D1 = 5.0; // 第1次爆炸引爆時間（秒）
const DT = 2.4; // 爆炸間隔
const det = (i) => D1 + (i - 1) * DT;
const hitT = (k) => det(4) + (k - 1) * DT + 0.5; // 巡航追擊者第k擊：1號扇形在第4次爆炸、2號突進在第5次…
const END_T = hitT(8) + 3.2;
const TELE = 1.8; // 爆炸預兆時間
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
const P = (deg, r) => ({ x: r * Math.sin(deg * D), y: r * Math.cos(deg * D) });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const norm = (v) => { const l = Math.hypot(v.x, v.y) || 1; return { x: v.x / l, y: v.y / l }; };
const rotV = (v, base) => { const r = Math.hypot(v.x, v.y); if (r < 1e-9)
    return { x: 0, y: 0 }; return P(Math.atan2(v.x, v.y) / D + base, r); };
// 起點＝第1次爆炸中北側（正左右時取右邊／東）那一發的方向；之後一律順時針
const baseFor = (p) => (p === 1 ? 315 : p === 2 ? 0 : p === 3 ? 45 : 90);
const boomAngle = (i) => (i <= 4 ? (i - 1) * 45 : (i - 6) * 45);
// 大家（本隊）的位置：每次爆炸引爆後跑進剛爆炸的位置，停在下一發爆炸外
const GROUP = [
    { at: 0, p: P(0, 0) },
    { at: det(1) + 0.15, p: P(355, 0.58) },
    { at: det(2) + 0.15, p: P(40, 0.56) },
    { at: det(3) + 0.15, p: P(86, 0.57) },
    { at: det(4) + 0.15, p: P(118, 0.6) }, // 第3條線手前停下等待
    { at: det(6) + 0.15, p: P(176, 0.6) },
    { at: det(7) + 0.15, p: P(217, 0.6) },
    { at: det(8) + 0.15, p: P(262, 0.62) },
    { at: det(10) + 0.3, p: P(0, 0) }, // 第10次（中央）爆炸後到中央集合
];
function plan(n) {
    const f = { at: 0, pts: [], follow: true };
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
function makeActor(n, base, human, ghost) {
    const off = rotV(P(n * 45 + 20, 0.03), base);
    const cmds = plan(n).map((c) => ({ ...c, pts: c.pts.map((q) => rotV(q, base)) }));
    return { n, x: off.x, y: off.y, face: 0, human, ghost, cmds, ci: 0, pj: 0, off, moving: false,
        vulnUntil: -1, kb: null, armUntil: -1, armCd: 0, sprintUntil: -1, sprintCd: 0, mistakes: [], dead: false };
}
function makeGame(pattern, me, lenient) {
    const base = baseFor(pattern);
    const actors = [];
    for (let n = 1; n <= 8; n++)
        actors.push(makeActor(n, base, n === me, false));
    const ghost = makeActor(me, base, false, true);
    const booms = [];
    for (let i = 1; i <= 10; i++) {
        const center = i === 5 || i === 10;
        const a = base + boomAngle(i);
        booms.push({ idx: i, det: det(i), centers: center ? [{ x: 0, y: 0 }] : [P(a, SIDE_D), P(a + 180, SIDE_D)], r: center ? CENTER_R : SIDE_R, done: false });
    }
    const lcs = [];
    for (let p = 0; p < 4; p++) {
        const odd = 2 * p + 1;
        lcs.push({ odd, even: odd + 1, spawn: hitT(odd) - 1.5, cleave: hitT(odd), dash: hitT(odd + 1), origin: null, dir: null, doneC: false, doneD: false, dashFrom: null, dashDir: null });
    }
    return { t: 0, actors, ghost, booms, lcs, pattern, base, log: [], over: false, result: "", lenient };
}
function groupPos(g, t) {
    let p = GROUP[0].p;
    for (const k of GROUP)
        if (t >= k.at)
            p = k.p;
    return rotV(p, g.base);
}
function botMove(a, g, dt) {
    while (a.ci + 1 < a.cmds.length && g.t >= a.cmds[a.ci + 1].at) {
        a.ci++;
        a.pj = 0;
    }
    const c = a.cmds[a.ci];
    let target = null;
    if (a.pj < c.pts.length)
        target = c.pts[a.pj];
    else if (c.follow) {
        const gp = groupPos(g, g.t);
        target = { x: gp.x + a.off.x, y: gp.y + a.off.y };
    }
    a.moving = false;
    if (!target)
        return;
    const dx = target.x - a.x, dy = target.y - a.y, d = Math.hypot(dx, dy);
    const sp = SPEED * (c.sprint ? SPRINT : 1) * dt;
    if (d <= sp) {
        a.x = target.x;
        a.y = target.y;
        if (a.pj < c.pts.length)
            a.pj++;
    }
    else {
        a.x += (dx / d) * sp;
        a.y += (dy / d) * sp;
        a.moving = true;
        a.face = Math.atan2(dx, dy);
    }
}
function ccPos(g, l) {
    if (l.origin)
        return l.origin;
    const o = g.actors[l.odd - 1];
    return { x: o.x - Math.sin(o.face) * 0.12, y: o.y - Math.cos(o.face) * 0.12 };
}
function autoFace(a, g) {
    const t = g.t;
    const lo = g.lcs.find((l) => l.odd === a.n && t > l.spawn - 1.2 && t < l.cleave + 0.2);
    if (lo && !a.moving)
        a.face = Math.atan2(a.x, a.y);
    const le = g.lcs.find((l) => l.even === a.n && t > l.spawn && t < l.dash + 0.2);
    if (le) {
        const c = ccPos(g, le);
        a.face = Math.atan2(c.x - a.x, c.y - a.y);
    }
}
function note(g, text, bad) { g.log.unshift({ t: g.t, text, bad }); if (g.log.length > 60)
    g.log.pop(); }
function fail(g, a, why) {
    if (a.ghost)
        return;
    const msg = a.n + "號：" + why;
    if (a.human && !g.lenient) {
        a.dead = true;
        g.over = true;
        g.result = "失敗 — " + msg;
        note(g, msg, true);
    }
    else {
        a.mistakes.push(why);
        note(g, msg + (a.human ? "（練習模式，繼續）" : ""), true);
    }
}
function applyHit(g, a, src, intended, kind) {
    if (a.vulnUntil > g.t) {
        fail(g, a, "帶著魔法受傷又被" + kind + "擊中（死亡）");
        return;
    }
    a.vulnUntil = g.t + 12;
    if (!intended)
        fail(g, a, "被別人的" + kind + "波及");
    const toC = norm({ x: src.x - a.x, y: src.y - a.y });
    const facing = Math.sin(a.face) * toC.x + Math.cos(a.face) * toC.y > Math.cos(60 * D);
    const immune = a.armUntil > g.t;
    if (!facing && !immune) {
        const away = norm({ x: a.x - src.x, y: a.y - src.y });
        a.kb = { dx: away.x, dy: away.y, left: KB_DIST };
        const end = { x: a.x + away.x * KB_DIST, y: a.y + away.y * KB_DIST };
        const kbWhy = a.n % 2 === 1 ? "未開防擊退 (Q)，被" + kind + "擊退（奇數號面向場外，必須開防擊退）" : "沒有面向追擊者、也未開防擊退 (Q)，被" + kind + "擊退（偶數號要面向追擊者）";
        note(g, a.n + "號" + kbWhy, true);
        if (Math.hypot(end.x, end.y) > 1.0)
            fail(g, a, "被擊退出白線外（場外）");
        else if (a.human)
            a.mistakes.push(kbWhy);
    }
    else {
        note(g, a.n + "號承受" + kind + (facing ? "（面向追擊者，不會被擊退）" : "（防擊退生效）"), false);
    }
}
function step(g, dt, input) {
    if (g.over)
        return;
    g.t += dt;
    const t = g.t;
    for (const a of [...g.actors, g.ghost]) {
        if (a.kb) {
            const m = Math.min(1.6 * dt, a.kb.left);
            a.x += a.kb.dx * m;
            a.y += a.kb.dy * m;
            a.kb.left -= m;
            if (a.kb.left <= 1e-6)
                a.kb = null;
        }
        else if (a.human && !input.demo) {
            const l = Math.hypot(input.mx, input.my);
            a.moving = l > 0;
            if (l > 0) {
                const sp = SPEED * (a.sprintUntil > t ? SPRINT : 1) * dt;
                a.x += (input.mx / l) * sp;
                a.y += (input.my / l) * sp;
                a.face = Math.atan2(input.mx, input.my);
            }
            if (input.turn !== 0)
                a.face += input.turn * dt;
            if (input.face !== null)
                a.face = input.face;
        }
        else {
            botMove(a, g, dt);
            autoFace(a, g);
            a.armUntil = t + 1;
        }
        const r = Math.hypot(a.x, a.y);
        if (r > 1.06) {
            a.x *= 1.06 / r;
            a.y *= 1.06 / r;
        }
    }
    for (const b of g.booms) {
        if (!b.done && t >= b.det) {
            b.done = true;
            for (const a of g.actors)
                if (b.centers.some((c) => dist(c, a) < b.r + PR * 0.5))
                    fail(g, a, "被第" + b.idx + "次爆炸擊中");
            if (!g.over)
                note(g, "第" + b.idx + "次爆炸" + (b.centers.length === 1 ? "（中央）" : ""), false);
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
                if (d < 0.06 || (d < CONE_LEN && ang < CONE_HALF + 4))
                    applyHit(g, a, o, a.n === l.odd, "追擊者扇形斬");
            }
        }
        if (l.doneC && !l.doneD && t >= l.dash) {
            l.doneD = true;
            const from = l.origin;
            const dd = norm({ x: even.x - from.x, y: even.y - from.y });
            l.dashFrom = from;
            l.dashDir = dd;
            for (const a of g.actors) {
                const v = { x: a.x - from.x, y: a.y - from.y };
                const proj = v.x * dd.x + v.y * dd.y;
                const perp = Math.abs(v.x * dd.y - v.y * dd.x);
                if (proj > -0.03 && perp < DASH_HALF + PR)
                    applyHit(g, a, from, a.n === l.even, "追擊者突進");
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
const CUES = {
    1: [...COMMON_START, { at: det(2), text: "1號：到「第1條線」的外側（前），背對中央面向外側" }, { at: hitT(1) - 1.6, text: "追擊者會出現在你背後 → 按 Q 防擊退（忘了會被打出場）" }, { at: hitT(1) + 0.1, text: "走外周會吃到扇形，從內周追上大家" }, { at: det(10), text: "第10次（中央）爆炸後到中央集合" }],
    2: [...COMMON_START, { at: det(2), text: "2號：在「第1條線」手前的內側（後），面向追擊者" }, { at: hitT(2) - 1.6, text: "面向追擊者就不會被擊退；保險起見按 Q 防擊退" }, { at: hitT(2) + 0.1, text: "按 E 疾跑，從內周追上大家" }, { at: det(10), text: "第10次（中央）爆炸後到中央集合" }],
    3: [...COMMON_START, { at: det(2), text: "跟著大家順時針追爆炸，數地板內側的線" }, { at: det(4), text: "3號：第4次爆炸後到「第3條線」的外側（前），面向外側" }, { at: hitT(3) - 1.6, text: "按 Q 防擊退" }, { at: hitT(3) + 0.1, text: "按 E 疾跑，從內周追上大家" }, { at: det(10), text: "第10次（中央）爆炸後到中央集合" }],
    4: [...COMMON_START, { at: det(2), text: "跟著大家順時針追爆炸，數地板內側的線" }, { at: det(4), text: "4號：第4次爆炸後在「第3條線」手前的內側（後），面向追擊者" }, { at: hitT(4) - 1.6, text: "按 Q 防擊退" }, { at: hitT(4) + 0.1, text: "按 E 疾跑，從內周追上大家" }, { at: det(10), text: "第10次（中央）爆炸後到中央集合" }],
    5: [...COMMON_START, { at: det(2), text: "跟著大家順時針追爆炸，數地板內側的線" }, WAIT3, { at: det(6), text: "5號：第6次爆炸後到「第4條線」的外側（前），面向外側" }, { at: hitT(5) - 1.6, text: "按 Q 防擊退" }, { at: hitT(5) + 0.1, text: "從內周追上大家" }, { at: det(10), text: "第10次（中央）爆炸後到中央集合" }],
    6: [...COMMON_START, { at: det(2), text: "跟著大家順時針追爆炸，數地板內側的線" }, WAIT3, { at: det(6), text: "6號：停在「第4條線」手前（逆時針側）、內側後方；5號吃完扇形前不要過線" }, { at: hitT(5) + 0.3, text: "5號吃完扇形後，順時針跨過第4條線躲第9次爆炸！" }, { at: det(9), text: "面向追擊者，按 Q 防擊退，等突進" }, { at: hitT(6) + 0.1, text: "按 E 疾跑，從內周追上大家" }, { at: det(10), text: "第10次（中央）爆炸後到中央集合" }],
    7: [...COMMON_START, { at: det(2), text: "跟著大家順時針追爆炸，數地板內側的線" }, WAIT3, { at: det(7), text: "7號：第7次爆炸後到「第5條線」的外側（前），面向外側" }, { at: hitT(7) - 1.6, text: "按 Q 防擊退" }, { at: hitT(7) + 0.1, text: "先別動！確認追擊者突進8號之後才往中央" }, { at: hitT(8) + 0.2, text: "往中央集合" }],
    8: [...COMMON_START, { at: det(2), text: "跟著大家順時針追爆炸，數地板內側的線" }, WAIT3, { at: det(7), text: "8號：在「第5條線」手前的內側（後），面向追擊者" }, { at: hitT(8) - 1.6, text: "按 Q 防擊退" }, { at: hitT(8) + 0.1, text: "確認突進後往中央集合" }],
};
function cueFor(n, t) {
    let c = CUES[n][0].text;
    for (const k of CUES[n])
        if (t >= k.at)
            c = k.text;
    return c;
}
export { D, D1, DT, det, hitT, END_T, TELE, FLASH, LINGER, SPEED, SPRINT, PR, CONE_HALF, CONE_LEN, DASH_HALF, KB_DIST, P, norm, dist, makeGame, groupPos, ccPos, step, note, applyHit, cueFor };
