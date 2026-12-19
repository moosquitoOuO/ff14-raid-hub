(() => {
  "use strict";

  const ROLES = ["MT", "ST", "H1", "H2", "D1", "D2", "D3", "D4"];
  const TN_ROLES = ["MT", "ST", "H1", "H2"];
  const DPS_ROLES = ["D1", "D2", "D3", "D4"];
  const POISONS = ["alpha", "beta", "delta", "gamma"];
  const POISON_META = {
    alpha: { name: "藍毒", greek: "α", color: "#0ea5e9", cls: "p-alpha", vacCls: "p-vac-alpha" },
    beta:  { name: "橙毒", greek: "β", color: "#f97316", cls: "p-beta",  vacCls: "p-vac-beta" },
    delta: { name: "綠毒", greek: "δ", color: "#22c55e", cls: "p-delta", vacCls: "p-vac-delta" },
    gamma: { name: "紫毒", greek: "γ", color: "#a855f7", cls: "p-gamma", vacCls: "p-vac-gamma" },
  };
  const ROLE_GROUP = {
    MT: "T", ST: "T", H1: "H", H2: "H",
    D1: "M", D2: "M", D3: "R", D4: "R",
  };
  const ROLE_COLOR = {
    T: "#3b82f6", H: "#22c55e", M: "#ef4444", R: "#f97316",
  };

  // Normalized coordinates (arena radius = 1.0; +X = East/B, -Y = North/A)
  const MARKERS = [
    { id: "A", x: 0,     y: -0.88, color: "#f43f5e", desc: "北" },
    { id: "B", x: 0.88,  y: 0,     color: "#facc15", desc: "東" },
    { id: "C", x: 0,     y: 0.88,  color: "#38bdf8", desc: "南" },
    { id: "D", x: -0.88, y: 0,     color: "#c084fc", desc: "西" },
    { id: "4", x: 0.74,  y: -0.14, color: "#c084fc", desc: "東偏北" },
    { id: "3", x: 0.74,  y: 0.14,  color: "#60a5fa", desc: "東偏南" },
    { id: "2", x: 0.40,  y: 0,     color: "#fde047", desc: "內東" },
  ];

  // Opening 8-way positions on inner ring (verified f_0078.jpg)
  const EIGHT_WAY = {
    MT: { x: 0,     y: -0.24 },
    D1: { x: 0.17,  y: -0.17 },
    H2: { x: 0.24,  y: 0 },
    D4: { x: 0.17,  y: 0.17 },
    ST: { x: 0,     y: 0.24 },
    D2: { x: -0.17, y: 0.17 },
    H1: { x: -0.24, y: 0 },
    D3: { x: -0.17, y: -0.17 },
  };

  const STAGES = [
    {
      id: 0,
      title: "開場八方站位",
      duration: 14,
      bjCast: "非最終審判（準備）",
      ccCast: "龍捲風",
      prompt: "殘暴正義號與巡航驅逐者落地至場中。請移動至你的開場八方站位（場中小圓圈上分散），準備迎接「非最終審判」與「系統連接」。",
      hint: "sep改開場八方（順時針，小圓圈）：MT(北)、D1(東北)、H2(東)、D4(東南)、ST(南)、D2(西南)、H1(西)、D3(西北)。",
    },
    {
      id: 1,
      title: "飛輪躲避、制導與光子炮",
      duration: 15,
      bjCast: "待機",
      ccCast: "制導 / 光子炮",
      prompt: "場外出現一組飛輪並鎖定直線衝擊，同時巡航驅逐者讀條「制導」與「光子炮」。請先至安全區場邊躲避飛輪並引導制導（點擊場邊或直接原路退回場中八方），確保結算時已躲開飛輪與場邊即死制導區！",
      hint: "先確認飛輪路徑：兩飛輪之間 90° 扇形為安全區（若飛輪在正後方則沿場邊移動 45° 圓弧）；制導鎖定後原路返回場中八方小圓圈，避免踩中飛輪或留在場邊即死區。",
    },
    {
      id: 2,
      title: "第一次傳毒 + 回旋碎踢",
      duration: 15,
      bjCast: "待機",
      ccCast: "回旋碎踢",
      prompt: "光子炮剛結束，巡航驅逐者已在 C 點面向場外讀條「回旋碎踢」（正面大扇形擊退）。請完成第一次傳毒並避開正面擊退。",
      hint: "一傳固定：D1 逆時針找 MT(北)、D3 逆時針找 H1(西)、D4 逆時針找 H2(東)；ST 於回旋碎踢讀條時穿到飛機身後找 D2 傳毒，傳完退回飛機側面。",
    },
    {
      id: 3,
      title: "第一次水雷分攤",
      duration: 15,
      bjCast: "待機（AD 之間）",
      ccCast: "待機（C 點）",
      prompt: "系統連接的「壓縮水（3-4人）」與「壓縮雷（精準2人）」即將判定！請依自己與隊友的 Buff 前往對應分攤位置。",
      hint: "水奶去 D 點(正西)，D1/D3/D4 中無雷點名者去 D 點分攤水；雷 D 與無 Buff 奶去場中靠右 2 人分攤雷；D2 除非帶雷否則不參與分攤。",
    },
    {
      id: 4,
      title: "導彈齊發（黃圈・地雷・生命計算法・冰圈）",
      duration: 18,
      bjCast: "導彈齊發",
      ccCast: "待機",
      prompt: "正義號讀條「導彈齊發」：D3/D4 腳下出現黃圈 AoE 並留下即死區與 2 顆地雷；隨機 2 名 DPS 出現三人「生命計算法」圈；隨機 1 名坦克被點名「冰導彈」。請在判定前完成各自站位！",
      hint: "D1/H1/H2/D2 在中軸線由北到南原地不動；D3/D4 躲開東南黃圈後補位生命計算法（D3 優先上組 H1、D4 優先下組 H2，同組重疊時換邊）；被點冰圈的 T 將冰圈放在 D 點水龍卷旁（不踩水龍卷、遠離場中、擴大能凍住水龍卷）。",
    },
    {
      id: 5,
      title: "第二次傳毒 + ST 踩地雷",
      duration: 16,
      bjCast: "待機",
      ccCast: "待機",
      prompt: "生命計算法與冰圈已判定（D 點水龍卷已凍成冰塊），東南有 2 顆未爆地雷與 2 塊橙色即死區。請完成第二次傳毒（ST 須開減傷踩掉兩顆地雷）。",
      hint: "ST 開減傷與疾跑踩掉兩顆地雷後找 D2 傳毒；MT 回 A 點附近，D1 找 MT 傳毒；D3/D4 找剛才同一個生命計算法圈內的奶媽（H1 或 H2）傳毒。",
    },
    {
      id: 6,
      title: "第二次水雷分攤 + 終審開庭",
      duration: 15,
      bjCast: "終審開庭",
      ccCast: "待機",
      prompt: "第二次水雷分攤即將判定，同時正義號讀條「終審開庭」！請依自身水/雷與易傷狀態就位。",
      hint: "雙奶此時必為一雷分攤一水弱，留在場中原地不動分攤雷；D1/D3/D4 三人前往 B 點（東側 3/4 點之間）分攤水；D2 待在飛機附近躲避分攤。",
    },
    {
      id: 7,
      title: "大火炎放射 + 等離子護盾",
      duration: 16,
      bjCast: "大火炎放射",
      ccCast: "等離子護盾",
      prompt: "終審開庭已賦予全員四色疫苗。正義號讀條「大火炎放射」（對最近玩家扇形噴火並消除範圍內水龍卷/冰塊），同時飛機正面展開「等離子護盾」！",
      hint: "MT 進入正義號目標圈東側將火引導至 B 點水龍卷（勿燒到冰塊與隊友）；D1 站在 A 點下方、正義號目標圈外不可搶火；D2/D4（及 ST/D3）轉火打破等離子護盾。",
    },
    {
      id: 8,
      title: "第三次傳毒（依疫苗配對）",
      duration: 16,
      bjCast: "待機",
      ccCast: "龍捲風（準備）",
      prompt: "等離子護盾已破除，準備進行第三次傳毒，讓不帶毒的 4 人取得與自己疫苗同色的毒。請依目前選擇的三傳打法移動或原地等待！",
      hint: "「疫苗找毒」：帶毒 4 人原地不動，無毒 4 人找與自己疫苗同色的毒。「D 找 TN」：4TN 原地不動，4DPS 找對應顏色的 TN。",
    },
    {
      id: 9,
      title: "第三次水雷分攤",
      duration: 15,
      bjCast: "待機",
      ccCast: "待機",
      prompt: "最後一次水雷分攤即將判定！同時巡航驅逐者須被拉至冰塊正下方。請依自身水弱/雷弱/水雷點名就位。",
      hint: "ST 貼邊把飛機拉到 D 點冰塊正下方；雷奶與水弱 DPS（D1/D3/D4 中水弱者）在冰塊靠右 2 人分攤雷；雷弱奶與另外兩名 D1/D3/D4 在場地右邊（B 點附近）3 人分攤水。",
    },
    {
      id: 10,
      title: "終審排隊 + 螺旋槳強風 + 終審閉庭",
      duration: 20,
      bjCast: "終審閉庭",
      ccCast: "螺旋槳強風",
      prompt: "巡航驅逐者在 D 點冰塊正下方讀條「螺旋槳強風」（須躲冰塊後遮擋視線），同時正義號讀條「終審閉庭」（全員須持有疫苗＋同色毒）！",
      hint: "帶毒 4 人在 D 點冰塊正上方由下而上按「藍(α)→橙(β)→綠(δ)→紫(γ)」排成一列，無毒 4 人找對應顏色貼緊接毒；全員皆須被冰塊擋住來自飛機的視線！",
    },
    {
      id: 11,
      title: "收尾：雙重火箭飛拳 + 超級跳",
      duration: 15,
      bjCast: "雙重火箭飛拳 / 超級跳",
      prompt: "終審通過！毒與疫苗已解除。正義號即將對雙 T 釋放分攤死刑「雙重火箭飛拳」（雙 T 須開啟減傷並集合分攤），隨後對最遠玩家發動「超級跳」（落地擊退＋眩暈周圍玩家）。",
      ccCast: "待機",
      hint: "雙 T 到 D 點偏下集合分攤死刑；D3 前往場地對面（東南 B/3 附近）當最遠者單獨引導超級跳；其餘 5 人在正義號身後西北場邊集合。",
    },
    {
      id: 12,
      title: "收尾：末世宣言 + 同步擊殺進入 P3",
      duration: 12,
      bjCast: "末世宣言",
      ccCast: "龍捲風 ×2",
      prompt: "正義號已超級跳落地於東南，正回頭朝向大團方向讀條「末世宣言」大扇形掃射！請完成最後躲避並同步擊殺雙 Boss。",
      hint: "超級跳落地後 D3 往旁邊/外側走一步躲開回頭扇形掃射；其餘 7 名玩家貼緊西北場邊集合即可安全通關 P2！",
    },
  ];

  // Deterministic PRNG (Mulberry32)
  function createRng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rng) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function dist(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return Math.hypot(dx, dy);
  }

  function clampToArena(x, y, maxR = 0.94) {
    const r = Math.hypot(x, y);
    if (r > maxR && r > 0) {
      return { x: (x / r) * maxR, y: (y / r) * maxR };
    }
    return { x, y };
  }

  // Distance from point P to line segment AB
  function distToSegment(p, a, b) {
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const wx = p.x - a.x;
    const wy = p.y - a.y;
    const c1 = vx * wx + vy * wy;
    if (c1 <= 0) return Math.hypot(p.x - a.x, p.y - a.y);
    const c2 = vx * vx + vy * vy;
    if (c2 <= c1) return Math.hypot(p.x - b.x, p.y - b.y);
    const t = c1 / c2;
    const px = a.x + t * vx;
    const py = a.y + t * vy;
    return Math.hypot(p.x - px, p.y - py);
  }

  // Segment-circle intersection (for Propeller Wind LOS behind Ice Block)
  function segmentIntersectsCircle(a, b, center, radius) {
    return distToSegment(center, a, b) <= radius;
  }

  function compassLabel(x, y) {
    const r = Math.hypot(x, y);
    if (r < 0.14) return "場中";
    const deg = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    // 0=E(B), 90=S(C), 180=W(D), 270=N(A)
    if (r < 0.55) {
      if (deg >= 247.5 && deg < 292.5) return "內圈正北 (偏 A)";
      if (deg >= 292.5 && deg < 337.5) return "內圈東北 (偏 AB)";
      if (deg >= 337.5 || deg < 22.5)  return "內圈正東 (偏 B)";
      if (deg >= 22.5 && deg < 67.5)   return "內圈東南 (偏 BC)";
      if (deg >= 67.5 && deg < 112.5)  return "內圈正南 (偏 C)";
      if (deg >= 112.5 && deg < 157.5) return "內圈西南 (偏 CD)";
      if (deg >= 157.5 && deg < 202.5) return "內圈正西 (偏 D)";
      return "內圈西北 (偏 AD)";
    }
    if (deg >= 247.5 && deg < 292.5) return "A 點 (正北)";
    if (deg >= 292.5 && deg < 337.5) return "AB 之間 (東北)";
    if (deg >= 337.5 || deg < 22.5)  return "B / 3-4 點 (正東)";
    if (deg >= 22.5 && deg < 67.5)   return "BC 之間 (東南)";
    if (deg >= 67.5 && deg < 112.5)  return "C 點 (正南)";
    if (deg >= 112.5 && deg < 157.5) return "CD 之間 (西南)";
    if (deg >= 157.5 && deg < 202.5) return "D 點 (正西)";
    return "AD 之間 (西北)";
  }

  // Global App State
  const state = {
    mode: "challenge", // "challenge" | "practice"
    playerRole: "D3",
    pass3Mode: "vaccine_to_poison", // "vaccine_to_poison" | "dps_to_tn"
    showHints: false,
    seed: Date.now() & 0xfffffff,
    rng: Math.random,
    stageIdx: 0,
    stageElapsed: 0,
    timer: 14,
    paused: false,
    running: true,
    ended: false,
    keys: {},

    // Scenario parameters
    initialPoisonGroup: "DPS",
    chakramAngleDeg: 0, // two chakrams at angle and angle+90
    enumTargets: ["D1", "D2"],
    enumUpperDps: "D3",
    enumLowerDps: "D4",
    iceTank: "ST",

    // Dynamic arena objects
    bosses: {
      bj: { x: 0, y: -0.05, facing: Math.PI / 2, name: "殘暴正義號", radius: 0.16 },
      cc: { x: 0, y: 0.08,  facing: Math.PI / 2, name: "巡航驅逐者", radius: 0.14 },
    },
    waterTornadoes: [], // { id, x, y }
    iceBlock: null,     // { x, y, r }
    orangeZones: [],    // { x, y, r }
    mines: [],          // { id, x, y, cleared }
    guidedSpots: [],    // { x, y, r }
    shieldHp: 100,
    shieldBroken: false,
    stMitigated: false,
    tankMitigated: false,
    playerVisitedEdgeForChakram: false,
    stageStartPos: { x: 0, y: 0 },
    passedThisStage: new Set(),
    swappedPairs: new Set(),
    pass3Stationary: [],
    pass3Partners: {},
    stPassD2Done: false,
    resolveLockUntil: 0,
    stageSnapshot: null,

    // Players map
    players: {},
    logs: [],
  };

  // DOM refs
  const el = {
    modeSelect: document.getElementById("modeSelect"),
    roleSelect: document.getElementById("roleSelect"),
    pass3Select: document.getElementById("pass3Select"),
    stageJumpWrap: document.getElementById("stageJumpWrap"),
    stageJumpSelect: document.getElementById("stageJumpSelect"),
    hintToggleWrap: document.getElementById("hintToggleWrap"),
    hintToggle: document.getElementById("hintToggle"),
    startBtn: document.getElementById("startBtn"),
    partyList: document.getElementById("partyList"),
    selfStatus: document.getElementById("selfStatus"),
    stageBadge: document.getElementById("stageBadge"),
    stageTitle: document.getElementById("stageTitle"),
    timerValue: document.getElementById("timerValue"),
    bjCastFill: document.getElementById("bjCastFill"),
    bjCastText: document.getElementById("bjCastText"),
    ccCastFill: document.getElementById("ccCastFill"),
    ccCastText: document.getElementById("ccCastText"),
    stagePrompt: document.getElementById("stagePrompt"),
    practiceHintBox: document.getElementById("practiceHintBox"),
    arenaSvg: document.getElementById("arenaSvg"),
    layerFloor: document.getElementById("layerFloor"),
    layerMarkers: document.getElementById("layerMarkers"),
    layerHazards: document.getElementById("layerHazards"),
    layerBosses: document.getElementById("layerBosses"),
    layerPlayers: document.getElementById("layerPlayers"),
    layerOverlay: document.getElementById("layerOverlay"),
    coordReadout: document.getElementById("coordReadout"),
    resolveBtn: document.getElementById("resolveBtn"),
    actionShieldBtn: document.getElementById("actionShieldBtn"),
    actionMitBtn: document.getElementById("actionMitBtn"),
    actionTankMitBtn: document.getElementById("actionTankMitBtn"),
    pauseBtn: document.getElementById("pauseBtn"),
    eventLog: document.getElementById("eventLog"),
    resultModal: document.getElementById("resultModal"),
    modalTitle: document.getElementById("modalTitle"),
    modalSummary: document.getElementById("modalSummary"),
    modalReasons: document.getElementById("modalReasons"),
    modalRetryStageBtn: document.getElementById("modalRetryStageBtn"),
    modalRestartBtn: document.getElementById("modalRestartBtn"),
    modalCloseBtn: document.getElementById("modalCloseBtn"),
  };

  function addLog(text, kind = "info") {
    const time = new Date().toLocaleTimeString("zh-Hant", { hour12: false });
    state.logs.unshift({ text, kind, time });
    if (state.logs.length > 60) state.logs.pop();
    renderLog();
  }

  function renderLog() {
    el.eventLog.innerHTML = state.logs
      .map(l => `<div class="log-entry log-${l.kind}">[${l.time}] ${l.text}</div>`)
      .join("");
  }

  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    return node;
  }

  function drawStaticFloor() {
    el.layerFloor.innerHTML = "";
    // Main arena circle
    el.layerFloor.appendChild(svgEl("circle", { cx: 0, cy: 0, r: 100, fill: "url(#arenaBg)", stroke: "#9c8759", "stroke-width": 2.2 }));
    // Outer decorative rings
    el.layerFloor.appendChild(svgEl("circle", { cx: 0, cy: 0, r: 78, fill: "none", stroke: "#5c4f37", "stroke-width": 1.1, "stroke-dasharray": "3 3" }));
    el.layerFloor.appendChild(svgEl("circle", { cx: 0, cy: 0, r: 54, fill: "none", stroke: "#695b3f", "stroke-width": 1.2 }));
    // Inner 8-way small circle
    el.layerFloor.appendChild(svgEl("circle", { cx: 0, cy: 0, r: 24, fill: "none", stroke: "#8f7c52", "stroke-width": 1.4 }));
    el.layerFloor.appendChild(svgEl("circle", { cx: 0, cy: 0, r: 12, fill: "#231e16", stroke: "#6e5f41", "stroke-width": 1 }));
    // 8 radial lines
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      el.layerFloor.appendChild(svgEl("line", {
        x1: Math.cos(a) * 12, y1: Math.sin(a) * 12,
        x2: Math.cos(a) * 100, y2: Math.sin(a) * 100,
        stroke: i % 2 === 0 ? "#5a4e36" : "#443a28",
        "stroke-width": i % 2 === 0 ? 1.1 : 0.7,
      }));
    }

    // Compass labels outside arena
    const dirs = [
      { t: "北 (N)", x: 0, y: -108 },
      { t: "東 (E)", x: 109, y: 3 },
      { t: "南 (S)", x: 0, y: 113 },
      { t: "西 (W)", x: -109, y: 3 },
    ];
    for (const d of dirs) {
      const txt = svgEl("text", {
        x: d.x, y: d.y, "text-anchor": "middle", fill: "#94a3b8", "font-size": 6.5, "font-weight": "700",
      });
      txt.textContent = d.t;
      el.layerFloor.appendChild(txt);
    }

    // Markers A/B/C/D/4/3/2
    el.layerMarkers.innerHTML = "";
    for (const m of MARKERS) {
      const g = svgEl("g", { transform: `translate(${m.x * 100}, ${m.y * 100})` });
      g.appendChild(svgEl("circle", { r: 7.5, fill: "rgba(15,18,24,0.65)", stroke: m.color, "stroke-width": 1.3 }));
      const t = svgEl("text", {
        x: 0, y: 3, "text-anchor": "middle", fill: m.color, "font-size": 9.5, "font-weight": "900",
      });
      t.textContent = m.id;
      g.appendChild(t);
      el.layerMarkers.appendChild(g);
    }
  }

  function computeEnumAssignment(enumTargets) {
    const has = r => enumTargets.includes(r);
    // Default: D3 -> upper (H1+D1), D4 -> lower (H2+D2)
    // Exception 1: D1 & D3 both have enum -> D3 goes lower, D4 goes upper
    // Exception 2: D2 & D4 both have enum -> D4 goes upper, D3 goes lower
    if ((has("D1") && has("D3")) || (has("D2") && has("D4"))) {
      return { upper: "D4", lower: "D3" };
    }
    return { upper: "D3", lower: "D4" };
  }

  function initScenario(seedOverride) {
    state.seed = seedOverride != null ? seedOverride : (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
    state.rng = createRng(state.seed);
    state.initialPoisonGroup = state.rng() < 0.5 ? "DPS" : "TN";
    const initColors = shuffle(POISONS, state.rng);
    const waterHealer = state.rng() < 0.5 ? "H1" : "H2";
    const lightningDps = DPS_ROLES[Math.floor(state.rng() * 4)];
    const chakramPatterns = [0, 45, 90, 135];
    state.chakramAngleDeg = chakramPatterns[Math.floor(state.rng() * 4)];
    state.enumTargets = shuffle(DPS_ROLES, state.rng).slice(0, 2);
    const ea = computeEnumAssignment(state.enumTargets);
    state.enumUpperDps = ea.upper;
    state.enumLowerDps = ea.lower;
    state.iceTank = state.rng() < 0.5 ? "MT" : "ST";
    const dpsVaccines = shuffle(POISONS, state.rng);
    const tnVaccines = shuffle(POISONS, state.rng);

    state.players = {};
    for (const r of ROLES) {
      const pos = EIGHT_WAY[r];
      state.players[r] = {
        role: r,
        x: pos.x,
        y: pos.y,
        tx: pos.x,
        ty: pos.y,
        alive: true,
        poison: null,      // "alpha" | "beta" | "delta" | "gamma" | null
        poisonTimer: 0,
        vaccine: null,     // set at Stage 7 end
        water: false,
        lightning: false,
        waterVuln: false,
        lightVuln: false,
        hasEnum: false,
        hasIce: false,
        _futureVaccine: DPS_ROLES.includes(r)
          ? dpsVaccines[DPS_ROLES.indexOf(r)]
          : tnVaccines[TN_ROLES.indexOf(r)],
      };
    }

    const pGroup = state.initialPoisonGroup === "DPS" ? DPS_ROLES : TN_ROLES;
    pGroup.forEach((r, idx) => {
      state.players[r].poison = initColors[idx];
      state.players[r].poisonTimer = 36;
    });
    state.players[waterHealer].water = true;
    state.players[lightningDps].lightning = true;

    state.waterTornadoes = [];
    state.iceBlock = null;
    state.orangeZones = [];
    state.mines = [];
    state.guidedSpots = [];
    state.shieldHp = 100;
    state.shieldBroken = false;
    state.stMitigated = false;
    state.tankMitigated = false;
    state.passedThisStage = new Set();
    state.swappedPairs = new Set();
    state.pass3Stationary = [];
    state.pass3Partners = {};
    state.stPassD2Done = false;
    state.resolveLockUntil = 0;
    state.stageSnapshot = null;
    state.logs = [];
    state.ended = false;
    state.running = true;
    state.paused = false;

    addLog(`新對局開始（職能：${state.playerRole}，初始毒：${state.initialPoisonGroup === "DPS" ? "4DPS" : "4TN"}，水：${waterHealer}，雷：${lightningDps}，Seed：${state.seed}）`, "info");
  }

  function captureStageSnapshot() {
    state.stageSnapshot = {
      stageIdx: state.stageIdx,
      bosses: JSON.parse(JSON.stringify(state.bosses)),
      waterTornadoes: JSON.parse(JSON.stringify(state.waterTornadoes)),
      iceBlock: state.iceBlock ? { ...state.iceBlock } : null,
      orangeZones: JSON.parse(JSON.stringify(state.orangeZones)),
      mines: JSON.parse(JSON.stringify(state.mines)),
      guidedSpots: JSON.parse(JSON.stringify(state.guidedSpots)),
      shieldHp: state.shieldHp,
      shieldBroken: state.shieldBroken,
      stMitigated: state.stMitigated,
      tankMitigated: state.tankMitigated,
      stageStartPos: { ...state.stageStartPos },
      pass3Stationary: [...state.pass3Stationary],
      pass3Partners: { ...state.pass3Partners },
      players: JSON.parse(JSON.stringify(state.players)),
    };
  }

  function restoreStageSnapshot() {
    if (!state.stageSnapshot) {
      buildStateForStage(state.stageIdx);
      return;
    }
    const snap = state.stageSnapshot;
    state.stageIdx = snap.stageIdx;
    state.bosses = JSON.parse(JSON.stringify(snap.bosses));
    state.waterTornadoes = JSON.parse(JSON.stringify(snap.waterTornadoes));
    state.iceBlock = snap.iceBlock ? { ...snap.iceBlock } : null;
    state.orangeZones = JSON.parse(JSON.stringify(snap.orangeZones));
    state.mines = JSON.parse(JSON.stringify(snap.mines));
    state.guidedSpots = JSON.parse(JSON.stringify(snap.guidedSpots));
    state.shieldHp = snap.shieldHp;
    state.shieldBroken = snap.shieldBroken;
    state.stMitigated = snap.stMitigated;
    state.tankMitigated = snap.tankMitigated;
    state.stageStartPos = { ...snap.stageStartPos };
    state.pass3Stationary = [...snap.pass3Stationary];
    state.pass3Partners = { ...snap.pass3Partners };
    state.players = JSON.parse(JSON.stringify(snap.players));

    const def = STAGES[state.stageIdx];
    state.timer = def.duration;
    state.stageElapsed = 0;
    state.passedThisStage = new Set();
    state.swappedPairs = new Set();
    state.stPassD2Done = false;
    state.running = true;
    state.ended = false;
    state.paused = false;
    state.resolveLockUntil = performance.now() + 350;

    updateStageUI();
    renderAll();
  }

  // Fast-forward scenario state cleanly to any target stage (for Practice Jump)
  function buildStateForStage(targetStageIdx) {
    initScenario(state.seed);
    for (let s = 0; s < targetStageIdx; s++) {
      setupStage(s);
      const targets = getCanonicalTargets(s);
      for (const r of ROLES) {
        state.players[r].x = targets[r].x;
        state.players[r].y = targets[r].y;
        state.players[r].tx = targets[r].x;
        state.players[r].ty = targets[r].y;
      }
      applyStageCompletion(s, true);
    }
    setupStage(targetStageIdx);
  }

  function getWaterHolder() { return ROLES.find(r => state.players[r].water); }
  function getLightningHolder() { return ROLES.find(r => state.players[r].lightning); }
  function getWaterVulnHolder() { return ROLES.find(r => state.players[r].waterVuln); }
  function getLightVulnHolder() { return ROLES.find(r => state.players[r].lightVuln); }

  function getPoisonedRoles() { return ROLES.filter(r => state.players[r].poison); }
  function getUnpoisonedRoles() { return ROLES.filter(r => !state.players[r].poison); }

  // Safe non-overlapping angles (in deg) for all 8 roles in Stage 2 (Chakrams)
  function getChakramSafeAngleRad(role) {
    const isDiagonal = (state.chakramAngleDeg % 90) === 45;
    // 2 roles per 90-deg safe quadrant at bisector +/- 14 deg -> min distance 0.184 at r=0.38, >=0.196 from chakram lines
    const degMap = isDiagonal
      ? { MT: -104, D1: -76, H2: -14, D4: 14, ST: 76, D2: 104, H1: 166, D3: -166 }
      : { MT: -59,  D1: -31, H2: 31,  D4: 59, ST: 121, D2: 149, H1: -149, D3: -121 };
    return (degMap[role] * Math.PI) / 180;
  }

  function getChakramEdgePos(role) {
    const ang = getChakramSafeAngleRad(role);
    return { x: Math.cos(ang) * 0.84, y: Math.sin(ang) * 0.84 };
  }

  function getChakramSafeReturnPos(role) {
    const ang = getChakramSafeAngleRad(role);
    return { x: Math.cos(ang) * 0.38, y: Math.sin(ang) * 0.38 };
  }

  function isPointInChakram(p, angleRad) {
    const a = { x: Math.cos(angleRad) * 1.05, y: Math.sin(angleRad) * 1.05 };
    const b = { x: -Math.cos(angleRad) * 1.05, y: -Math.sin(angleRad) * 1.05 };
    return distToSegment(p, a, b) < 0.14;
  }

  // Canonical sep改 target positions for all 8 roles in a given stage (used for AI teammates & verification)
  function getCanonicalTargets(stageIdx) {
    const t = {};
    const waterH = getWaterHolder();
    const lightH = getLightningHolder();
    const waterV = getWaterVulnHolder();
    const lightV = getLightVulnHolder();

    switch (stageIdx) {
      case 0: // Opening 8-way
        for (const r of ROLES) t[r] = { ...EIGHT_WAY[r] };
        break;

      case 1: // Chakrams + Guided + Photon -> safe inner quadrant positions (no overlap, no chakram line)
        for (const r of ROLES) t[r] = getChakramSafeReturnPos(r);
        break;

      case 2: // Pass 1 + Spin Crusher (CC at C facing South)
        t.MT = { x: 0,     y: -0.24 };
        t.D1 = { x: 0.04,  y: -0.24 }; // CCW to MT
        t.H1 = { x: -0.24, y: 0 };
        t.D3 = { x: -0.24, y: -0.04 }; // CCW to H1
        t.H2 = { x: 0.24,  y: 0 };
        t.D4 = { x: 0.24,  y: 0.04 };  // CCW to H2
        t.D2 = { x: 0,     y: 0.44 };  // behind CC
        t.ST = { x: -0.22, y: 0.62 };  // after passing D2, step to CC side (SW)
        break;

      case 3: { // 1st Water/Lightning Stack (well-spaced >=0.17 to avoid poison collision)
        t.MT = { x: -0.22, y: -0.76 };
        t.ST = { x: -0.22, y: 0.62 };
        const otherH = waterH === "H1" ? "H2" : "H1";
        t[waterH] = { x: -0.74, y: 0 };
        t[otherH] = { x: 0.18, y: 0 };
        t[lightH] = { x: 0.35, y: 0 };
        const waterDps = ["D1", "D3", "D4"].filter(r => r !== lightH);
        const offsets = [{ x: -0.72, y: -0.17 }, { x: -0.72, y: 0.17 }, { x: -0.56, y: 0 }];
        waterDps.forEach((r, i) => { t[r] = offsets[i]; });
        if (lightH !== "D2") t.D2 = { x: 0, y: 0.44 };
        break;
      }

      case 4: { // Missiles: Yellow AoE, Mines, Enumeration, Ice
        t.D1 = { x: 0, y: -0.34 };
        t.H1 = { x: 0, y: -0.14 };
        t.H2 = { x: 0, y: 0.14 };
        t.D2 = { x: 0, y: 0.34 };
        t[state.enumUpperDps] = { x: 0.14, y: -0.24 };
        t[state.enumLowerDps] = { x: 0.14, y: 0.24 };
        if (state.iceTank === "MT") {
          t.MT = { x: -0.56, y: -0.34 }; // next to D tornado (-0.74, 0)
          t.ST = { x: -0.38, y: 0.46 };
        } else {
          t.MT = { x: -0.22, y: -0.76 };
          t.ST = { x: -0.56, y: 0.34 }; // next to D tornado (-0.74, 0)
        }
        break;
      }

      case 5: { // Pass 2 + ST Mines
        t.MT = { x: 0,     y: -0.76 };
        t.D1 = { x: 0.04,  y: -0.72 }; // D1 -> MT at A
        t.H1 = { x: 0,     y: -0.14 };
        t.H2 = { x: 0,     y: 0.14 };
        t[state.enumUpperDps] = { x: 0.05, y: -0.14 }; // pass with H1
        t[state.enumLowerDps] = { x: 0.05, y: 0.14 };  // pass with H2
        t.D2 = { x: 0,     y: 0.34 };
        t.ST = { x: -0.05, y: 0.36 }; // after mines, pass with D2
        break;
      }

      case 6: { // 2nd Water/Lightning Stack + Verdict
        t.MT = { x: 0.42,  y: -0.72 }; // BJ at NE (AB)
        t.ST = { x: -0.24, y: 0.54 };
        t.H1 = { x: 0,     y: -0.14 }; // healers stay center for lightning (dist 0.28 <= 0.32)
        t.H2 = { x: 0,     y: 0.14 };
        // Water stack at B: spread >=0.18 apart, all <=0.26 from waterH
        t[waterH] = { x: 0.64, y: 0 };
        const otherWaterDps = ["D1", "D3", "D4"].filter(r => r !== waterH);
        t[otherWaterDps[0]] = { x: 0.74, y: -0.16 };
        t[otherWaterDps[1]] = { x: 0.74, y: 0.16 };
        t.D2 = { x: -0.14, y: 0.48 };  // clearly outside H2 lightning radius (0.368 > 0.32)
        break;
      }

      case 7: { // Flamethrower + Plasma Shield
        t.MT = { x: 0.46,  y: -0.36 }; // inside BJ (0.38,-0.42) eastern edge -> baits fire East to B (0.76,0)
        t.D1 = { x: 0,     y: -0.62 }; // south of A, outside BJ hitbox
        t.D3 = { x: -0.28, y: -0.36 };
        t.D4 = { x: -0.34, y: -0.10 };
        t.D2 = { x: -0.32, y: 0.24 };
        t.ST = { x: -0.22, y: 0.44 };
        t.H1 = { x: 0,     y: -0.12 };
        t.H2 = { x: 0,     y: 0.12 };
        break;
      }

      case 8: { // Pass 3 (vaccine_to_poison or dps_to_tn)
        const base = {
          MT: { x: 0.18,  y: -0.34 }, // above H1 after flamethrower
          D1: { x: 0,     y: -0.64 },
          D3: { x: -0.32, y: -0.38 },
          D4: { x: -0.38, y: -0.08 },
          D2: { x: -0.32, y: 0.26 },
          ST: { x: -0.22, y: 0.50 },
          H1: { x: 0,     y: -0.12 },
          H2: { x: 0,     y: 0.12 },
        };
        const stationary = state.pass3Stationary.length > 0
          ? state.pass3Stationary
          : (state.pass3Mode === "vaccine_to_poison" ? getPoisonedRoles() : TN_ROLES);
        const movers = ROLES.filter(r => !stationary.includes(r));

        for (const r of stationary) t[r] = { ...base[r] };
        for (const m of movers) {
          const partner = state.pass3Partners[m];
          if (partner) {
            t[m] = { x: base[partner].x + 0.05, y: base[partner].y };
          } else {
            t[m] = { ...base[m] };
          }
        }
        break;
      }

      case 9: { // 3rd Water/Lightning Stack (well-spaced >=0.16 to prevent poison collision)
        t.ST = { x: -0.72, y: 0.34 }; // CC pulled below ice (-0.72, 0.24)
        t.MT = { x: -0.18, y: -0.68 };
        t.D2 = { x: -0.16, y: 0.46 };
        // Lightning: lightH (Healer) + waterV (DPS among D134) at right of Ice Block
        t[lightH] = { x: -0.46, y: -0.08 };
        t[waterV] = { x: -0.46, y: 0.08 };
        // Water: waterH (DPS) + lightV (Healer) + other DPS at East, spaced >=0.16
        t[waterH] = { x: 0.68, y: 0.14 };
        t[lightV] = { x: 0.66, y: 0.30 };
        const thirdWater = ["D1", "D3", "D4"].find(r => r !== waterV && r !== waterH);
        if (thirdWater) t[thirdWater] = { x: 0.66, y: -0.02 };
        break;
      }

      case 10: { // Final Verdict Queue + Propeller Wind + Final Judgment Close
        // Queue North of Ice Block (-0.74, 0): alpha (-0.22), beta (-0.38), delta (-0.54), gamma (-0.70)
        // Offset +/-0.038 so same-color poisoned/unpoisoned sit clearly side-by-side without overlapping
        const yMap = { alpha: -0.22, beta: -0.38, delta: -0.54, gamma: -0.70 };
        for (const r of ROLES) {
          const p = state.players[r];
          const color = p.poison || p.vaccine;
          const isPoisoned = Boolean(p.poison);
          t[r] = {
            x: isPoisoned ? -0.778 : -0.702,
            y: yMap[color],
          };
        }
        break;
      }

      case 11: { // Double Rocket Punch + Super Jump Bait
        t.MT = { x: -0.62, y: 0.20 };
        t.ST = { x: -0.62, y: 0.26 };
        t.D3 = { x: 0.72,  y: 0.22 }; // opposite side SE/B-3 -> farthest from BJ (-0.42, -0.34)
        const party = ["H1", "H2", "D1", "D2", "D4"];
        party.forEach((r, i) => {
          t[r] = { x: -0.68 + (i % 3) * 0.06, y: -0.56 + Math.floor(i / 3) * 0.06 };
        });
        break;
      }

      case 12: { // Apocalyptic Ray + Kill
        // BJ jumped to (0.68, 0.20) and aims Apocalyptic Ray back toward NW party -> D3 steps aside (North/East), party hugs NW edge
        t.D3 = { x: 0.78, y: -0.18 }; // stepped out of NW-facing cone
        const others = ["MT", "ST", "H1", "H2", "D1", "D2", "D4"];
        others.forEach((r, i) => {
          t[r] = { x: -0.78 + (i % 3) * 0.05, y: -0.46 + Math.floor(i / 3) * 0.06 };
        });
        break;
      }
    }
    return t;
  }

  function setupStage(stageIdx) {
    state.stageIdx = stageIdx;
    const def = STAGES[stageIdx];
    state.timer = def.duration;
    state.stageElapsed = 0;
    state.passedThisStage = new Set();
    state.swappedPairs = new Set();
    state.stPassD2Done = false;
    state.playerVisitedEdgeForChakram = false;
    state.resolveLockUntil = performance.now() + 350;

    // Reset temporary per-stage flags
    for (const r of ROLES) {
      state.players[r].hasEnum = false;
      state.players[r].hasIce = false;
    }

    // Configure bosses & hazards per stage
    if (stageIdx === 0) {
      state.bosses.bj = { x: 0, y: -0.05, facing: Math.PI / 2, name: "殘暴正義號", radius: 0.16 };
      state.bosses.cc = { x: 0, y: 0.08,  facing: Math.PI / 2, name: "巡航驅逐者", radius: 0.14 };
      // Slightly scatter player at opening so they actually move to 8-way
      const p = state.players[state.playerRole];
      p.x = 0; p.y = 0.05; p.tx = 0; p.ty = 0.05;
    } else if (stageIdx === 1) {
      state.bosses.bj = { x: 0, y: -0.05, facing: Math.PI / 2, name: "殘暴正義號", radius: 0.16 };
      state.bosses.cc = { x: 0, y: 0.08,  facing: Math.PI / 2, name: "巡航驅逐者", radius: 0.14 };
      state.guidedSpots = ROLES.map(r => {
        const ep = getChakramEdgePos(r);
        return { x: ep.x, y: ep.y, r: 0.18, role: r };
      });
      // Start players at edge (post-Chakram dodge) or near edge so they dodge & return to center
      for (const r of ROLES) {
        const ep = getChakramEdgePos(r);
        if (r === state.playerRole) {
          // Place player on their 8-way outer ring so they must check chakram & return
          const b = EIGHT_WAY[r];
          const ang = Math.atan2(b.y, b.x);
          state.players[r].x = Math.cos(ang) * 0.80;
          state.players[r].y = Math.sin(ang) * 0.80;
          state.players[r].tx = state.players[r].x;
          state.players[r].ty = state.players[r].y;
        } else {
          state.players[r].x = ep.x;
          state.players[r].y = ep.y;
        }
      }
    } else if (stageIdx === 2) {
      state.bosses.bj = { x: 0, y: -0.45, facing: Math.PI / 2, name: "殘暴正義號", radius: 0.16 };
      state.bosses.cc = { x: 0, y: 0.62,  facing: Math.PI / 2, name: "巡航驅逐者", radius: 0.14 }; // facing South (out)
      // Start players at 8-way (ST at C south of CC, D2 at 7:30)
      for (const r of ROLES) {
        const b = EIGHT_WAY[r];
        if (r === "ST") { state.players[r].x = 0; state.players[r].y = 0.84; }
        else { state.players[r].x = b.x; state.players[r].y = b.y; }
        state.players[r].tx = state.players[r].x;
        state.players[r].ty = state.players[r].y;
      }
    } else if (stageIdx === 3) {
      state.bosses.bj = { x: -0.34, y: -0.44, facing: -Math.PI / 2, name: "殘暴正義號", radius: 0.16 };
      state.bosses.cc = { x: 0,     y: 0.62,  facing: Math.PI / 2,  name: "巡航驅逐者", radius: 0.14 };
    } else if (stageIdx === 4) {
      state.bosses.bj = { x: -0.34, y: -0.44, facing: -Math.PI / 2, name: "殘暴正義號", radius: 0.16 };
      state.bosses.cc = { x: -0.14, y: 0.56,  facing: Math.PI * 0.75, name: "巡航驅逐者", radius: 0.14 };
      // Ensure ST inherits SW position from Stage 4 rather than inner-ring (0, 0.24)
      if (dist(state.players.ST, EIGHT_WAY.ST) < 0.08) {
        state.players.ST.x = -0.42; state.players.ST.y = 0.42;
        state.players.ST.tx = -0.42; state.players.ST.ty = 0.42;
      }
      // Pre-place D3/D4 at SE edge if player is D3/D4 so they dodge yellow AoE & fill enum
      if (state.playerRole === "D3") {
        state.players.D3.x = 0.62; state.players.D3.y = 0.56;
        state.players.D3.tx = 0.62; state.players.D3.ty = 0.56;
      } else if (state.playerRole === "D4") {
        state.players.D4.x = 0.18; state.players.D4.y = 0.82;
        state.players.D4.tx = 0.18; state.players.D4.ty = 0.82;
      }
      state.orangeZones = [
        { x: 0.62, y: 0.56, r: 0.22 },
        { x: 0.16, y: 0.84, r: 0.22 },
      ];
      state.mines = [
        { id: 1, x: 0.36, y: 0.68, cleared: false },
        { id: 2, x: 0.48, y: 0.60, cleared: false },
      ];
      for (const r of state.enumTargets) state.players[r].hasEnum = true;
      state.players[state.iceTank].hasIce = true;
    } else if (stageIdx === 5) {
      state.bosses.bj = { x: -0.22, y: -0.52, facing: -Math.PI / 2, name: "殘暴正義號", radius: 0.16 };
      state.bosses.cc = { x: -0.14, y: 0.56,  facing: Math.PI * 0.75, name: "巡航驅逐者", radius: 0.14 };
      state.stMitigated = false;
    } else if (stageIdx === 6) {
      state.orangeZones = [];
      state.mines = [];
      state.bosses.bj = { x: 0.38,  y: -0.44, facing: -Math.PI / 4, name: "殘暴正義號", radius: 0.16 };
      state.bosses.cc = { x: -0.14, y: 0.56,  facing: Math.PI * 0.75, name: "巡航驅逐者", radius: 0.14 };
    } else if (stageIdx === 7) {
      state.bosses.bj = { x: 0.38,  y: -0.42, facing: 0, name: "殘暴正義號", radius: 0.16 };
      state.bosses.cc = { x: -0.12, y: 0.56,  facing: -Math.PI * 0.75, name: "巡航驅逐者", radius: 0.14 }; // facing NW (AD)
      state.shieldHp = 100;
      state.shieldBroken = false;
    } else if (stageIdx === 8) {
      state.bosses.bj = { x: 0.38,  y: -0.42, facing: 0, name: "殘暴正義號", radius: 0.16 };
      state.bosses.cc = { x: -0.12, y: 0.56,  facing: -Math.PI * 0.75, name: "巡航驅逐者", radius: 0.14 };
      // Set everyone cleanly to post-flamethrower positions before Pass 3
      const pre = {
        MT: { x: 0.18,  y: -0.34 },
        D1: { x: 0,     y: -0.64 },
        D3: { x: -0.32, y: -0.38 },
        D4: { x: -0.38, y: -0.08 },
        D2: { x: -0.32, y: 0.26 },
        ST: { x: -0.22, y: 0.50 },
        H1: { x: 0,     y: -0.12 },
        H2: { x: 0,     y: 0.12 },
      };
      for (const r of ROLES) {
        state.players[r].x = pre[r].x;
        state.players[r].y = pre[r].y;
        state.players[r].tx = pre[r].x;
        state.players[r].ty = pre[r].y;
      }
      // Freeze Pass 3 stationary roles & exact color-matched partner map before any real-time swap
      const poisoned = getPoisonedRoles();
      const stationary = state.pass3Mode === "vaccine_to_poison" ? poisoned : TN_ROLES;
      const movers = ROLES.filter(r => !stationary.includes(r));
      state.pass3Stationary = [...stationary];
      state.pass3Partners = {};
      for (const m of movers) {
        const mp = state.players[m];
        const partner = mp.poison
          ? stationary.find(x => state.players[x].vaccine === mp.poison)
          : stationary.find(x => state.players[x].poison === mp.vaccine);
        if (partner) {
          state.pass3Partners[m] = partner;
          state.pass3Partners[partner] = m;
        }
      }
    } else if (stageIdx === 9) {
      state.bosses.bj = { x: -0.18, y: -0.46, facing: -Math.PI / 2, name: "殘暴正義號", radius: 0.16 };
      state.bosses.cc = { x: -0.72, y: 0.24,  facing: Math.PI / 2,  name: "巡航驅逐者", radius: 0.14 }; // below Ice Block
    } else if (stageIdx === 10) {
      state.bosses.bj = { x: -0.18, y: -0.46, facing: -Math.PI / 2, name: "殘暴正義號", radius: 0.16 };
      state.bosses.cc = { x: -0.72, y: 0.24,  facing: -Math.PI / 2, name: "巡航驅逐者", radius: 0.14 }; // below Ice Block
    } else if (stageIdx === 11) {
      state.waterTornadoes = [];
      state.iceBlock = null;
      state.tankMitigated = false;
      state.bosses.bj = { x: -0.42, y: -0.34, facing: Math.PI * 0.65, name: "殘暴正義號", radius: 0.16 };
      state.bosses.cc = { x: -0.44, y: 0.34,  facing: Math.PI / 2,    name: "巡航驅逐者", radius: 0.14 };
    } else if (stageIdx === 12) {
      state.bosses.bj = { x: 0.66,  y: 0.20,  facing: Math.PI * 1.15, name: "殘暴正義號", radius: 0.16 }; // jumped to SE, aiming NW
      state.bosses.cc = { x: -0.44, y: 0.34,  facing: Math.PI / 2,    name: "巡航驅逐者", radius: 0.14 };
      if (state.playerRole === "D3") {
        // Place D3 right where BJ landed so D3 must step aside!
        state.players.D3.x = 0.62; state.players.D3.y = 0.18;
        state.players.D3.tx = 0.62; state.players.D3.ty = 0.18;
      }
    }

    // Set AI teammates' targets to canonical positions
    const targets = getCanonicalTargets(stageIdx);
    for (const r of ROLES) {
      if (r !== state.playerRole) {
        state.players[r].tx = targets[r].x;
        state.players[r].ty = targets[r].y;
      }
    }
    // Stage 3 D2 perspective: AI ST uses two-segment path (first behind CC to touch D2, then SW)
    if (stageIdx === 2 && state.playerRole === "D2") {
      state.players.ST.tx = 0;
      state.players.ST.ty = 0.44;
    }
    state.stageStartPos = {
      x: state.players[state.playerRole].x,
      y: state.players[state.playerRole].y,
    };

    captureStageSnapshot();
    updateStageUI();
  }

  function performPoisonSwap(roleA, roleB, stageIdx) {
    if (!roleA || !roleB) return false;
    const key = [roleA, roleB].sort().join("-");
    if (state.swappedPairs.has(key)) return false;
    state.swappedPairs.add(key);

    const pa = state.players[roleA], pb = state.players[roleB];
    if (stageIdx === 8) {
      // Pass 3: unpoisoned member acquires poison matching their vaccine; poisoned member's old poison expires
      if (pa.poison && !pb.poison) {
        pb.poison = pb.vaccine || pa.poison; pb.poisonTimer = 36;
        pa.poison = null; pa.poisonTimer = 0;
      } else if (pb.poison && !pa.poison) {
        pa.poison = pa.vaccine || pb.poison; pa.poisonTimer = 36;
        pb.poison = null; pb.poisonTimer = 0;
      }
      return true;
    }
    if (pa.poison && !pb.poison) {
      pb.poison = pa.poison; pb.poisonTimer = 36;
      pa.poison = null; pa.poisonTimer = 0;
      return true;
    } else if (pb.poison && !pa.poison) {
      pa.poison = pb.poison; pa.poisonTimer = 36;
      pb.poison = null; pb.poisonTimer = 0;
      return true;
    }
    return false;
  }

  function applyStageCompletion(stageIdx, silent = false) {
    const waterH = getWaterHolder();
    const lightH = getLightningHolder();
    const waterV = getWaterVulnHolder();
    const lightV = getLightVulnHolder();

    if (stageIdx === 2) {
      // Pass 1 complete: swap poison group via fixed pairs (D1<->MT, D3<->H1, D4<->H2, D2<->ST)
      const pairs = [["D1", "MT"], ["D3", "H1"], ["D4", "H2"], ["D2", "ST"]];
      for (const [a, b] of pairs) performPoisonSwap(a, b, 2);
    } else if (stageIdx === 3) {
      // 1st Water/Lightning resolve -> Water Tornado #1 at D (-0.74, 0)
      const otherH = waterH === "H1" ? "H2" : "H1";
      const waterDps = ["D1", "D3", "D4"].filter(r => r !== lightH);
      const nextWater = waterDps[Math.floor(state.rng() * waterDps.length)];
      state.players[waterH].water = false;
      state.players[waterH].waterVuln = true;
      state.players[nextWater].water = true;

      state.players[lightH].lightning = false;
      state.players[lightH].lightVuln = true;
      state.players[otherH].lightning = true;

      state.waterTornadoes = [{ id: "wt1", x: -0.74, y: 0 }];
    } else if (stageIdx === 4) {
      // Ice freezes Water Tornado #1 at D into Ice Block
      state.waterTornadoes = state.waterTornadoes.filter(w => w.id !== "wt1");
      state.iceBlock = { x: -0.74, y: 0, r: 0.14 };
    } else if (stageIdx === 5) {
      // Pass 2 complete: MT<->D1, H1<->enumUpperDps, H2<->enumLowerDps, ST<->D2
      const pairs = [
        ["MT", "D1"],
        ["H1", state.enumUpperDps],
        ["H2", state.enumLowerDps],
        ["ST", "D2"],
      ];
      for (const [a, b] of pairs) performPoisonSwap(a, b, 5);
      state.mines.forEach(m => { m.cleared = true; });
    } else if (stageIdx === 6) {
      // 2nd Water/Lightning resolve + Final Judgment: Verdict (Vaccines)
      // Healers swap lightning
      const otherH = lightH === "H1" ? "H2" : "H1";
      state.players[lightH].lightning = false;
      state.players[lightH].lightVuln = true;
      state.players[otherH].waterVuln = false; // expired
      state.players[otherH].lightning = true;

      // D134 water
      const otherDps = ["D1", "D3", "D4"].filter(r => r !== waterH);
      const nextWater = otherDps[Math.floor(state.rng() * otherDps.length)];
      if (lightV) state.players[lightV].lightVuln = false; // expired
      state.players[waterH].water = false;
      state.players[waterH].waterVuln = true;
      state.players[nextWater].water = true;

      state.waterTornadoes.push({ id: "wt2", x: 0.76, y: 0 });
      // Assign Vaccines
      for (const r of ROLES) {
        state.players[r].vaccine = state.players[r]._futureVaccine;
      }
    } else if (stageIdx === 7) {
      // Flamethrower destroys B Water Tornado, Shield broken
      state.waterTornadoes = state.waterTornadoes.filter(w => w.id !== "wt2");
      state.shieldBroken = true;
      state.shieldHp = 0;
    } else if (stageIdx === 8) {
      // Pass 3 complete: complete any remaining unswapped pairs
      const seen = new Set();
      for (const r of ROLES) {
        const partner = state.pass3Partners[r];
        if (partner) {
          const key = [r, partner].sort().join("-");
          if (!seen.has(key)) {
            seen.add(key);
            performPoisonSwap(r, partner, 8);
          }
        }
      }
    } else if (stageIdx === 9) {
      // 3rd Water/Lightning resolve -> Water Tornado #3 at East
      for (const r of ROLES) {
        state.players[r].water = false;
        state.players[r].lightning = false;
        state.players[r].waterVuln = false;
        state.players[r].lightVuln = false;
      }
      state.waterTornadoes.push({ id: "wt3", x: 0.66, y: 0.14 });
    } else if (stageIdx === 10) {
      // Final Judgment Close -> all poisons & vaccines cleared!
      for (const r of ROLES) {
        state.players[r].poison = null;
        state.players[r].poisonTimer = 0;
        state.players[r].vaccine = null;
      }
    }

    if (!silent) {
      addLog(`階段 ${stageIdx + 1}「${STAGES[stageIdx].title}」判定通過！`, "ok");
    }
  }

  // Strict validation of current stage for player (and whole raid state)
  function validateCurrentStage() {
    const s = state.stageIdx;
    const p = state.players[state.playerRole];
    const r = state.playerRole;
    const errors = [];

    // Universal hazard checks
    for (const wt of state.waterTornadoes) {
      if (dist(p, wt) < 0.14) {
        errors.push("踩入水龍卷範圍，受到大量傷害並被擊退致死！");
      }
    }
    for (const oz of state.orangeZones) {
      if (dist(p, oz) < oz.r - 0.02) {
        errors.push("踩入黃圈落下的橙色即死區域！");
      }
    }
    // Universal poison color collision check
    if (p.poison) {
      for (const other of ROLES) {
        if (other === r) continue;
        const op = state.players[other];
        if (op.poison && op.poison !== p.poison && dist(p, op) < 0.09) {
          errors.push(`與 ${other}（${POISON_META[op.poison].name}）異色毒相撞，雙方立刻死亡！`);
        }
      }
    }

    // Stage-specific rules
    if (s === 0) {
      const target = EIGHT_WAY[r];
      if (dist(p, target) > 0.18) {
        errors.push(`未站在正確的開場八方位置（目前位於 ${compassLabel(p.x, p.y)}，應就位於場中小圓圈八方點）。`);
      }
    } else if (s === 1) {
      // Chakram lines
      const a1 = (state.chakramAngleDeg * Math.PI) / 180;
      const a2 = a1 + Math.PI / 2;
      if (isPointInChakram(p, a1) || isPointInChakram(p, a2)) {
        errors.push("位於飛輪直線衝擊路徑上，遭飛輪擊退致死！");
      }
      // Guided AoE at arena edge
      if (Math.hypot(p.x, p.y) > 0.56) {
        errors.push("制導判定時仍停留在外圈場邊，遭制導即死傷害命中（須返回內圈安全區）！");
      }
      // Prevent colliding with teammates
      for (const other of ROLES) {
        if (other === r) continue;
        if (dist(p, state.players[other]) < 0.08) {
          errors.push(`與隊友 ${other} 重疊過近，可能造成制導／傳毒撞車！`);
          break;
        }
      }
      // Stay in general directional sector of own 8-way (within +/-65 deg allows dodging 45 deg CW or CCW)
      if (Math.hypot(p.x, p.y) >= 0.14) {
        const base = EIGHT_WAY[r];
        const baseAng = Math.atan2(base.y, base.x);
        const pAng = Math.atan2(p.y, p.x);
        let dAng = Math.abs(pAng - baseAng);
        if (dAng > Math.PI) dAng = 2 * Math.PI - dAng;
        if (dAng > (65 * Math.PI) / 180) {
          errors.push("偏離自身八方方位過遠（應在自身方位鄰近的飛輪安全扇區內躲避）。");
        }
      }
    } else if (s === 2) {
      // Spin Crusher front cone (CC at (0, 0.62) facing South (+Y))
      const cc = state.bosses.cc;
      const angToP = Math.atan2(p.y - cc.y, p.x - cc.x);
      let dAng = Math.abs(angToP - cc.facing);
      if (dAng > Math.PI) dAng = 2 * Math.PI - dAng;
      if (dist(p, cc) < 0.45 && dAng < Math.PI / 3) {
        errors.push("位於巡航驅逐者「回旋碎踢」正面扇形範圍內，遭擊退致死！");
      }
      // Fixed Pass 1 pairs
      const pairMap = { D1: "MT", MT: "D1", D3: "H1", H1: "D3", D4: "H2", H2: "D4", D2: "ST", ST: "D2" };
      const partner = pairMap[r];
      if (!state.passedThisStage.has(r) && dist(p, state.players[partner]) > 0.16) {
        errors.push(`第一次傳毒失敗：未與搭檔 ${partner} 完成接觸傳毒！`);
      }
    } else if (s === 3) {
      // 1st Water/Lightning Stack
      const waterH = getWaterHolder();
      const lightH = getLightningHolder();
      const waterCenter = state.players[waterH];
      const lightCenter = state.players[lightH];
      const inWater = ROLES.filter(x => dist(state.players[x], waterCenter) <= 0.26);
      const inLight = ROLES.filter(x => dist(state.players[x], lightCenter) <= 0.32);

      // Water must be placed near D (West)
      if (dist(waterCenter, { x: -0.74, y: 0 }) > 0.28) {
        errors.push(`第一次水分攤未放置於 D 點（正西）附近（水龍卷位置錯誤將導致後續冰圈無法凍結）！`);
      }
      if (inWater.length < 3 || inWater.length > 4) {
        errors.push(`水分攤人數錯誤：範圍內共 ${inWater.length} 人（需要 3～4 人）。`);
      }
      if (inLight.length !== 2) {
        errors.push(`雷分攤人數錯誤：範圍內共 ${inLight.length} 人（必須精準 2 人，多吃或單吃皆致死）。`);
      }
      if (inWater.includes(r) && inLight.includes(r)) {
        errors.push("同時吃到水與雷分攤傷害，直接死亡！");
      }
      if (r === "D2" && lightH !== "D2" && (inWater.includes("D2") || inLight.includes("D2"))) {
        errors.push("D2 未被點名雷分攤時不應參與第一次水雷分攤！");
      }
    } else if (s === 4) {
      // Missiles: Enumeration (exact 3 per ring, no overlap) & Ice placement
      const e1 = state.enumTargets[0];
      const e2 = state.enumTargets[1];
      const c1 = state.players[e1];
      const c2 = state.players[e2];
      const r1 = ROLES.filter(x => dist(state.players[x], c1) <= 0.24);
      const r2 = ROLES.filter(x => dist(state.players[x], c2) <= 0.24);
      if (r1.length !== 3) {
        errors.push(`生命計算法（${e1} 圈）人數錯誤：範圍內為 ${r1.length} 人（必須正好 3 人）。`);
      }
      if (r2.length !== 3) {
        errors.push(`生命計算法（${e2} 圈）人數錯誤：範圍內為 ${r2.length} 人（必須正好 3 人）。`);
      }
      const overlap = r1.filter(x => r2.includes(x));
      if (overlap.length > 0) {
        errors.push(`兩個生命計算法圈重疊共用玩家（${overlap.join("、")}），判定失敗！`);
      }
      // Ice placement check if player is iceTank
      if (r === state.iceTank) {
        const wt = state.waterTornadoes[0] || { x: -0.74, y: 0 };
        const dWt = dist(p, wt);
        if (dWt < 0.16) {
          errors.push("冰圈放置離 D 點水龍卷太近，被水龍卷擊退致死！");
        } else if (dWt > 0.50) {
          errors.push("冰圈離 D 點水龍卷太遠，擴大後無法凍住水龍卷（後續螺旋槳強風必定團滅）！");
        } else if (Math.hypot(p.x, p.y) < 0.42) {
          errors.push("冰圈放得離場中太近，會干擾隊友站位！");
        }
      }
    } else if (s === 5) {
      // Pass 2 + ST Mines
      if (r === "ST") {
        const uncleared = state.mines.filter(m => !m.cleared);
        if (uncleared.length > 0) {
          errors.push(`仍有 ${uncleared.length} 顆地雷未被 ST 踩除，地雷引爆團滅！`);
        }
        if (!state.stMitigated) {
          errors.push("ST 踩地雷前未開啟減傷與疾跑，遭兩顆地雷傷害秒殺！");
        }
      }
      const pairMap = {
        MT: "D1", D1: "MT",
        H1: state.enumUpperDps, [state.enumUpperDps]: "H1",
        H2: state.enumLowerDps, [state.enumLowerDps]: "H2",
        ST: "D2", D2: "ST",
      };
      const partner = pairMap[r];
      if (!state.passedThisStage.has(r) && dist(p, state.players[partner]) > 0.16) {
        errors.push(`第二次傳毒失敗：未與搭檔 ${partner} 完成接觸傳毒！`);
      }
    } else if (s === 6) {
      // 2nd Water/Lightning Stack
      const waterH = getWaterHolder();
      const lightH = getLightningHolder();
      const waterCenter = state.players[waterH];
      const lightCenter = state.players[lightH];
      const inWater = ROLES.filter(x => dist(state.players[x], waterCenter) <= 0.26);
      const inLight = ROLES.filter(x => dist(state.players[x], lightCenter) <= 0.32);

      if (dist(waterCenter, { x: 0.74, y: 0 }) > 0.28) {
        errors.push("第二次水分攤未放置於 B 點（東側 3/4 點之間）附近！");
      }
      if (inWater.length < 3 || inWater.length > 4) {
        errors.push(`第二次水分攤人數錯誤：範圍內共 ${inWater.length} 人（應由 D1/D3/D4 共 3 人分攤）。`);
      }
      if (inLight.length !== 2) {
        errors.push(`第二次雷分攤人數錯誤：範圍內共 ${inLight.length} 人（應由雙奶 2 人於場中分攤）。`);
      }
      if (inWater.some(x => state.players[x].waterVuln)) {
        errors.push("帶水弱易傷的玩家參與了水分攤，直接死亡！");
      }
      if (inLight.some(x => state.players[x].lightVuln)) {
        errors.push("帶雷弱易傷的玩家參與了雷分攤，直接死亡！");
      }
    } else if (s === 7) {
      // Flamethrower + Plasma Shield
      const bj = state.bosses.bj;
      // Find closest player to BJ
      let closest = null, bestD = 999;
      for (const x of ROLES) {
        const d = dist(state.players[x], bj);
        if (d < bestD) { bestD = d; closest = x; }
      }
      if (r === "D1" && closest === "D1") {
        errors.push("D1 進入殘暴正義號目標圈內搶走了 MT 的大火炎放射引導，導致噴火方向錯誤！");
      }
      if (r === "MT") {
        if (closest !== "MT") {
          errors.push("MT 未成為距離殘暴正義號最近的玩家，未能成功引導大火炎放射！");
        } else {
          // Check cone from BJ through MT hits B Water Tornado (0.76, 0)
          const fireDir = Math.atan2(p.y - bj.y, p.x - bj.x);
          const wt = state.waterTornadoes.find(w => w.id === "wt2") || { x: 0.76, y: 0 };
          const dirToWt = Math.atan2(wt.y - bj.y, wt.x - bj.x);
          let diff = Math.abs(fireDir - dirToWt);
          if (diff > Math.PI) diff = 2 * Math.PI - diff;
          if (diff > Math.PI / 3.5) {
            errors.push("大火炎放射扇形未對準 B 點水龍卷，水龍卷未被消除！");
          }
        }
      }
      // Shield check for D2/D4 (primary shield hitters)
      if ((r === "D2" || r === "D4") && !state.shieldBroken) {
        errors.push("未於 3 GCD 內轉火打破巡航驅逐者的「等離子護盾」，飛機狂暴團滅！");
      }
    } else if (s === 8) {
      // Pass 3 (use frozen stationary & partner mapping so immediate poison swap never breaks validation)
      const stationary = state.pass3Stationary;
      const isStationary = stationary.includes(r);

      if (isStationary) {
        if (dist(p, state.stageStartPos) > 0.16) {
          errors.push(`目前為「${state.pass3Mode === "vaccine_to_poison" ? "疫苗找毒" : "D 找 TN"}」打法，你屬於被找方，應該原地不動等待隊友來接毒，不可亂動！`);
        }
      } else {
        const partner = state.pass3Partners[r];
        if (!state.passedThisStage.has(r) && (!partner || dist(p, state.players[partner]) > 0.16)) {
          const col = p.poison || p.vaccine;
          errors.push(`第三次傳毒失敗：未與對應顏色的 ${partner}（${col ? POISON_META[col].name : ""}）完成接觸傳毒！`);
        }
      }
    } else if (s === 9) {
      // 3rd Water/Lightning Stack
      if (r === "ST") {
        if (dist(p, { x: -0.72, y: 0.30 }) > 0.24) {
          errors.push("ST 未將巡航驅逐者拉至 D 點冰塊正下方（後續螺旋槳強風將無法以冰塊擋視線）！");
        }
      }
      const waterH = getWaterHolder();
      const lightH = getLightningHolder();
      const waterCenter = state.players[waterH];
      const lightCenter = state.players[lightH];
      const inWater = ROLES.filter(x => dist(state.players[x], waterCenter) <= 0.26);
      const inLight = ROLES.filter(x => dist(state.players[x], lightCenter) <= 0.32);

      if (inLight.length !== 2) {
        errors.push(`第三次雷分攤人數錯誤：範圍內共 ${inLight.length} 人（應由雷奶＋水弱 DPS 共 2 人於冰塊靠右分攤）。`);
      }
      if (inWater.length < 3 || inWater.length > 4) {
        errors.push(`第三次水分攤人數錯誤：範圍內共 ${inWater.length} 人（應由雷弱奶＋另外兩名 D1/D3/D4 共 3 人於場地右邊分攤）。`);
      }
      if (inWater.some(x => state.players[x].waterVuln)) {
        errors.push("帶水弱易傷的玩家參與了第三次水分攤，直接死亡！");
      }
      if (inLight.some(x => state.players[x].lightVuln)) {
        errors.push("帶雷弱易傷的玩家參與了第三次雷分攤，直接死亡！");
      }
      if (waterCenter.x < 0.25) {
        errors.push("第三次水分攤應放置於場地右邊（B 點附近）遠離人群！");
      }
    } else if (s === 10) {
      // Verdict Queue + Propeller Wind LOS + Final Judgment Close
      const cc = state.bosses.cc;
      const ice = state.iceBlock || { x: -0.74, y: 0, r: 0.14 };
      // 1. LOS check: segment from CC to player must pass through Ice Block (and player must be North of Ice Block)
      const blocked = p.y < ice.y - 0.08 && segmentIntersectsCircle(cc, p, ice, ice.r + 0.05);
      if (!blocked) {
        errors.push("未被 D 點冰塊遮擋來自巡航驅逐者的視線，遭「螺旋槳強風」命中陷入混亂秒殺隊友！");
      }
      // 2. Color slot & tight pairing check
      const myColor = p.poison || p.vaccine;
      const yMap = { alpha: -0.22, beta: -0.38, delta: -0.54, gamma: -0.70 };
      if (Math.abs(p.y - yMap[myColor]) > 0.11) {
        errors.push(`終審排隊順序錯誤：你持有 ${POISON_META[myColor].name}（${POISON_META[myColor].greek}），應依「由下而上 藍α→橙β→綠δ→紫γ」站在正確格位！`);
      }
      const partner = ROLES.find(x => x !== r && (state.players[x].poison === myColor || state.players[x].vaccine === myColor) && Boolean(state.players[x].poison) !== Boolean(p.poison));
      if (partner && dist(p, state.players[partner]) > 0.13) {
        errors.push(`終審閉庭失敗：未與同色搭檔 ${partner} 貼緊，導致掉毒／未同時滿足疫苗＋同色毒，全隊團滅！`);
      }
    } else if (s === 11) {
      // Double Rocket Punch + Super Jump Bait
      const bj = state.bosses.bj;
      let farthest = null, maxD = -1;
      for (const x of ROLES) {
        const d = dist(state.players[x], bj);
        if (d > maxD) { maxD = d; farthest = x; }
      }
      if (r === "D3") {
        if (farthest !== "D3" || p.x < 0.35) {
          errors.push("D3 未前往場地對面（東南 B/3 附近）成為最遠玩家，未能單獨引導「超級跳」！");
        }
      } else if (r === "MT" || r === "ST") {
        const otherT = r === "MT" ? "ST" : "MT";
        if (!state.tankMitigated) {
          errors.push(`${r} 未開啟減傷分攤「雙重火箭飛拳」死刑，直接被秒殺！`);
        }
        if (dist(p, state.players[otherT]) > 0.22) {
          errors.push("雙 T 未在 D 點偏下集合分攤「雙重火箭飛拳」死刑！");
        }
      } else {
        if (farthest === r) {
          errors.push("你距離正義號比 D3 更遠，搶走了 D3 的「超級跳」引導！");
        }
      }
    } else if (s === 12) {
      // Apocalyptic Ray (BJ at (0.66, 0.20) aiming toward NW (-0.75, -0.45))
      const bj = state.bosses.bj;
      const rayDir = Math.atan2(-0.45 - bj.y, -0.75 - bj.x);
      const pDir = Math.atan2(p.y - bj.y, p.x - bj.x);
      let diff = Math.abs(pDir - rayDir);
      if (diff > Math.PI) diff = 2 * Math.PI - diff;
      if (r === "D3") {
        if (dist(p, bj) < 0.24 || diff < Math.PI / 5) {
          errors.push("超級跳落地後 D3 未往旁邊／外側走開，遭「末世宣言」扇形掃射命中！");
        }
      } else {
        if (Math.hypot(p.x, p.y) < 0.65 || p.x > -0.25) {
          errors.push("未貼緊西北場邊安全集合，遭「末世宣言」掃射命中！");
        }
      }
    }

    return errors;
  }

  function snapAiAndCompleteAutoPasses() {
    const s = state.stageIdx;
    const r = state.playerRole;
    const me = state.players[r];
    const targets = getCanonicalTargets(s);

    for (const role of ROLES) {
      if (role !== r) {
        state.players[role].x = targets[role].x;
        state.players[role].y = targets[role].y;
        state.players[role].tx = targets[role].x;
        state.players[role].ty = targets[role].y;
      }
    }

    // Complete AI-initiated passes when player is in valid position
    if (s === 2) {
      if (r === "D2" && !state.passedThisStage.has("D2")) {
        // If D2 is standing behind CC, AI ST completes two-segment pass-through to D2 before retreating SW
        if (dist(me, { x: 0, y: 0.44 }) <= 0.24) {
          state.passedThisStage.add("D2");
          state.stPassD2Done = true;
          performPoisonSwap("ST", "D2", 2);
          addLog("ST 穿過飛機身後與 D2 完成接觸傳毒並退回側面！", "ok");
        }
      } else if (!state.passedThisStage.has(r)) {
        const pairMap = { D1: "MT", MT: "D1", D3: "H1", H1: "D3", D4: "H2", H2: "D4", D2: "ST", ST: "D2" };
        const partner = pairMap[r];
        if (partner && dist(me, state.players[partner]) <= 0.16) {
          state.passedThisStage.add(r);
          performPoisonSwap(r, partner, 2);
        }
      }
    } else if (s === 5 && !state.passedThisStage.has(r)) {
      const pairMap = {
        MT: "D1", D1: "MT",
        H1: state.enumUpperDps, [state.enumUpperDps]: "H1",
        H2: state.enumLowerDps, [state.enumLowerDps]: "H2",
        ST: "D2", D2: "ST",
      };
      const partner = pairMap[r];
      if (partner && dist(me, state.players[partner]) <= 0.16) {
        state.passedThisStage.add(r);
        performPoisonSwap(r, partner, 5);
      }
    } else if (s === 8) {
      const partner = state.pass3Partners[r];
      if (state.pass3Stationary.includes(r)) {
        if (partner && dist(me, state.stageStartPos) <= 0.16) {
          state.players[partner].x = me.x + 0.05;
          state.players[partner].y = me.y;
          state.players[partner].tx = me.x + 0.05;
          state.players[partner].ty = me.y;
          state.passedThisStage.add(r);
          performPoisonSwap(r, partner, 8);
        }
      } else if (!state.passedThisStage.has(r) && partner && dist(me, state.players[partner]) <= 0.16) {
        state.passedThisStage.add(r);
        performPoisonSwap(r, partner, 8);
      }
    }
  }

  function resolveStageNow(force = false) {
    if (!state.running || state.ended) return;
    if (!force && performance.now() < state.resolveLockUntil) return;

    snapAiAndCompleteAutoPasses();

    const errors = validateCurrentStage();
    if (errors.length > 0) {
      triggerFail(errors);
      return;
    }

    applyStageCompletion(state.stageIdx, false);
    if (state.stageIdx + 1 >= STAGES.length) {
      triggerWin();
    } else {
      setupStage(state.stageIdx + 1);
    }
  }

  function triggerFail(reasons) {
    state.running = false;
    state.ended = true;
    state.players[state.playerRole].alive = false;
    for (const r of reasons) addLog(`[失敗] ${r}`, "err");
    showModal(false, `於階段 ${state.stageIdx + 1}「${STAGES[state.stageIdx].title}」判定失敗`, reasons);
    renderAll();
  }

  function triggerWin() {
    state.running = false;
    state.ended = true;
    addLog("恭喜！已完成絕亞歷山大 P2 sep改 全 13 階段機制並擊殺雙 Boss，進入 P3！", "ok");
    showModal(true, `恭喜通關絕亞歷山大 P2（sep改）！`, [
      `遊玩職能：${state.playerRole}`,
      `模式：${state.mode === "challenge" ? "正式挑戰（無提示）" : "分階段練習"}`,
      `三傳打法：${state.pass3Mode === "vaccine_to_poison" ? "疫苗找毒" : "D 找 TN"}`,
      "全程零失誤完成三次傳毒、三次水雷分攤、導彈齊發、冰圈凍水龍卷、噴火破盾、終審排隊與收尾！",
    ]);
    renderAll();
  }

  function showModal(win, summary, reasons) {
    const card = el.resultModal.querySelector(".modal-card");
    card.className = "modal-card " + (win ? "win" : "fail");
    el.modalTitle.textContent = win ? "P2 通關成功！" : "機制判定失敗（團滅）";
    el.modalSummary.textContent = summary;
    el.modalReasons.innerHTML = reasons.map(x => `<li>${x}</li>`).join("");
    el.modalRetryStageBtn.style.display = win ? "none" : "inline-block";
    el.resultModal.style.display = "flex";
  }

  function hideModal() {
    el.resultModal.style.display = "none";
  }

  function updateStageUI() {
    const def = STAGES[state.stageIdx];
    el.stageBadge.textContent = `階段 ${state.stageIdx + 1} / ${STAGES.length}`;
    el.stageTitle.textContent = def.title;
    el.bjCastText.textContent = def.bjCast;
    el.ccCastText.textContent = def.ccCast;
    el.stagePrompt.textContent = def.prompt;
    el.stageJumpSelect.value = String(state.stageIdx);

    // Practice hints strictly disabled in Challenge mode
    const canShowHint = state.mode === "practice" && state.showHints;
    el.practiceHintBox.style.display = canShowHint ? "block" : "none";
    el.practiceHintBox.textContent = canShowHint ? `[練習提示] ${def.hint}` : "";

    // Context action buttons
    const r = state.playerRole;
    el.actionShieldBtn.style.display =
      state.stageIdx === 7 && ["D2", "D4", "D3", "ST"].includes(r) && !state.shieldBroken
        ? "inline-block" : "none";
    el.actionMitBtn.style.display =
      state.stageIdx === 5 && r === "ST" && !state.stMitigated
        ? "inline-block" : "none";
    el.actionTankMitBtn.style.display =
      state.stageIdx === 11 && (r === "MT" || r === "ST") && !state.tankMitigated
        ? "inline-block" : "none";
    el.pauseBtn.style.display = state.mode === "practice" ? "inline-block" : "none";
    el.pauseBtn.textContent = state.paused ? "繼續倒數" : "暫停倒數";
  }

  function renderPartyAndSelf() {
    el.partyList.innerHTML = ROLES.map(r => {
      const p = state.players[r];
      const pills = [];
      if (p.poison) {
        const pm = POISON_META[p.poison];
        pills.push(`<span class="pill ${pm.cls}">${pm.greek} ${pm.name}</span>`);
      }
      if (p.vaccine) {
        const vm = POISON_META[p.vaccine];
        pills.push(`<span class="pill ${vm.vacCls}">!!${vm.greek}</span>`);
      }
      if (p.water) pills.push(`<span class="pill p-water">水</span>`);
      if (p.lightning) pills.push(`<span class="pill p-light">雷</span>`);
      if (p.waterVuln) pills.push(`<span class="pill p-vuln">水弱</span>`);
      if (p.lightVuln) pills.push(`<span class="pill p-vuln">雷弱</span>`);
      if (p.hasEnum) pills.push(`<span class="pill p-enum">計算法</span>`);
      if (p.hasIce) pills.push(`<span class="pill p-ice">冰圈</span>`);
      if (r === "ST" && state.stageIdx === 5 && state.stMitigated) pills.push(`<span class="pill p-mit">全減</span>`);
      if ((r === "MT" || r === "ST") && r === state.playerRole && state.stageIdx === 11 && state.tankMitigated) pills.push(`<span class="pill p-mit">減傷</span>`);

      return `<div class="party-row ${r === state.playerRole ? "is-player" : ""} ${!p.alive ? "is-dead" : ""}">
        <span class="role-chip role-${ROLE_GROUP[r]}">${r}</span>
        <div class="buff-list">${pills.join("") || '<span style="color:#64748b">無</span>'}</div>
      </div>`;
    }).join("");

    const me = state.players[state.playerRole];
    const items = [];
    items.push(`<div><strong>職能</strong>：${me.role}（${compassLabel(me.x, me.y)}）</div>`);
    items.push(`<div><strong>毒狀態</strong>：${me.poison ? POISON_META[me.poison].name + "（" + POISON_META[me.poison].greek + "）" : "無毒"}</div>`);
    items.push(`<div><strong>疫苗</strong>：${me.vaccine ? POISON_META[me.vaccine].name + "（!!" + POISON_META[me.vaccine].greek + "）" : "尚未賦予"}</div>`);
    const wl = [
      me.water ? "壓縮水" : null,
      me.lightning ? "壓縮雷" : null,
      me.waterVuln ? "水弱" : null,
      me.lightVuln ? "雷弱" : null,
      me.hasEnum ? "三人生命計算法" : null,
      me.hasIce ? "冰導彈" : null,
    ].filter(Boolean);
    items.push(`<div><strong>其他點名</strong>：${wl.length ? wl.join("、") : "無"}</div>`);
    el.selfStatus.innerHTML = items.join("");
  }

  function renderArena() {
    el.layerHazards.innerHTML = "";
    el.layerBosses.innerHTML = "";
    el.layerPlayers.innerHTML = "";
    el.layerOverlay.innerHTML = "";

    const s = state.stageIdx;

    // 1. Hazards
    // Chakrams in Stage 2
    if (s === 1) {
      const a1 = (state.chakramAngleDeg * Math.PI) / 180;
      const a2 = a1 + Math.PI / 2;
      for (const a of [a1, a2]) {
        const x1 = Math.cos(a) * 104, y1 = Math.sin(a) * 104;
        const x2 = -x1, y2 = -y1;
        el.layerHazards.appendChild(svgEl("line", {
          x1, y1, x2, y2, stroke: "rgba(244,63,94,0.38)", "stroke-width": 28, "stroke-linecap": "butt",
        }));
        el.layerHazards.appendChild(svgEl("line", {
          x1, y1, x2, y2, stroke: "#fb7185", "stroke-width": 1.6, "stroke-dasharray": "4 3",
        }));
        el.layerHazards.appendChild(svgEl("circle", { cx: x1, cy: y1, r: 6, fill: "#f43f5e", stroke: "#fff", "stroke-width": 1 }));
      }
      // Guided edge rings
      el.layerHazards.appendChild(svgEl("circle", {
        cx: 0, cy: 0, r: 56, fill: "none", stroke: "rgba(251,191,36,0.38)", "stroke-width": 1.2, "stroke-dasharray": "4 4",
      }));
    }

    // Spin Crusher cone in Stage 3
    if (s === 2) {
      const cc = state.bosses.cc;
      const cx = cc.x * 100, cy = cc.y * 100;
      const r = 46;
      const a1 = cc.facing - Math.PI / 3;
      const a2 = cc.facing + Math.PI / 3;
      const d = `M ${cx} ${cy} L ${cx + Math.cos(a1) * r} ${cy + Math.sin(a1) * r} A ${r} ${r} 0 0 1 ${cx + Math.cos(a2) * r} ${cy + Math.sin(a2) * r} Z`;
      el.layerHazards.appendChild(svgEl("path", { d, fill: "rgba(248,113,113,0.32)", stroke: "#f87171", "stroke-width": 1.2 }));
    }

    // Water / Lightning stack preview rings in Stages 3, 6, 9
    if (s === 3 || s === 6 || s === 9) {
      const wh = getWaterHolder(), lh = getLightningHolder();
      if (wh) {
        const p = state.players[wh];
        el.layerHazards.appendChild(svgEl("circle", {
          cx: p.x * 100, cy: p.y * 100, r: 26, fill: "rgba(14,165,233,0.22)", stroke: "#38bdf8", "stroke-width": 1.5, "stroke-dasharray": "4 2",
        }));
      }
      if (lh) {
        const p = state.players[lh];
        el.layerHazards.appendChild(svgEl("circle", {
          cx: p.x * 100, cy: p.y * 100, r: 32, fill: "rgba(163,230,53,0.20)", stroke: "#a3e635", "stroke-width": 1.5, "stroke-dasharray": "4 2",
        }));
      }
    }

    // Orange lethal zones
    for (const oz of state.orangeZones) {
      el.layerHazards.appendChild(svgEl("circle", {
        cx: oz.x * 100, cy: oz.y * 100, r: oz.r * 100, fill: "rgba(234,88,12,0.52)", stroke: "#fb923c", "stroke-width": 1.5,
      }));
    }

    // Mines
    for (const m of state.mines) {
      if (m.cleared) continue;
      el.layerHazards.appendChild(svgEl("circle", {
        cx: m.x * 100, cy: m.y * 100, r: 13, fill: "rgba(168,85,247,0.35)", stroke: "#c084fc", "stroke-width": 1.6,
      }));
      const t = svgEl("text", { x: m.x * 100, y: m.y * 100 + 2.5, "text-anchor": "middle", fill: "#f3e8ff", "font-size": 6.5, "font-weight": "700" });
      t.textContent = "地雷";
      el.layerHazards.appendChild(t);
    }

    // Enumeration circles in Stage 4
    if (s === 4) {
      for (const er of state.enumTargets) {
        const ep = state.players[er];
        el.layerHazards.appendChild(svgEl("circle", {
          cx: ep.x * 100, cy: ep.y * 100, r: 24, fill: "rgba(234,179,8,0.16)", stroke: "#facc15", "stroke-width": 2,
        }));
      }
      // Ice Missile circle on iceTank
      const it = state.players[state.iceTank];
      el.layerHazards.appendChild(svgEl("circle", {
        cx: it.x * 100, cy: it.y * 100, r: 26, fill: "rgba(103,232,249,0.20)", stroke: "#67e8f9", "stroke-width": 1.6, "stroke-dasharray": "3 2",
      }));
    }

    // Flamethrower preview in Stage 7 (from BJ toward closest player)
    if (s === 7) {
      const bj = state.bosses.bj;
      let closest = null, bestD = 999;
      for (const x of ROLES) {
        const d = dist(state.players[x], bj);
        if (d < bestD) { bestD = d; closest = x; }
      }
      const dir = Math.atan2(state.players[closest].y - bj.y, state.players[closest].x - bj.x);
      const cx = bj.x * 100, cy = bj.y * 100, r = 90;
      const a1 = dir - Math.PI / 5, a2 = dir + Math.PI / 5;
      const d = `M ${cx} ${cy} L ${cx + Math.cos(a1) * r} ${cy + Math.sin(a1) * r} A ${r} ${r} 0 0 1 ${cx + Math.cos(a2) * r} ${cy + Math.sin(a2) * r} Z`;
      el.layerHazards.appendChild(svgEl("path", { d, fill: "rgba(249,115,22,0.25)", stroke: "#fb923c", "stroke-width": 1.2 }));
    }

    // Propeller Wind LOS shadow behind Ice Block in Stage 10
    if (s === 10 && state.iceBlock) {
      const cc = state.bosses.cc;
      const ice = state.iceBlock;
      const cx = cc.x * 100, cy = cc.y * 100;
      const ix = ice.x * 100, iy = ice.y * 100, ir = ice.r * 100;
      // Draw subtle safe-shadow cone behind ice block from CC
      const ang = Math.atan2(iy - cy, ix - cx);
      const spread = Math.asin(Math.min(0.95, ir / Math.max(ir + 1, Math.hypot(ix - cx, iy - cy))));
      const x1 = ix + Math.cos(ang - spread) * 85, y1 = iy + Math.sin(ang - spread) * 85;
      const x2 = ix + Math.cos(ang + spread) * 85, y2 = iy + Math.sin(ang + spread) * 85;
      const poly = svgEl("polygon", {
        points: `${ix - ir},${iy} ${x1},${y1} ${x2},${y2} ${ix + ir},${iy}`,
        fill: "rgba(56,189,248,0.12)", stroke: "rgba(125,211,252,0.35)", "stroke-width": 0.9, "stroke-dasharray": "3 3",
      });
      el.layerHazards.appendChild(poly);
    }

    // Apocalyptic Ray cone in Stage 12 (finite range r=100, stopping well before NW 7-player safe edge)
    if (s === 12) {
      const bj = state.bosses.bj;
      const rayDir = Math.atan2(-0.45 - bj.y, -0.75 - bj.x);
      const cx = bj.x * 100, cy = bj.y * 100, r = 100;
      const a1 = rayDir - Math.PI / 6, a2 = rayDir + Math.PI / 6;
      const d = `M ${cx} ${cy} L ${cx + Math.cos(a1) * r} ${cy + Math.sin(a1) * r} A ${r} ${r} 0 0 1 ${cx + Math.cos(a2) * r} ${cy + Math.sin(a2) * r} Z`;
      el.layerHazards.appendChild(svgEl("path", { d, fill: "rgba(239,68,68,0.28)", stroke: "#f87171", "stroke-width": 1.3 }));
    }

    // Water Tornadoes
    for (const wt of state.waterTornadoes) {
      const g = svgEl("g", { transform: `translate(${wt.x * 100}, ${wt.y * 100})` });
      g.appendChild(svgEl("circle", { r: 14, fill: "url(#tornadoGrad)", stroke: "#38bdf8", "stroke-width": 1.5 }));
      const t = svgEl("text", { x: 0, y: 2.5, "text-anchor": "middle", fill: "#fff", "font-size": 6, "font-weight": "800" });
      t.textContent = "水龍卷";
      g.appendChild(t);
      el.layerHazards.appendChild(g);
    }

    // Ice Block
    if (state.iceBlock) {
      const ib = state.iceBlock;
      const g = svgEl("g", { transform: `translate(${ib.x * 100}, ${ib.y * 100})` });
      g.appendChild(svgEl("circle", { r: ib.r * 100, fill: "url(#iceGrad)", stroke: "#e0f2fe", "stroke-width": 1.8 }));
      const t = svgEl("text", { x: 0, y: 2.5, "text-anchor": "middle", fill: "#0c4a6e", "font-size": 7, "font-weight": "900" });
      t.textContent = "冰塊";
      g.appendChild(t);
      el.layerHazards.appendChild(g);
    }

    // 2. Bosses
    for (const [key, b] of Object.entries(state.bosses)) {
      const g = svgEl("g", { transform: `translate(${b.x * 100}, ${b.y * 100})` });
      const rad = b.radius * 100;
      const color = key === "bj" ? "#84cc16" : "#f59e0b";
      g.appendChild(svgEl("circle", { r: rad, fill: "rgba(15,18,24,0.45)", stroke: color, "stroke-width": 1.8 }));
      // Facing arrow
      const fx = Math.cos(b.facing) * (rad + 5), fy = Math.sin(b.facing) * (rad + 5);
      g.appendChild(svgEl("circle", { cx: fx, cy: fy, r: 3.2, fill: color }));
      // Plasma shield arc on CC front in Stage 7
      if (key === "cc" && s === 7 && !state.shieldBroken) {
        const a1 = b.facing - Math.PI / 3, a2 = b.facing + Math.PI / 3, sr = rad + 4;
        const d = `M ${Math.cos(a1) * sr} ${Math.sin(a1) * sr} A ${sr} ${sr} 0 0 1 ${Math.cos(a2) * sr} ${Math.sin(a2) * sr}`;
        g.appendChild(svgEl("path", { d, fill: "none", stroke: "#38bdf8", "stroke-width": 4, "stroke-linecap": "round" }));
      }
      const lbl = svgEl("text", { x: 0, y: 2.5, "text-anchor": "middle", fill: color, "font-size": 6.5, "font-weight": "800" });
      lbl.textContent = key === "bj" ? "正義號" : "飛機";
      g.appendChild(lbl);
      el.layerBosses.appendChild(g);
    }

    // 3. Players (always draw the player's own role LAST so it sits on top in SVG)
    const drawOrder = ROLES.filter(x => x !== state.playerRole).concat([state.playerRole]);
    for (const r of drawOrder) {
      const p = state.players[r];
      const isMe = r === state.playerRole;
      const g = svgEl("g", { transform: `translate(${p.x * 100}, ${p.y * 100})`, "data-role": r });

      // Poison aura ring
      if (p.poison) {
        g.appendChild(svgEl("circle", {
          r: 10.5, fill: "none", stroke: POISON_META[p.poison].color, "stroke-width": 2.4, opacity: 0.9,
        }));
      }
      // Player highlight ring
      if (isMe) {
        g.appendChild(svgEl("circle", {
          r: 12.8, fill: "none", stroke: "#fde047", "stroke-width": 1.6, "stroke-dasharray": "3 2",
        }));
      }
      // Role body
      g.appendChild(svgEl("circle", {
        r: 7.5,
        fill: p.alive ? ROLE_COLOR[ROLE_GROUP[r]] : "#475569",
        stroke: isMe ? "#fef08a" : "#0f172a",
        "stroke-width": isMe ? 1.8 : 1.1,
      }));
      const t = svgEl("text", { x: 0, y: 2.6, "text-anchor": "middle", fill: "#fff", "font-size": 6.2, "font-weight": "900" });
      t.textContent = r;
      g.appendChild(t);

      // Overhead badges (poison greek + vaccine + water/lightning)
      const tags = [];
      if (p.poison) tags.push({ txt: POISON_META[p.poison].greek, bg: POISON_META[p.poison].color });
      if (p.vaccine) tags.push({ txt: "!" + POISON_META[p.vaccine].greek, bg: "#1e293b", stroke: POISON_META[p.vaccine].color });
      if (p.water) tags.push({ txt: "水", bg: "#0ea5e9" });
      if (p.lightning) tags.push({ txt: "雷", bg: "#84cc16" });

      // In Stages 1 & 2, place badges radially outward so 8-way inner ring labels never overlap
      let baseBx = 0, baseBy = -13;
      if ((s === 0 || s === 1) && Math.hypot(p.x, p.y) > 0.08) {
        const ang = Math.atan2(p.y, p.x);
        baseBx = Math.cos(ang) * 14.5;
        baseBy = Math.sin(ang) * 14.5;
      }
      tags.forEach((tg, i) => {
        const ox = baseBx + (i - (tags.length - 1) / 2) * 10;
        const oy = baseBy;
        g.appendChild(svgEl("rect", {
          x: ox - 4.5, y: oy - 4.5, width: 9, height: 7.5, rx: 2,
          fill: tg.bg, stroke: tg.stroke || "#0f172a", "stroke-width": 0.8,
        }));
        const tt = svgEl("text", { x: ox, y: oy + 1.2, "text-anchor": "middle", fill: "#fff", "font-size": 5.2, "font-weight": "800" });
        tt.textContent = tg.txt;
        g.appendChild(tt);
      });

      el.layerPlayers.appendChild(g);
    }

    // 4. Player target crosshair
    const me = state.players[state.playerRole];
    if (dist(me, { x: me.tx, y: me.ty }) > 0.02) {
      el.layerOverlay.appendChild(svgEl("circle", {
        cx: me.tx * 100, cy: me.ty * 100, r: 3.5, fill: "none", stroke: "#fde047", "stroke-width": 1.2,
      }));
      el.layerOverlay.appendChild(svgEl("line", {
        x1: me.x * 100, y1: me.y * 100, x2: me.tx * 100, y2: me.ty * 100,
        stroke: "rgba(253,224,71,0.45)", "stroke-width": 1, "stroke-dasharray": "2 2",
      }));
    }

    el.coordReadout.textContent = `座標: (${me.x.toFixed(2)}, ${me.y.toFixed(2)}) | ${compassLabel(me.x, me.y)}`;
  }

  function renderAll() {
    renderPartyAndSelf();
    renderArena();
    const def = STAGES[state.stageIdx];
    const pct = Math.max(0, Math.min(100, ((def.duration - state.timer) / def.duration) * 100));
    el.timerValue.textContent = `${Math.max(0, state.timer).toFixed(1)}s`;
    el.bjCastFill.style.width = def.bjCast.startsWith("待機") ? "0%" : `${pct}%`;
    el.ccCastFill.style.width = def.ccCast.startsWith("待機") ? "0%" : `${pct}%`;
  }

  // Real-time simulation tick
  let lastTs = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    if (state.running && !state.ended) {
      // Keyboard movement for player
      const me = state.players[state.playerRole];
      let kx = 0, ky = 0;
      if (state.keys["ArrowUp"] || state.keys["KeyW"]) ky -= 1;
      if (state.keys["ArrowDown"] || state.keys["KeyS"]) ky += 1;
      if (state.keys["ArrowLeft"] || state.keys["KeyA"]) kx -= 1;
      if (state.keys["ArrowRight"] || state.keys["KeyD"]) kx += 1;
      if (kx !== 0 || ky !== 0) {
        const len = Math.hypot(kx, ky);
        const speed = 0.85;
        const clamped = clampToArena(me.x + (kx / len) * speed * dt, me.y + (ky / len) * speed * dt);
        me.x = clamped.x; me.y = clamped.y;
        me.tx = me.x; me.ty = me.y;
      }

      // Smooth movement for all players toward (tx, ty)
      const moveSpeed = 1.15;
      for (const r of ROLES) {
        const p = state.players[r];
        const d = dist(p, { x: p.tx, y: p.ty });
        if (d > 0.005) {
          const step = Math.min(d, moveSpeed * dt);
          p.x += ((p.tx - p.x) / d) * step;
          p.y += ((p.ty - p.y) / d) * step;
        }
      }

      // Real-time ST mine clearing in Stage 5
      if (state.stageIdx === 5 && state.playerRole === "ST") {
        for (const m of state.mines) {
          if (!m.cleared && dist(me, m) < 0.16) {
            m.cleared = true;
            const cnt = state.mines.filter(x => x.cleared).length;
            addLog(`ST 已踩除地雷 (${cnt}/2)！`, "ok");
          }
        }
      }

      // Stage 3 D2 perspective: AI ST two-segment path -> first touch D2 behind CC, then retreat SW (-0.22, 0.62)
      if (state.stageIdx === 2 && state.playerRole === "D2" && !state.stPassD2Done) {
        const stP = state.players.ST;
        if (dist(me, { x: 0, y: 0.44 }) <= 0.24) {
          stP.tx = me.x;
          stP.ty = me.y;
        } else {
          stP.tx = 0;
          stP.ty = 0.44;
        }
        if (dist(stP, me) <= 0.13) {
          state.stPassD2Done = true;
          state.passedThisStage.add("D2");
          performPoisonSwap("ST", "D2", 2);
          stP.tx = -0.22;
          stP.ty = 0.62;
          addLog("ST 已穿過飛機身後與 D2 完成接觸傳毒，正退回飛機側面！", "ok");
          renderPartyAndSelf();
          renderArena();
        }
      }

      // Real-time passing detection in passing stages (2, 5, 8) with IMMEDIATE poison HUD update
      if ([2, 5, 8].includes(state.stageIdx) && !state.passedThisStage.has(state.playerRole)) {
        let partner = null;
        if (state.stageIdx === 2) {
          const m = { D1: "MT", MT: "D1", D3: "H1", H1: "D3", D4: "H2", H2: "D4", D2: "ST", ST: "D2" };
          partner = m[state.playerRole];
        } else if (state.stageIdx === 5) {
          const m = {
            MT: "D1", D1: "MT", H1: state.enumUpperDps, [state.enumUpperDps]: "H1",
            H2: state.enumLowerDps, [state.enumLowerDps]: "H2", ST: "D2", D2: "ST",
          };
          partner = m[state.playerRole];
        } else if (state.stageIdx === 8) {
          partner = state.pass3Partners[state.playerRole] || null;
        }
        if (partner && dist(me, state.players[partner]) <= 0.13) {
          state.passedThisStage.add(state.playerRole);
          performPoisonSwap(state.playerRole, partner, state.stageIdx);
          addLog(`已與 ${partner} 完成接觸傳毒（毒狀態已即時更新）！`, "ok");
          renderPartyAndSelf();
          renderArena();
        }
      }

      // Timer countdown
      if (!state.paused) {
        state.stageElapsed += dt;
        state.timer -= dt;
        if (state.timer <= 0) {
          state.timer = 0;
          resolveStageNow(true);
        }
      }

      renderAll();
    }

    requestAnimationFrame(tick);
  }

  // Event listeners
  el.arenaSvg.addEventListener("click", (e) => {
    if (!state.running || state.ended) return;
    const rect = el.arenaSvg.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * 240 - 120;
    const sy = ((e.clientY - rect.top) / rect.height) * 240 - 120;
    const clamped = clampToArena(sx / 100, sy / 100);
    const me = state.players[state.playerRole];
    me.tx = clamped.x;
    me.ty = clamped.y;
    renderArena();
  });

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      if (document.activeElement && document.activeElement.tagName === "SELECT") return;
      e.preventDefault();
    }
    state.keys[e.code] = true;
    if (e.code === "Space" && state.running && !state.ended) {
      resolveStageNow();
    }
  });
  window.addEventListener("keyup", (e) => { state.keys[e.code] = false; });

  el.resolveBtn.addEventListener("click", () => resolveStageNow(false));

  el.actionShieldBtn.addEventListener("click", () => {
    if (state.stageIdx !== 7 || state.shieldBroken) return;
    state.shieldBroken = true;
    state.shieldHp = 0;
    addLog(`${state.playerRole} 轉火打破了「等離子護盾」！`, "ok");
    updateStageUI();
    renderArena();
  });

  el.actionMitBtn.addEventListener("click", () => {
    if (state.stageIdx !== 5 || state.playerRole !== "ST") return;
    state.stMitigated = true;
    addLog("ST 已開啟全減傷與疾跑，可安全踩除地雷！", "ok");
    updateStageUI();
    renderPartyAndSelf();
  });

  el.actionTankMitBtn.addEventListener("click", () => {
    if (state.stageIdx !== 11 || (state.playerRole !== "MT" && state.playerRole !== "ST")) return;
    state.tankMitigated = true;
    addLog(`${state.playerRole} 已開啟減傷分攤「雙重火箭飛拳」死刑！`, "ok");
    updateStageUI();
    renderPartyAndSelf();
  });

  el.pauseBtn.addEventListener("click", () => {
    if (state.mode !== "practice") return;
    state.paused = !state.paused;
    updateStageUI();
  });

  function syncModeControls() {
    const isPractice = state.mode === "practice";
    el.stageJumpWrap.style.display = isPractice ? "flex" : "none";
    el.hintToggleWrap.style.display = isPractice ? "flex" : "none";
    if (!isPractice) {
      state.showHints = false;
      el.hintToggle.checked = false;
      state.paused = false;
    }
  }

  el.modeSelect.addEventListener("change", () => {
    state.mode = el.modeSelect.value;
    syncModeControls();
    startFresh();
  });
  el.roleSelect.addEventListener("change", () => {
    state.playerRole = el.roleSelect.value;
    startFresh();
  });
  el.pass3Select.addEventListener("change", () => {
    state.pass3Mode = el.pass3Select.value;
    startFresh();
  });
  el.stageJumpSelect.addEventListener("change", () => {
    if (state.mode !== "practice") return;
    hideModal();
    buildStateForStage(Number(el.stageJumpSelect.value));
    renderAll();
  });
  el.hintToggle.addEventListener("change", () => {
    state.showHints = state.mode === "practice" && el.hintToggle.checked;
    updateStageUI();
  });

  function startFresh(seedOverride) {
    hideModal();
    initScenario(seedOverride);
    setupStage(0);
    renderAll();
  }

  el.startBtn.addEventListener("click", () => startFresh());
  el.modalRestartBtn.addEventListener("click", () => startFresh());
  el.modalRetryStageBtn.addEventListener("click", () => {
    hideModal();
    restoreStageSnapshot();
  });
  el.modalCloseBtn.addEventListener("click", hideModal);

  // Populate stage jump dropdown
  el.stageJumpSelect.innerHTML = STAGES.map((s, i) => `<option value="${i}">${i + 1}. ${s.title}</option>`).join("");

  // Optional URL query params (?seed=123&role=D3&mode=challenge&pass3=vaccine_to_poison)
  const params = new URLSearchParams(window.location.search);
  if (params.get("mode") === "practice") {
    state.mode = "practice";
    el.modeSelect.value = "practice";
  }
  if (ROLES.includes(params.get("role"))) {
    state.playerRole = params.get("role");
    el.roleSelect.value = state.playerRole;
  }
  if (["vaccine_to_poison", "dps_to_tn"].includes(params.get("pass3"))) {
    state.pass3Mode = params.get("pass3");
    el.pass3Select.value = state.pass3Mode;
  }
  const seedParam = params.get("seed") ? Number(params.get("seed")) : undefined;

  // Expose read-only test hook for smoke tests (does not reveal answers in UI)
  window.__TEA_SIM__ = {
    getState: () => ({
      stageIdx: state.stageIdx,
      stageTitle: STAGES[state.stageIdx].title,
      playerRole: state.playerRole,
      running: state.running,
      ended: state.ended,
      mode: state.mode,
      seed: state.seed,
      chakramAngleDeg: state.chakramAngleDeg,
      mines: state.mines,
      orangeZones: state.orangeZones,
      stMitigated: state.stMitigated,
      tankMitigated: state.tankMitigated,
      pass3Stationary: state.pass3Stationary,
      pass3Partners: state.pass3Partners,
      players: state.players,
    }),
  };

  drawStaticFloor();
  syncModeControls();
  startFresh(seedParam);
  requestAnimationFrame(tick);
})();
