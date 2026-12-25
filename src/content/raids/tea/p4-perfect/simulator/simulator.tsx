import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useGrokTheme,
  useThemeToggle,
  type ChangeEvent,
  type PointerEvent,
  type CSSProperties,
} from "./grok-canvas";
import { validBetaFiveStack, validBetaSplitStack, betaFiveMarker, BETA_FIVE_RADIUS, BETA_SPLIT_RADIUS } from "./beta-stack.mts";

type ModuleId = "finalWord" | "alpha" | "beta" | "exatrines" | "prison";
type SlotId = "MT" | "ST" | "H1" | "H2" | "D1" | "D2" | "D3" | "D4";
type SwordKind = "motion" | "stillness";
type FinalWordRole = "bigLight" | "smallLight" | "bigDark" | "smallDark";
type AlphaRole = "bigCircle" | "lightning" | "share" | "none";
type BetaRole = "bigLight" | "bigDark" | "smallLight" | "smallDarkNear" | "smallDarkFar" | "smallDarkNone";
type ExaPattern = "A" | "A_mirror" | "B" | "B_mirror" | "C" | "C_mirror";

interface Vec2 {
  x: number;
  y: number;
}

interface Actor {
  id: number;
  slot: SlotId;
  isPlayer: boolean;
  x: number;
  y: number;
  startX: number;
  startY: number;
  marchDirX: number;
  marchDirY: number;
  marchDist: number;
  fwRole?: FinalWordRole;
  alphaRole?: AlphaRole;
  betaRole?: BetaRole;
  betaTether?: "near" | "far";
  facing?: number;
  prisonOrder?: number;
  jailed?: boolean;
  jailedCage?: number;
}

interface LogEntry {
  t: number;
  text: string;
  tone: "info" | "ok" | "warn" | "fail";
}

interface CageState {
  index: number;
  x: number;
  y: number;
  spawnTime: number;
  lockTime: number;
  locked: boolean;
  failed: boolean;
  occupantSlot?: SlotId;
}

interface SimState {
  moduleId: ModuleId;
  running: boolean;
  simTime: number;
  phase: string;
  castName: string;
  castProgress: number;
  castRemaining: number;
  castKind: "normal" | "motion" | "stillness" | "danger";
  actors: Actor[];
  // Module 1
  fwSword1: SwordKind;
  fwSword2: SwordKind;
  fwBuffAssigned: boolean;
  fwSword1Done: boolean;
  fwMarchStarted: boolean;
  fwMarchActive: boolean;
  fwMarchChecked: boolean;
  fwSword2Done: boolean;
  fwStackMarkers: SlotId[];
  fwNorth: SlotId[];
  fwGuidanceOrder: ("spread" | "stack")[];
  fwGuidance1Done: boolean;
  fwGuidance2Done: boolean;
  // Module 2 (Alpha)
  alphaSword1: SwordKind;
  alphaSword2: SwordKind;
  alphaSafeInner: 0 | 1; // 0 = Inner-Left, 1 = Inner-Right
  alphaSword1Done: boolean;
  alphaDebuffsDone: boolean;
  alphaSword2Done: boolean;
  alphaResolved: boolean;
  // Module 3 (Beta)
  betaIsShare: boolean; // true = 4/4 share, false = 8-man spread
  betaDonutClone: "B" | "C" | "D";
  betaMarchStarted: boolean;
  betaMarchActive: boolean;
  betaFiveShareDone: boolean;
  betaJumpsDone: boolean;
  betaJumpCenters: Partial<Record<"B"|"C"|"D",Vec2>>;
  betaSpreadShareDone: boolean;
  betaDonutDone: boolean;
  // Module 4 (Exatrines)
  exaPattern: ExaPattern;
  exaRounds: 1|2;
  exaRound: 1|2;
  exaRoundStart: number;
  exaTankHits: number;
  exaWave1Done: boolean;
  exaWave2Done: boolean;
  exaWave3Done: boolean;
  exaStackDone: boolean;
  // Module 5 (Prison)
  cages: CageState[];
  prisonTimeStopFlash: number;
  // Result
  outcome: "playing" | "clear" | "fail";
  outcomeTitle: string;
  outcomeDetail: string;
  flashText: string;
  flashTone: "ok" | "fail" | "info";
  flashUntil: number;
  logs: LogEntry[];
}

const SLOTS: SlotId[] = ["MT", "ST", "H1", "H2", "D1", "D2", "D3", "D4"];
const PRISON_DEFAULT_PRIORITY: SlotId[] = ["H1", "H2", "ST", "MT", "D3", "D4", "D1", "D2"];

const CANVAS_SIZE = 640;
const CX = CANVAS_SIZE / 2;
const CY = CANVAS_SIZE / 2;
const ARENA_R = 260;
const BASE_SPEED = 135;
// V4 Module 4 timing: 3.0s preview, then waves every 1.8s (was 2.5s)
const EXA_WAVE_INTERVAL = 2.0;
const EXA_W1 = 5.2; // V5: eruptions spaced 2.0s
const EXA_W2 = 7.2;
const EXA_W3 = 9.2;
// V5: staggered spawn of the 3 waves (hints ON or OFF) so the 1st/2nd/3rd order is obvious by sight
const EXA_SPAWN = [0.8, 2.0, 3.2];
const EXA_WAVE_COLORS = [
  { main: "#fbbf24", light: "#fef3c7", rgb: "251, 191, 36", orb0: "#ffffff", orb1: "#fde047", orb2: "#f59e0b" }, // W1 amber/gold
  { main: "#38bdf8", light: "#e0f2fe", rgb: "56, 189, 248", orb0: "#ffffff", orb1: "#7dd3fc", orb2: "#0284c7" }, // W2 cyan/sky
  { main: "#c084fc", light: "#faf5ff", rgb: "192, 132, 252", orb0: "#ffffff", orb1: "#e9d5ff", orb2: "#8b5cf6" }, // W3 violet/white
];
const SPRINT_SPEED = 195;

const WAYMARKS: { label: string; x: number; y: number; color: string; inner?: boolean }[] = [
  { label: "A", x: 0, y: -242, color: "#ef4444" },
  { label: "B", x: 242, y: 0, color: "#eab308" },
  { label: "C", x: 0, y: 242, color: "#3b82f6" },
  { label: "D", x: -242, y: 0, color: "#a855f7" },
  { label: "1", x: -89, y: -89, color: "#ef4444", inner: true },
  { label: "2", x: 89, y: -89, color: "#eab308", inner: true },
  { label: "3", x: 89, y: 89, color: "#3b82f6", inner: true },
  { label: "4", x: -89, y: 89, color: "#a855f7", inner: true },
];

// Exact 7 circular floor gear tiles: 1 center + 6 outer hexagon circles (12, 2, 4, 6, 8, 10 o'clock)
const GEAR_TILES: Record<string, { id: string; x: number; y: number; r: number }> = {
  center: { id: "center", x: 0, y: 0, r: 80 },
  t12: { id: "t12", x: 0, y: -168, r: 76 },
  t2: { id: "t2", x: 145.5, y: -84, r: 76 },
  t4: { id: "t4", x: 145.5, y: 84, r: 76 },
  t6: { id: "t6", x: 0, y: 168, r: 76 },
  t8: { id: "t8", x: -145.5, y: 84, r: 76 },
  t10: { id: "t10", x: -145.5, y: -84, r: 76 },
};

// Three fixed overlapping circle groups taken from Tuufless exatrine_01/02/03 diagrams.
// Diagram-to-canvas scale: 100px spacing at 500px diameter -> 104px; radius ~80px -> 83.2px.
const EXA_TILES:Record<string,{id:string,x:number,y:number,r:number}>={};
for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++){
 const id=x+","+y;EXA_TILES[id]={id,x:x*104,y:y*104,r:83.2};
}
const L=["-2,-2","2,-2","1,-1","-1,0","0,0","1,0","-1,1","-2,2","2,2"];
const M=["0,-2","-2,-1","-1,-1","2,0","-2,1","0,1","-1,2","1,2"];
const R=["-1,-2","1,-2","0,-1","2,-1","-2,0","1,1","2,1","0,2"];
const EXA_WAVES:Record<ExaPattern,[string[],string[],string[]]>={
 A:[L,R,M],A_mirror:[R,L,M],B:[L,M,R],B_mirror:[R,M,L],C:[M,R,L],C_mirror:[M,L,R]
};
const EXA_ROUTE:Record<ExaPattern,readonly [string,string]>={
 A:["0,1","-1,1"],A_mirror:["0,1","1,1"],B:["1,1","1,0"],B_mirror:["1,0","1,1"],
 C:["-1,1","0,1"],C_mirror:["1,1","0,1"]
};

function getExaPatternLabel(pat: ExaPattern, withHints: boolean): string {
  if (!withHints) {
    switch (pat) {
      case "A": return "圖案 A";
      case "A_mirror": return "圖案 A（鏡像）";
      case "B": return "圖案 B";
      case "B_mirror": return "圖案 B（鏡像）";
      case "C":return "圖案 C";case "C_mirror":return "圖案 C（鏡像）";
    }
  }
  switch (pat) {
    case "A": return "圖案 A（左→右→中：中間穿左邊）";
    case "A_mirror": return "圖案 A 鏡像（右→左→中：中間穿右邊）";
    case "B": return "圖案 B（123：右穿右上）";
    case "B_mirror": return "圖案 B 鏡像（321：右上穿右）";
    case "C":return "圖案 C（中→右→左）";case "C_mirror":return "圖案 C 鏡像（中→左→右）";
  }
}

// clip5_prison.mp4 (48-68s diagram) verified: ALL 7 cages on the OUTER ring, evenly spaced every 45 degrees,
// starting NE between A & B (45 deg) and going clockwise: 45 -> 90(B) -> 135 -> 180(C) -> 225 -> 270(D) -> 315.
// North (A) and the center stay empty. 7 players are jailed, the 8th stays outside.
// V6: clip5 diagram reveals the 7 outer cages clockwise ~2.5s apart (47.5, 50, 52.5, 55, 58, 61, 63.5s)
const PRISON_INTERVAL = 5.0;
const PRISON_FIRST_SPAWN = 3.0;
const PRISON_LOCK_DELAY = 3.5;
const PRISON_CAGE_POS: Vec2[] = [45, 90, 135, 180, 225, 270, 315].map((deg) => ({
  x: Math.round(Math.sin((deg * Math.PI) / 180) * 170 * 10) / 10,
  y: Math.round(-Math.cos((deg * Math.PI) / 180) * 170 * 10) / 10,
}));

const ALPHA_CLONES: { x: number; y: number; angle: number; innerIndex?: 0 | 1 }[] = [
  { x: -195, y: -170, angle: Math.atan2(170, 195) },
  { x: -78, y: -245, angle: Math.atan2(245, 78), innerIndex: 0 },
  { x: 78, y: -245, angle: Math.atan2(245, -78), innerIndex: 1 },
  { x: 195, y: -170, angle: Math.atan2(170, -195) },
];

const SLOT_COLORS: Record<SlotId, string> = {
  MT: "#3b82f6",
  ST: "#60a5fa",
  H1: "#22c55e",
  H2: "#4ade80",
  D1: "#ef4444",
  D2: "#f97316",
  D3: "#ec4899",
  D4: "#a855f7",
};


// V6b: hints OFF -> event log keeps facts, drops strategy advice
function neutralLogText(text: string): string {
  let t = text;
  const fail = t.match(/^(團滅：.*?) — /);
  if (fail) t = fail[1];
  t = t.replace(/ ✓ .*$/, " ✓");
  t = t.replace(/\uFF01\u7ACB\u523B.*$/, "！");
  return t;
}

// V6: neutral phase / cast names shown when 攻略提示 is OFF (no answer spoilers)
function neutralHudText(sim: SimState, kind: "phase" | "cast"): string {
  const t = sim.simTime;
  const raw = kind === "phase" ? sim.phase : sim.castName;
  // V6b: also neutral after wipe/clear (result banner carries the outcome)
  switch (sim.moduleId) {
    case "finalWord":
      if (t < 4.0) return "開場預讀條";
      if (t < 13.0) return kind === "cast" && t >= 6.0 && t < 10.0 ? "動靜劍判定" : "強制移動倒數";
      if (t < 17.0) return "強制移動判定";
      if (t < 20.0) return "第二次動靜劍";
      if (t < 27.0) return "制導判定";
      return "結算";
    case "alpha":
      if (t < 2.5) return "讀條：未來觀測 α";
      if (t < 15.5) return "觀測階段（看金色分身）";
      if (t < 26.0) return "執行階段";
      return "結算";
    case "beta":
      if (t < 2.5) return "讀條：未來觀測 β";
      if (t < 9.5) return "觀察光暗與連線";
      if (t < 12.5) return "觀察北側綠球";
      if (t < 19.0) return "觀察 B/C/D 分身";
      if (t < 23.0) return "強制移動判定";
      if (t < 28.2) return "分攤 / 誘餌結算";
      if (t < 32.4) return "分散 / 分攤判定";
      return "安全區判定";
    case "exatrines":
      if (t - sim.exaRoundStart < 3.0) return "藍光預覽";
      if (t - sim.exaRoundStart < EXA_W3 + 0.3) return kind === "phase" ? "地火判定中" : raw;
      return kind === "phase" ? "地火結束後結算" : raw;
    case "prison":
      return raw;
  }
  return raw;
}

const MODULE_META: { id: ModuleId; label: string; short: string; tip: string }[] = [
  {
    id: "finalWord",
    label: "1. 終審判決 + 動靜劍",
    short: "終審判決",
    tip: "開場 4 秒預讀條無 Buff；點名後 9 秒倒數（剩 3 秒判第一次動靜劍）。大光站 A 貼邊、大暗站 C 正中、小暗與小光集合於 C 點北側；倒數結束後先強制移動並準備第二劍；第二劍判定完，才依序處理兩次制導：8 人分散固定 H1 站場中 (0,0)、TN 北 / DPS 南；44 分攤原則 A 點 TH、C 點 DD；隨機兩個分攤標記同組時交換一名，確保兩邊各一標記四人。",
  },
  {
    id: "alpha",
    label: "2. 未來觀測 α（一測）",
    short: "未來觀測 α",
    tip: "看分身雙向箭頭辨識光環（無 Buff 欄圖示）：紫球=大圈、黃漏斗=電、藍白齒輪=集團罪、無特效=無點名；記兩次動靜劍與 A 側內圈安全分身。除大圈站安全分身前外，其餘 7 人全進安全分身對面的單一五邊形安全區（11點安全→右下SE；1點安全→左下SW），面對場中「左 3 電微散、右集團罪+3無點名集合」。結算順序：第 1 劍 → 罪罰 → 第 2 劍與十字聖禮同時結算。第 2 劍仍須留在雷射安全區。靜止命令記得按 E / Esc 停手收刀！",
  },
  {
    id: "beta",
    label: "3. 未來觀測 β（二測）",
    short: "未來觀測 β",
    tip: "依序觀測：① 大光大暗固定場邊（A/B）不動、小光暗移動並出現長/短/無線 → ② 觀測結束 A 點分身出綠球（2大球=4/4光上暗下、多小球=8人分散固定H1場中） → ③ B/C/D 分身出鋼鐵＋月環預告 → ④ 強制移動（大暗固定B、暗長去C、無線暗去D、其餘5人去A分攤） → ⑤ 4/4分攤或8人分散 → ⑥ 衝進月環安全區。",
  },
  {
    id: "exatrines",
    label: "4. 神聖大審判（地火 3 穿 1）",
    short: "神聖大審判",
    tip: "三個固定範圍組合依隨機順序出現，本站收錄六種排列。看 C 側「左／中／右」三處和 B 點旁的「右上」，這裡的「中」不是整個場地中央。先看三波預告，依圖案站到第三波的格子起手；3 穿 1 直線穿不走斜角。圖案 A（左→右→中）：中→左；A 鏡像（右→左→中）：中→右；圖案 B（123）：右→右上；B 鏡像（321）：右上→右。三波結束後立刻回中央集合吃株連。",
  },
  {
    id: "prison",
    label: "5. 時間牢獄",
    short: "時間牢獄",
    tip: "Boss 讀條時間牢獄，7 個金色牢籠全部在外圈，從 A、B 之間（右上 1:30）開始順時針每 45° 一座：1:30→3:00(B)→4:30→6:00(C)→7:30→9:00(D)→10:30，A 點（北）與場中沒有牢籠！每個牢籠出現後約 3.5 秒鎖定，牢籠約每 5 秒依次降下，每籠必須剛好 1 人（0 人或 2 人以上即團滅），預設順位 H1→H2→ST→MT→D3→D4→D1→D2，第 8 人留在場中央偏北（牢籠外、仍在場內）輸出。",
  },
];

function clampToArena(x: number, y: number, margin = 12): Vec2 {
  const d = Math.hypot(x, y);
  const maxR = ARENA_R - margin;
  if (d <= maxR || d === 0) return { x, y };
  return { x: (x / d) * maxR, y: (y / d) * maxR };
}

function moveToward(x: number, y: number, tx: number, ty: number, maxStep: number): Vec2 {
  const dx = tx - x;
  const dy = ty - y;
  const d = Math.hypot(dx, dy);
  if (d <= maxStep || d < 0.001) return { x: tx, y: ty };
  return { x: x + (dx / d) * maxStep, y: y + (dy / d) * maxStep };
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function getSlotStartPos(slot: SlotId): Vec2 {
  switch (slot) {
    case "MT": return { x: 0, y: -96 };
    case "ST": return { x: 46, y: 78 };
    case "H1": return { x: -72, y: 88 };
    case "H2": return { x: 72, y: 88 };
    case "D1": return { x: -38, y: 72 };
    case "D2": return { x: 38, y: 112 };
    case "D3": return { x: -96, y: 42 };
    case "D4": return { x: 96, y: 42 };
  }
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function hitByCrossLaser(px: number, py: number, cx: number, cy: number, angle: number): boolean {
  const halfWidth = 34;
  const len = 560;
  // Main beam along clone facing
  const ax1 = cx - Math.cos(angle) * len;
  const ay1 = cy - Math.sin(angle) * len;
  const ax2 = cx + Math.cos(angle) * len;
  const ay2 = cy + Math.sin(angle) * len;
  if (distToSegment(px, py, ax1, ay1, ax2, ay2) < halfWidth) return true;
  // Perpendicular beam (十字聖禮)
  const perp = angle + Math.PI / 2;
  const bx1 = cx - Math.cos(perp) * len;
  const by1 = cy - Math.sin(perp) * len;
  const bx2 = cx + Math.cos(perp) * len;
  const by2 = cy + Math.sin(perp) * len;
  return distToSegment(px, py, bx1, by1, bx2, by2) < halfWidth;
}

function createInitialSim(
  moduleId: ModuleId,
  playerSlot: SlotId,
  roleChoice: string,
  prisonChoice: string
): SimState {
  const actors: Actor[] = SLOTS.map((slot, idx) => {
    const isPlayer = slot === playerSlot;
    // P0 fix: In Exatrines, ALWAYS spawn player at exact safe center (0,0) — outside Wave 1 AoE for all 4 patterns & all 8 slots
    const pos =
      moduleId === "exatrines"
        ? isPlayer
          ? { x: 0, y: 0 }
          : { x: ((idx % 3) - 1) * 16, y: (Math.floor(idx / 3) - 1) * 16 }
        : getSlotStartPos(slot);
    return {
      id: idx,
      slot,
      isPlayer,
      x: pos.x,
      y: pos.y,
      startX: pos.x,
      startY: pos.y,
      marchDirX: 0,
      marchDirY: 0,
      marchDist: 0,
    };
  });

  const playerIdx = actors.findIndex((a) => a.isPlayer);

  // Module 1 roles
  const fwPool: FinalWordRole[] = ["bigLight", "smallLight", "smallLight", "smallLight", "bigDark", "smallDark", "smallDark", "smallDark"];
  if (moduleId === "finalWord") {
    let assigned = shuffle(fwPool);
    if (roleChoice !== "random") {
      const want = roleChoice as FinalWordRole;
      const found = assigned.indexOf(want);
      if (found >= 0) {
        const tmp = assigned[playerIdx];
        assigned[playerIdx] = assigned[found];
        assigned[found] = tmp;
      }
    }
    actors.forEach((a, i) => { a.fwRole = assigned[i]; });
  }

  // Module 2 roles
  const alphaPool: AlphaRole[] = ["bigCircle", "lightning", "lightning", "lightning", "share", "none", "none", "none"];
  if (moduleId === "alpha") {
    let assigned = shuffle(alphaPool);
    if (roleChoice !== "random") {
      const want = roleChoice as AlphaRole;
      const found = assigned.indexOf(want);
      if (found >= 0) {
        const tmp = assigned[playerIdx];
        assigned[playerIdx] = assigned[found];
        assigned[found] = tmp;
      }
    }
    actors.forEach((a, i) => { a.alphaRole = assigned[i]; });
  }

  // Module 3 roles
  const betaPool: BetaRole[] = [
    "bigLight",
    "bigDark",
    "smallLight",
    "smallLight",
    "smallLight",
    "smallDarkNear",
    "smallDarkFar",
    "smallDarkNone",
  ];
  if (moduleId === "beta") {
    let assigned = shuffle(betaPool);
    if (roleChoice !== "random") {
      const want = roleChoice as BetaRole;
      const found = assigned.indexOf(want);
      if (found >= 0) {
        const tmp = assigned[playerIdx];
        assigned[playerIdx] = assigned[found];
        assigned[found] = tmp;
      }
    }
    actors.forEach((a, i) => { a.betaRole = assigned[i]; });
    const lights = shuffle(actors.filter(a => a.betaRole === "smallLight"));
    lights[0].betaTether = "near"; lights[1].betaTether = "far";
    actors.find(a => a.betaRole === "smallDarkNear")!.betaTether = "near";
    actors.find(a => a.betaRole === "smallDarkFar")!.betaTether = "far";
  }

  // Module 5 prison order (1..8, 8 stays outside)
  if (moduleId === "prison") {
    if (prisonChoice === "rolePriority") {
      actors.forEach((a) => {
        a.prisonOrder = PRISON_DEFAULT_PRIORITY.indexOf(a.slot) + 1;
      });
    } else if (prisonChoice === "random") {
      const orders = shuffle([1, 2, 3, 4, 5, 6, 7, 8]);
      actors.forEach((a, i) => { a.prisonOrder = orders[i]; });
    } else {
      const wantOrder = Math.max(1, Math.min(8, Number(prisonChoice) || 1));
      const others = shuffle([1, 2, 3, 4, 5, 6, 7, 8].filter((n) => n !== wantOrder));
      let oi = 0;
      actors.forEach((a) => {
        if (a.isPlayer) a.prisonOrder = wantOrder;
        else a.prisonOrder = others[oi++];
      });
    }
  }

  const fwSword1: SwordKind = Math.random() < 0.5 ? "motion" : "stillness";
  const fwSword2: SwordKind = fwSword1 === "motion" ? "stillness" : "motion";
  const alphaSword1: SwordKind = Math.random() < 0.5 ? "motion" : "stillness";
  const alphaSword2: SwordKind = Math.random() < 0.5 ? "motion" : "stillness";
  const betaDonutClones: ("B" | "C" | "D")[] = ["B", "C", "D"];
  const allExaPatterns: ExaPattern[] = ["A", "A_mirror", "B", "C", "B_mirror", "C_mirror"];
  const exaPattern: ExaPattern =
    roleChoice === "A" || roleChoice === "A_mirror" || roleChoice === "B" || roleChoice === "B_mirror" || roleChoice === "C" || roleChoice === "C_mirror"
      ? roleChoice
      : allExaPatterns[Math.floor(Math.random() * allExaPatterns.length)];

  const cages: CageState[] = PRISON_CAGE_POS.map((p, idx) => ({
    index: idx + 1,
    x: p.x,
    y: p.y,
    spawnTime: PRISON_FIRST_SPAWN + idx * PRISON_INTERVAL,
    lockTime: PRISON_FIRST_SPAWN + PRISON_LOCK_DELAY + idx * PRISON_INTERVAL,
    locked: false,
    failed: false,
  }));

  const fwStackMarkers=shuffle([...SLOTS]).slice(0,2);
  const fwNorth:SlotId[]=["MT","ST","H1","H2"];
  const northMarked=fwStackMarkers.filter(a=>fwNorth.includes(a));
  if(northMarked.length===2){
    fwNorth.splice(fwNorth.indexOf(northMarked[1]),1,SLOTS.find(a=>!fwNorth.includes(a)&&!fwStackMarkers.includes(a))!);
  }else if(northMarked.length===0){
    fwNorth.splice(0,1,fwStackMarkers[0]);
  }
  return {
    moduleId,
    running: true,
    simTime: 0,
    phase: "準備開始",
    castName: "",
    castProgress: 0,
    castRemaining: 0,
    castKind: "normal",
    actors,
    fwSword1,
    fwSword2,
    fwBuffAssigned: false,
    fwSword1Done: false,
    fwMarchStarted: false,
    fwMarchActive: false,
    fwMarchChecked: false,
    fwSword2Done: false,
    fwStackMarkers,fwNorth,
    fwGuidanceOrder: Math.random() < 0.5 ? ["spread", "stack"] : ["stack", "spread"],
    fwGuidance1Done: false,
    fwGuidance2Done: false,
    alphaSword1,
    alphaSword2,
    alphaSafeInner: Math.random() < 0.5 ? 0 : 1,
    alphaSword1Done: false,
    alphaDebuffsDone: false,
    alphaSword2Done: false,
    alphaResolved: false,
    betaIsShare: Math.random() < 0.5,
    betaDonutClone: betaDonutClones[Math.floor(Math.random() * 3)],
    betaMarchStarted: false,
    betaMarchActive: false,
    betaFiveShareDone: false,
    betaJumpsDone: false,
    betaJumpCenters:{},
    betaSpreadShareDone: false,
    betaDonutDone: false,
    exaPattern,
    exaRounds: roleChoice==="twoRounds"?2:1,
    exaRound: 1,
    exaRoundStart: 0,
    exaTankHits: 0,
    exaWave1Done: false,
    exaWave2Done: false,
    exaWave3Done: false,
    exaStackDone: false,
    cages,
    prisonTimeStopFlash: 0,
    outcome: "playing",
    outcomeTitle: "",
    outcomeDetail: "",
    flashText: "",
    flashTone: "info",
    flashUntil: 0,
    logs: [{ t: 0, text: "戰鬥開始！使用 WASD / 方向鍵或滑鼠點擊拖曳移動。", tone: "info" }],
  };
}

function getFwRoleLabel(r?: FinalWordRole): string {
  switch (r) {
    case "bigLight": return "大光（站 A 貼邊）";
    case "smallLight": return "小光（站 C 點偏北（靠近大暗，遠離 A 點大光））";
    case "bigDark": return "大暗（站 C 正中）";
    case "smallDark": return "小暗（站 C 北側近大暗）";
    default: return "無 Buff（預讀條中）";
  }
}

function getAlphaRoleLabel(r?: AlphaRole): string {
  switch (r) {
    case "bigCircle": return "大圈（名譽罪）";
    case "lightning": return "電（加重罪）";
    case "share": return "集團罪（分攤）";
    case "none": return "無點名";
    default: return "觀察中";
  }
}

function getBetaRoleLabel(r?: BetaRole): string {
  switch (r) {
    case "bigLight": return "大光（站 A 貼邊）";
    case "bigDark": return "大暗（站 B 貼邊）";
    case "smallLight": return "小光（站 NE 2點）";
    case "smallDarkNear": return "小暗・近線（站 NE 2點）";
    case "smallDarkFar": return "小暗・遠線（站 SE 3點）";
    case "smallDarkNone": return "小暗・無線（站大暗左側）";
    default: return "觀察中";
  }
}

// Styled build: layout-only CSS. Sizes the square arena to fit one 1280x800 viewport.
const STYLED_CSS = `
.p4-mobile-status,.p4-mobile-config-toggle{display:none}
@media(max-width:980px){.p4-root{padding:4px!important;max-width:100%;overflow-x:hidden}.p4-shell{min-width:0}.p4-mobile-status,.p4-mobile-config-toggle{display:block}.p4-configbar[data-mobile-open="false"]{display:none!important}.p4-topbar{gap:4px!important;padding:4px!important}.p4-pills{gap:3px!important}.p4-pills button{font-size:10px!important;padding:3px 6px!important}.p4-topbar h1{font-size:13px!important}.p4-canvas-wrap{min-width:0}.p4-arena-card{padding:4px!important}.p4-topbar h1{white-space:normal!important}.p4-main>*{min-width:0}.p4-segmented{max-width:100%;flex-wrap:wrap}}
.p4-root button:focus-visible, .p4-root select:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
@media (min-width: 981px) {
  .p4-canvas-wrap { max-width: min(680px, calc(100vh - 180px)) !important; }
}
@media (max-width: 980px) {
  .p4-main { grid-template-columns: 1fr !important; }
}
`;

// Styled build: display-only formatting of the existing result detail into bullet lines.
function splitReasons(detail: string): string[] {
  const parts = detail
    .split(/(?<=[！。；;])\s*/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  return parts.length > 0 ? parts : [detail];
}

export default function TeaP4Simulator() {
  const theme = useGrokTheme();
  const themeCtl = useThemeToggle();
  const [moduleId, setModuleId] = useState<ModuleId>("finalWord");
  const [playerSlot, setPlayerSlot] = useState<SlotId>("D4");
  const [roleChoice, setRoleChoice] = useState<string>("random");
  const [prisonChoice, setPrisonChoice] = useState<string>("rolePriority");
  const [speedMult, setSpeedMult] = useState<number>(0.7);
  const demoRef = useRef(false);
  const [demo,setDemo] = useState(false);
  const [paused,setPaused]=useState(false);
  const [showHints, setShowHints] = useState<boolean>(true);
  const [mobileConfig,setMobileConfig]=useState(false);
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [autoAttack, setAutoAttack] = useState<boolean>(true);
  const [sprintLeft, setSprintLeft] = useState<number>(0);
  const [stats, setStats] = useState<{ clears: number; fails: number }>({ clears: 0, fails: 0 });
  const [hud, setHud] = useState<{
    simTime: number;
    phase: string;
    castName: string;
    castProgress: number;
    castRemaining: number;
    castKind: "normal" | "motion" | "stillness" | "danger";
    motionLabel: string;
    motionMoving: boolean;
    playerRoleText: string;
    extraCueText: string;
    outcome: "playing" | "clear" | "fail";
    outcomeTitle: string;
    outcomeDetail: string;
    logs: LogEntry[];
    playerX: number;
    playerY: number;
    fwTimerLeft: number | null;
    stillnessWarn: boolean;
    stillnessLeadSec: number;
    canPrisonJump: boolean;
  }>({
    simTime: 0,
    phase: "準備開始",
    castName: "",
    castProgress: 0,
    castRemaining: 0,
    castKind: "normal",
    motionLabel: "靜止中",
    motionMoving: false,
    playerRoleText: "無 Buff（預讀條中）",
    extraCueText: "",
    outcome: "playing",
    outcomeTitle: "",
    outcomeDetail: "",
    logs: [],
    playerX: 0,
    playerY: 0,
    fwTimerLeft: null,
    stillnessWarn: false,
    stillnessLeadSec: 0,
    canPrisonJump: false,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<SimState>(createInitialSim("finalWord", "D4", "random", "rolePriority"));
  const keysRef = useRef<Set<string>>(new Set());
  const pointerTargetRef = useRef<Vec2 | null>(null);
  const pointerDownRef = useRef<boolean>(false);
  const autoAttackRef = useRef<boolean>(true);
  const speedRef = useRef<number>(0.7);
  const showHintsRef = useRef<boolean>(true);
  const jumpTimerRef = useRef<number>(0);
  const sprintTimerRef = useRef<number>(0);
  const sprintCdRef = useRef<number>(0);
  const outcomeCountedRef = useRef<boolean>(false);
  // V4: clean Ready state — simulation clock is frozen until 開始練習 / R / 再練一次
  const startedRef = useRef<boolean>(false);
  const [started, setStarted] = useState<boolean>(false);

  // Rock-solid mutable motion ref updated EVERY requestAnimationFrame
  const motionRef = useRef<{
    actualSpeed: number;
    isKeyHeld: boolean;
    isJumping: boolean;
    lastMovedAt: number;
  }>({
    actualSpeed: 0,
    isKeyHeld: false,
    isJumping: false,
    lastMovedAt: -99,
  });

  useEffect(() => { autoAttackRef.current = autoAttack; }, [autoAttack]);
  useEffect(() => { speedRef.current = speedMult; }, [speedMult]);
  useEffect(() => { showHintsRef.current = showHints; }, [showHints]);

  const restartSim = useCallback(
    (mod: ModuleId, slot: SlotId, role: string, pChoice: string, startNow: boolean = false) => {
      const nextSim = createInitialSim(mod, slot, role, pChoice);/*TEA2D_START*/(window as any).__TEA2D__?.reset();/*TEA2D_END*/
      simRef.current = nextSim;
      setPaused(false);
      keysRef.current.clear();
      pointerTargetRef.current = null;
      pointerDownRef.current = false;
      jumpTimerRef.current = 0;
      sprintTimerRef.current = 0;
      sprintCdRef.current = 0;
      outcomeCountedRef.current = false;
      motionRef.current = { actualSpeed: 0, isKeyHeld: false, isJumping: false, lastMovedAt: -99 };
      setSprintLeft(0);
      setAutoAttack(true);
      autoAttackRef.current = true;
      startedRef.current = startNow;
      setStarted(startNow);
      const p = nextSim.actors.find((a) => a.isPlayer);
      setHud((prev) => ({
        ...prev,
        simTime: 0,
        phase: "準備開始",
        castName: "",
        castProgress: 0,
        castRemaining: 0,
        castKind: "normal",
        motionLabel: "靜止中",
        motionMoving: false,
        extraCueText: "",
        outcome: "playing",
        outcomeTitle: "",
        outcomeDetail: "",
        logs: [],
        playerX: p ? Math.round(p.x) : 0,
        playerY: p ? Math.round(p.y) : 0,
        fwTimerLeft: null,
        stillnessWarn: false,
        stillnessLeadSec: 0,
        canPrisonJump: false,
      }));
    },
    []
  );

  const handleModuleChange = (nextMod: ModuleId) => {
    setModuleId(nextMod);
    setRoleChoice("random");
    if (nextMod === "prison") {
      setSpeedMult(1.0);
      speedRef.current = 1.0;
    } else if (nextMod === "exatrines") {
      setSpeedMult(0.7);
      speedRef.current = 0.7;
    }
    restartSim(nextMod, playerSlot, "random", prisonChoice, false);
  };

  const startSimNow = useCallback(() => {
    simRef.current.running = true;
    pointerTargetRef.current = null;
    startedRef.current = true;
    setStarted(true);
    window.focus();
  }, []);

  const jumpToMyPrisonCage = useCallback(() => {/*TEA2D_START*/if((window as any).__TEA2D__?.enabled)return;/*TEA2D_END*/
    const sim = simRef.current;
    if (sim.moduleId !== "prison" || sim.outcome !== "playing" || !showHintsRef.current) return;
    const player = sim.actors.find((a) => a.isPlayer);
    if (!player) return;
    const ord = player.prisonOrder || 8;
    const targetCageIdx = Math.min(7, ord) - 1;
    const targetCage = sim.cages[targetCageIdx];
    if (!targetCage) return;
    const jumpT = Math.max(0, targetCage.spawnTime - 2.0);
    if (sim.simTime >= jumpT - 0.3) return;

    sim.simTime = jumpT;
    for (const cage of sim.cages) {
      const owner = sim.actors.find((a) => !a.isPlayer && a.prisonOrder === cage.index);
      if (cage.lockTime <= jumpT) {
        cage.locked = true;
        if (owner) {
          owner.x = cage.x;
          owner.y = cage.y;
          owner.jailed = true;
          owner.jailedCage=cage.index; cage.occupantSlot=owner.slot;
        }
      } else if (cage.spawnTime <= jumpT && owner) {
        owner.x = cage.x;
        owner.y = cage.y;
      }
    }
    sim.logs = [
      {
        t: Number(jumpT.toFixed(1)),
        text: ord <= 7 ? "已跳轉至第 " + ord + " 牢籠出現前 2 秒，準備進籠！" : "已跳轉至最後牢籠階段，留在場中央偏北輸出，不要出場！",
        tone: "info",
      },
      ...sim.logs,
    ].slice(0, 14);
  }, []);

  const handleSlotChange = (nextSlot: SlotId) => {
    setPlayerSlot(nextSlot);
    restartSim(moduleId, nextSlot, roleChoice, prisonChoice, startedRef.current);
  };

  const handleRoleChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setRoleChoice(val);
    restartSim(moduleId, playerSlot, val, prisonChoice, startedRef.current);
  };

  const handlePrisonChoiceChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setPrisonChoice(val);
    restartSim(moduleId, playerSlot, roleChoice, val, startedRef.current);
  };

  const triggerJump = useCallback(() => {/*TEA2D_START*/if((window as any).__TEA2D__?.paused)return;/*TEA2D_END*/
    if (jumpTimerRef.current <= 0) {
      jumpTimerRef.current = 0.65;
    }
  }, []);

  const triggerSprint = useCallback(() => {/*TEA2D_START*/if((window as any).__TEA2D__?.paused)return;/*TEA2D_END*/
    if (sprintCdRef.current <= 0) {
      sprintTimerRef.current = 10.0;
      sprintCdRef.current = 30.0;
      setSprintLeft(10.0);
    }
  }, []);

  const toggleAutoAttack = useCallback(() => {/*TEA2D_START*/if((window as any).__TEA2D__?.paused)return;/*TEA2D_END*/
    setAutoAttack((prev) => {
      const next = !prev;
      autoAttackRef.current = next;
      return next;
    });
  }, []);

  // Keyboard listeners
  useEffect(() => {
    const moveKeyMap: Record<string, string> = {
      KeyW: "up", ArrowUp: "up",
      KeyS: "down", ArrowDown: "down",
      KeyA: "left", ArrowLeft: "left",
      KeyD: "right", ArrowRight: "right",
    };

    const onKeyDown = (e: globalThis.KeyboardEvent) => {/*TEA2D_START*/if((window as any).__TEA2D__?.paused)return;/*TEA2D_END*/
      // Native settings and readout buttons own their keyboard interaction.
      // This engine listens in capture, before the shared bubble-phase guard.
      // Keep gameplay shortcuts on the arena; never turn select arrows or
      // Space/Enter on a native button into movement/jump.
      const target = e.target;
      if (target instanceof Element &&
          target.closest(".tea-controls,.tea-readout,.tea-touch,.tea-touch-skills") &&
          target.closest("button,select,input,textarea,summary")) return;
      const dir = moveKeyMap[e.code];
      if (dir) {
        e.preventDefault();
        keysRef.current.add(dir);
        pointerTargetRef.current = null;
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        triggerJump();
      } else if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
        e.preventDefault();
        triggerSprint();
      } else if (
        e.code === "Escape" ||
        e.key === "Escape" ||
        e.key === "Esc" ||
        e.keyCode === 27 ||
        e.code === "KeyE" ||
        e.key === "e" ||
        e.key === "E"
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
        // Ignore OS key-repeat so holding Esc/E doesn't flip auto-attack back on
        if (!e.repeat) toggleAutoAttack();
      } else if (e.code === "KeyR" || e.key === "r" || e.key === "R") {
        // V6: R always restarts & starts, even if a <select> still has focus
        e.preventDefault();
        const ae = document.activeElement as HTMLElement | null;
        if (ae && ae !== document.body && typeof ae.blur === "function") ae.blur();
        restartSim(moduleId, playerSlot, roleChoice, prisonChoice, true);
      }
    };

    const onKeyUp = (e: globalThis.KeyboardEvent) => {
      const dir = moveKeyMap[e.code];
      if (dir) {
        keysRef.current.delete(dir);
      }
    };

    const onBlur = () => {
      keysRef.current.clear();
      pointerDownRef.current = false;
    };

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [moduleId, playerSlot, roleChoice, prisonChoice, restartSim, toggleAutoAttack, triggerJump, triggerSprint]);

  // Pointer controls on canvas
  const pointerToArena = (e: PointerEvent<HTMLCanvasElement>): Vec2 => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = CANVAS_SIZE / rect.width;
    const scaleY = CANVAS_SIZE / rect.height;
    const cx = (e.clientX - rect.left) * scaleX - CX;
    const cy = (e.clientY - rect.top) * scaleY - CY;
    return clampToArena(cx, cy, 12);
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {/*TEA2D_START*/if((window as any).__TEA2D__?.paused)return;/*TEA2D_END*/
    // Never let a previously focused button keep keyboard focus (Space would re-click it)
    const ae = document.activeElement as HTMLElement | null;
    if (ae && ae !== document.body && typeof ae.blur === "function") ae.blur();
    window.focus();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerDownRef.current = true;
    pointerTargetRef.current = pointerToArena(e);
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {/*TEA2D_START*/if((window as any).__TEA2D__?.paused)return;/*TEA2D_END*/
    if (!pointerDownRef.current) return;
    pointerTargetRef.current = pointerToArena(e);
  };

  const handlePointerUp = () => {
    pointerDownRef.current = false;
  };

  // V6: if the pointer is released anywhere (or capture is lost), stop treating the pointer as held
  useEffect(() => {
    const up = () => { pointerDownRef.current = false; };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);

  // Main simulation + rendering loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudAccum = 0;

    const addLog = (sim: SimState, text: string, tone: LogEntry["tone"] = "info") => {
      sim.logs = [{ t: Number(sim.simTime.toFixed(1)), text, tone }, ...sim.logs].slice(0, 14);
    };

    const setFlash = (sim: SimState, text: string, tone: "ok" | "fail" | "info", dur = 2.0) => {
      sim.flashText = text;
      sim.flashTone = tone;
      sim.flashUntil = sim.simTime + dur;
    };

    const failSim = (sim: SimState, title: string, detail: string) => {
      if (sim.outcome !== "playing") return;
      sim.outcome = "fail";
      sim.running = false;
      // V4: never leave a frozen countdown (e.g. "2.5s") on screen after a wipe
      sim.castRemaining = 0;
      sim.castProgress = 0;
      sim.castKind = "normal";
      sim.castName = "團滅";
      sim.outcomeTitle = title;
      sim.outcomeDetail = detail;
      addLog(sim, "團滅：" + title + " — " + detail, "fail");
      setFlash(sim, title, "fail", 4.0);
      if (!outcomeCountedRef.current && !demoRef.current) {
        outcomeCountedRef.current = true;
        setStats((s) => ({ ...s, fails: s.fails + 1 }));
      }
    };

    const clearSim = (sim: SimState, title: string, detail: string) => {
      if (sim.outcome !== "playing") return;
      sim.outcome = "clear";
      sim.running = false;
      sim.castRemaining = 0;
      sim.castProgress = 1;
      sim.castKind = "normal";
      sim.castName = "通關";
      sim.outcomeTitle = title;
      sim.outcomeDetail = detail;
      addLog(sim, "通關：" + title, "ok");
      setFlash(sim, title, "ok", 4.0);
      if (!outcomeCountedRef.current && !demoRef.current) {
        outcomeCountedRef.current = true;
        setStats((s) => ({ ...s, clears: s.clears + 1 }));
      }
    };

    const isPlayerConsideredMoving = (simTime: number): boolean => {
      const m = motionRef.current;
      return m.actualSpeed > 5 || m.isJumping;
    };

    const isPlayerConsideredStill = (): boolean => {
      const m = motionRef.current;
      return m.actualSpeed <= 5 && !m.isJumping && !autoAttackRef.current;
    };

    const evaluateSword = (sim: SimState, kind: SwordKind, label: string): boolean => {
      if (demoRef.current) {
        // Demonstrate the same input state a user must produce, then use the ordinary snapshot.
        autoAttackRef.current=false;
        motionRef.current.actualSpeed=0;
        jumpTimerRef.current=kind==="motion"?0.65:0;
        motionRef.current.isJumping=kind==="motion";
      }
      if (kind === "motion") {
        if (isPlayerConsideredMoving(sim.simTime)) {
          addLog(sim, label + "（行動命令）回避 ✓", "ok");
          setFlash(sim, "行動命令 回避 ✓", "ok", 1.8);
          return true;
        } else {
          failSim(sim, "行動命令 失敗", "讀條結束瞬間你處於靜止狀態，請持續移動或跳躍！");
          return false;
        }
      } else {
        if (isPlayerConsideredStill()) {
          addLog(sim, label + "（靜止命令）回避 ✓", "ok");
          setFlash(sim, "靜止命令 回避 ✓", "ok", 1.8);
          return true;
        } else {
          const reason = autoAttackRef.current
            ? "自動攻擊（平A）未關閉！請優先按 E（亦可按 Esc 或點擊「停手收刀」）"
            : "讀條結束瞬間仍在移動或跳躍！";
          failSim(sim, "靜止命令 失敗", reason);
          return false;
        }
      }
    };

    const getFwStandTarget = (a: Actor, actors: Actor[]): Vec2 => {
      if (a.fwRole === "bigLight") return { x: 0, y: -240 };
      if (a.fwRole === "bigDark") return { x: 0, y: 240 };
      if (a.fwRole === "smallDark") {
        const idx = actors.filter((x) => x.fwRole === "smallDark").indexOf(a);
        const spots: Vec2[] = [{ x: -24, y: 176 }, { x: 0, y: 162 }, { x: 24, y: 176 }]; // V5 fanned out
        return spots[idx % 3];
      }
      if (a.fwRole === "smallLight") {
        const idx = actors.filter((x) => x.fwRole === "smallLight").indexOf(a);
        const spots: Vec2[] = [{ x: -80, y: 214 }, { x: 38, y: 218 }, { x: 82, y: 206 }]; // V5 fanned out
        return spots[idx % 3];
      }
      return { x: a.startX, y: a.startY };
    };

    const isThSlot = (slot: SlotId): boolean =>
      slot === "MT" || slot === "ST" || slot === "H1" || slot === "H2";

    const getGuidanceSpreadTarget = (slot: SlotId): Vec2 => {
      switch (slot) {
        case "H1": return { x: 0, y: 0 };       // H1 fixed exact center
        case "MT": return { x: 0, y: -145 };    // TN North
        case "ST": return { x: 115, y: -95 };
        case "H2": return { x: -115, y: -95 };
        case "D1": return { x: -65, y: 115 };   // DPS South
        case "D2": return { x: 65, y: 115 };
        case "D3": return { x: -150, y: 55 };
        case "D4": return { x: 150, y: 55 };
      }
    };

    const getAlphaSafeTarget = (a: Actor, sim: SimState): Vec2 => {
      // Scenario A: 11h clone safe (alphaSafeInner === 0) -> SE pentagon (~5 o'clock)
      // Scenario B: 1h clone safe (alphaSafeInner === 1) -> SW pentagon (~7 o'clock)
      const is11hSafe = sim.alphaSafeInner === 0;
      if (a.alphaRole === "bigCircle") {
        return is11hSafe ? { x: -68, y: -212 } : { x: 68, y: -212 };
      }
      if (a.alphaRole === "lightning") {
        // 3x 電 on LEFT of the single safe pentagon (facing center)
        const idx = sim.actors.filter((x) => x.alphaRole === "lightning").indexOf(a);
        const spots: Vec2[] = is11hSafe
          ? [
              { x: 26, y: 218 },
              { x: 68, y: 206 },
              { x: 38, y: 166 },
            ]
          : [
              { x: -140, y: 170 },
              { x: -100, y: 192 },
              { x: -128, y: 214 },
            ];
        return spots[idx % 3];
      }
      // 集團罪 + 3 無點名 on RIGHT of the single safe pentagon (facing center)
      const group = sim.actors.filter((x) => x.alphaRole === "share" || x.alphaRole === "none");
      const idx = group.indexOf(a);
      const offsets: Vec2[] = is11hSafe
        ? [
            { x: 122, y: 181 },
            { x: 124, y: 184 },
            { x: 120, y: 182 },
            { x: 122, y: 185 },
          ]
        : [
            { x: -40, y: 202 },
            { x: -38, y: 205 },
            { x: -42, y: 204 },
            { x: -40, y: 207 },
          ];
      return offsets[idx % 4];
    };

    const getBetaStartTarget = (a: Actor, sim: SimState): Vec2 => {
      switch (a.betaRole) {
        case "bigLight": return { x: 0, y: -240 };       // A outer edge
        case "bigDark": return { x: 240, y: 0 };         // B outer edge
        case "smallLight": {
          const idx = sim.actors.filter((x) => x.betaRole === "smallLight").indexOf(a);
          const spots: Vec2[] = [{ x: 113, y: -60 }, { x: 105, y: -55 }, { x: 124, y: -52 }];
          return spots[idx % 3];                       // NE inner marker (2)
        }
        case "smallDarkNear": return { x: 116, y: -116 }; // NE inner marker (2) aligned to push away from B -> A
        case "smallDarkFar": return { x: 116, y: 116 };   // SE inner marker (3) aligned to push away from B -> C
        case "smallDarkNone": return { x: 186, y: 0 };    // Directly left (West) of 大暗 to push away from B -> D
        default: return { x: a.startX, y: a.startY };
      }
    };

    const getBetaDonutCenter = (clone: "B" | "C" | "D"): Vec2 => {
      if (clone === "B") return { x: 242, y: 0 };
      if (clone === "C") return { x: 0, y: 242 };
      return { x: -242, y: 0 };
    };

/*TEA2D_START*/(window as any).__TEA2D_BRIDGE__={
 read:()=>({state:simRef.current,demo:demoRef.current,started:startedRef.current}),
       coach:()=>{
        const s=simRef.current,p=s.actors.find(a=>a.isPlayer)!;
        const light=p.betaRole==="bigLight"||p.betaRole==="smallLight";
        const north=light||p.betaRole==="smallDarkNear";
        const bait=north?{x:0,y:-235}:p.betaRole==="bigDark"?{x:240,y:0}:p.betaRole==="smallDarkFar"?{x:0,y:240}:{x:-240,y:0};
        const c=s.betaJumpCenters[s.betaDonutClone]??getBetaDonutCenter(s.betaDonutClone);
        const [a,b]=EXA_ROUTE[s.exaPattern];
        return {fw:getFwStandTarget(p,s.actors),stack:{x:0,y:s.fwNorth.includes(p.slot)?-165:165},
          spread:getGuidanceSpreadTarget(p.slot),alpha:getAlphaSafeTarget(p,s),beta:getBetaStartTarget(p,s),bait,
          betaStack:{x:0,y:light?-145:145},donut:moveToward(c.x,c.y,0,0,26),
          exaFrom:EXA_TILES[a],exaTo:EXA_TILES[b],prison:s.cages[(p.prisonOrder??8)-1]??{x:0,y:-95}}
      },

 arena:()=>canvasRef.current,
 clear:()=>{keysRef.current.clear();pointerTargetRef.current=null;pointerDownRef.current=false;},
 };
 /*TEA2D_END*/    const stepSimulation = (dt: number) => {
      const sim = simRef.current;
      const player = sim.actors.find((a) => a.isPlayer);
      if (!player) return;

      const prevPx = player.x;
      const prevPy = player.y;

      if (startedRef.current && !sim.running && sim.outcome === "playing") return;/*TEA2D_START*/if(startedRef.current&&sim.running&&sim.outcome==="playing"&&(window as any).__TEA2D__?.before())return;/*TEA2D_END*/
      if (jumpTimerRef.current > 0) {
        jumpTimerRef.current = Math.max(0, jumpTimerRef.current - dt);
      }
      if (sprintTimerRef.current > 0) {
        sprintTimerRef.current = Math.max(0, sprintTimerRef.current - dt);
      }
      if (sprintCdRef.current > 0) {
        sprintCdRef.current = Math.max(0, sprintCdRef.current - dt);
      }

      if (startedRef.current && sim.running && sim.outcome === "playing") {
        sim.simTime += dt;
        const t = sim.simTime;

        // Check if player input is locked (Forced March or Jailed)
        const playerMarchLocked =
          (sim.moduleId === "finalWord" &&
            sim.fwMarchActive &&
            (player.fwRole === "smallLight" || player.fwRole === "smallDark")) ||
          (sim.moduleId === "finalWord" &&
            sim.fwMarchActive &&
            (player.fwRole === "bigLight" || player.fwRole === "bigDark")) ||
          (sim.moduleId === "beta" && sim.betaMarchActive) ||
          (sim.moduleId === "prison" && Boolean(player.jailed));

        if (!playerMarchLocked && !demoRef.current) {
          const moveSpeed = sprintTimerRef.current > 0 ? SPRINT_SPEED : BASE_SPEED;
          let dx = 0;
          let dy = 0;
          if (keysRef.current.has("up")) dy -= 1;
          if (keysRef.current.has("down")) dy += 1;
          if (keysRef.current.has("left")) dx -= 1;
          if (keysRef.current.has("right")) dx += 1;

          if (dx !== 0 || dy !== 0) {
            const len = Math.hypot(dx, dy);
            const next = clampToArena(
              player.x + (dx / len) * moveSpeed * dt,
              player.y + (dy / len) * moveSpeed * dt,
              10
            );
            player.x = next.x;
            player.y = next.y;
          } else if (pointerTargetRef.current) {
            const pt = pointerTargetRef.current;
            const d = Math.hypot(pt.x - player.x, pt.y - player.y);
            if (d <= 4) {
              player.x = pt.x;
              player.y = pt.y;
              if (!pointerDownRef.current) pointerTargetRef.current = null;
            } else {
              const next = moveToward(player.x, player.y, pt.x, pt.y, moveSpeed * dt);
              player.x = next.x;
              player.y = next.y;
            }
          }
        }

        // Snapshot voluntary input before scripted forced motion, on the resolving frame.
        motionRef.current.actualSpeed = Math.hypot(player.x-prevPx,player.y-prevPy) / Math.max(dt,0.001);
        motionRef.current.isJumping = jumpTimerRef.current > 0;
        if (motionRef.current.actualSpeed > 5) player.facing = Math.atan2(player.y-prevPy, player.x-prevPx);
        // === MODULE 1: FINAL WORD + STILLNESS/MOTION ===
        if (sim.moduleId === "finalWord") {
          if (t < 4.0) {
            sim.phase = "開場預讀條（終審判決）";
            sim.castName = "終審判決";
            sim.castProgress = t / 4.0;
            sim.castRemaining = 4.0 - t;
            sim.castKind = "normal";
          } else {
            if (!sim.fwBuffAssigned) {
              sim.fwBuffAssigned = true;
              addLog(sim, "終審判決點名完成！你的 Buff：" + getFwRoleLabel(player.fwRole), "warn");
              setFlash(sim, "已點名：" + getFwRoleLabel(player.fwRole), "info", 2.2);
            }

            // AI runs to exact video positions (and respects 1st sword!)
            const inSword1Danger = t >= 9.1 && t <= 10.1;
            const inSword2Danger = t >= 19.1 && t <= 20.1;
            const aiShouldFreeze =
              (inSword1Danger && sim.fwSword1 === "stillness") ||
              (inSword2Danger && sim.fwSword2 === "stillness");

            if (t < 13.0) {
              sim.phase = "9 秒倒數就位（大光 A / 大暗 C / 小光小暗 C 北側）";
              if (t >= 6.0 && t < 10.0) {
                sim.castName = sim.fwSword1 === "motion" ? "行動命令（動！）" : "靜止命令（停手不動！）";
                sim.castProgress = (t - 6.0) / 4.0;
                sim.castRemaining = 10.0 - t;
                sim.castKind = sim.fwSword1;
              } else {
                sim.castName = "終審強制移動倒數";
                sim.castProgress = (t - 4.0) / 9.0;
                sim.castRemaining = Math.max(0, 13.0 - t);
                sim.castKind = "danger";
              }

              sim.actors.forEach((a) => {
                if ((a.isPlayer && !demoRef.current) || aiShouldFreeze) return;
                const tgt = getFwStandTarget(a, sim.actors);
                const next = moveToward(a.x, a.y, tgt.x, tgt.y, BASE_SPEED * dt);
                a.x = next.x;
                a.y = next.y;
                if (inSword1Danger && sim.fwSword1 === "motion") {
                  a.x += Math.sin(t * 25 + a.id) * 1.2;
                }
              });

              if (t >= 10.0 && !sim.fwSword1Done) {
                sim.fwSword1Done = true;
                evaluateSword(sim, sim.fwSword1, "第一次動靜劍");
              }
            } else if (t < 17.0) {
              // Forced March (4s)
              sim.phase = "強制移動中！（小光朝大光拉近 / 小暗背對大暗推開）";
              sim.castName = "強制移動";
              sim.castProgress = (t - 13.0) / 4;
              sim.castRemaining = 17.0 - t;
              sim.castKind = "danger";
              sim.fwMarchActive = true;
              if(t>=16){sim.castName=sim.fwSword2==="motion"?"行動命令（動！）":"靜止命令（停手不動！）";sim.castProgress=(t-16)/4;sim.castRemaining=20-t;sim.castKind=sim.fwSword2;}

              const bigLight = sim.actors.find((a) => a.fwRole === "bigLight");
              const bigDark = sim.actors.find((a) => a.fwRole === "bigDark");

              if (!sim.fwMarchStarted && bigLight && bigDark) {
                sim.fwMarchStarted = true;
                addLog(sim, "9 秒倒數歸零！觸發強制移動（4 秒）", "warn");
                if (player.fwRole === "bigLight" && Math.hypot(player.x, player.y + 242) > 115) {
                  failSim(sim, "大光未站 A 點", "大光必須在強制移動前站在 A（北側貼邊）！");
                  return;
                }
                if (player.fwRole === "bigDark" && Math.hypot(player.x, player.y - 240) > 85) {
                  failSim(sim, "大暗未站 C 點", "大暗必須在強制移動前站在 C（南側正中）！");
                  return;
                }

                sim.actors.forEach((a) => {
                  if (a.fwRole === "smallLight") {
                    const vx = bigLight.x - a.x;
                    const vy = bigLight.y - a.y;
                    const len = Math.hypot(vx, vy) || 1;
                    a.marchDirX = vx / len;
                    a.marchDirY = vy / len;
                    a.marchDist = 250; // Fixed Forced March distance; Sprint affects voluntary travel only.
                  } else if (a.fwRole === "smallDark") {
                    const vx = a.x - bigDark.x;
                    const vy = a.y - bigDark.y;
                    const len = Math.hypot(vx, vy) || 1;
                    a.marchDirX = vx / len;
                    a.marchDirY = vy / len;
                    a.marchDist = 245;
                  }
                });
              }

              // Physically march ALL 3 smallLight and ALL 3 smallDark every frame!
              sim.actors.forEach((a) => {
                if (a.fwRole === "smallLight" || a.fwRole === "smallDark") {
                  const step = (a.marchDist / 4) * dt;
                  a.x += a.marchDirX * step;
                  a.y += a.marchDirY * step;
                }
              });

              // Live fail checks during march for player
              if (bigLight) {
                if (sim.actors.some(a=>a.fwRole==="smallLight" && Math.hypot(a.x-bigLight.x,a.y-bigLight.y)<34)) {
                  failSim(sim, "小光撞上大光！", "小光起始距離太近，強制移動時與大光相撞即死！");
                  return;
                }
              }
              if (bigDark) {
                if (sim.actors.some(a=>a.fwRole==="smallDark" && Math.hypot(a.x,a.y)>ARENA_R-6)) {
                  failSim(sim, "小暗撞牆即死！", "小暗必須站在大暗正北側，否則會被推向場外死亡線！");
                  return;
                }
                if (sim.actors.some(a=>a.fwRole==="smallDark" && Math.hypot(a.x-bigDark.x,a.y-bigDark.y)>455)) {
                  failSim(sim, "小暗拉斷連線！", "小暗距離大暗過遠，請先靠近大暗北側再承受推開！");
                  return;
                }
              }
            } else {
              sim.fwMarchActive = false;
              if (!sim.fwMarchChecked) {
                sim.fwMarchChecked = true;
                addLog(sim, "強制移動安全通過！準備第二次動靜劍。", "ok");
              }

              if (t < 20.0) {
                sim.phase = "第二次動靜劍";
                if (t >= 16.0) {
                  sim.castName = sim.fwSword2 === "motion" ? "行動命令（動！）" : "靜止命令（停手不動！）";
                  sim.castProgress = (t - 16.0) / 4.0;
                  sim.castRemaining = 20.0 - t;
                  sim.castKind = sim.fwSword2;
                } else {
                  sim.castName = "準備第二次動靜劍";
                  sim.castProgress = 0;
                  sim.castRemaining = 0;
                  sim.castKind = "normal";
                }
                sim.actors.forEach((a) => {
                  if ((a.isPlayer && !demoRef.current) || aiShouldFreeze) return;
                  const next = moveToward(a.x, a.y, a.startX, a.startY, BASE_SPEED * 0.7 * dt);
                  a.x = next.x;
                  a.y = next.y;
                });
              } else {
                if (!sim.fwSword2Done) {
                  sim.fwSword2Done = true;
                  if (!evaluateSword(sim, sim.fwSword2, "第二次動靜劍")) return;
                }

                // 制導: Spread (H1 fixed center, TN North / DPS South) & 4/4 Stack (A = TH, C = DD)
                const g1 = sim.fwGuidanceOrder[0];
                const g2 = sim.fwGuidanceOrder[1];
                const validateGuidance = (kind: "spread" | "stack"): boolean => {
                  if (kind === "spread") {
                    const assigned = getGuidanceSpreadTarget(player.slot);
                    if (Math.hypot(player.x - assigned.x, player.y - assigned.y) > (player.slot === "H1" ? 28 : 42)) {
                      failSim(
                        sim,
                        player.slot === "H1" ? "制導分散：H1 未回到中央！" : "未到本站打法的職能分散位！",
                        "本站練習指定 H1 場中、各職能分開；實戰以隊伍安排為準。"
                      );
                      return false;
                    }
                    const tooClose=sim.actors.some(a=>sim.actors.some(b=>a!==b&&Math.hypot(a.x-b.x,a.y-b.y)<48));
                    if (tooClose) {
                      failSim(sim, "制導分散重疊！", "與隊友距離過近，請拉開分散距離（H1 站場中、TN 北 / DPS 南）。");
                      return false;
                    }
                    addLog(sim, "制導 8 人分散安全通過 ✓", "ok");
                    return true;
                  } else {
                    const playerIsTh = sim.fwNorth.includes(player.slot);
                    const targetY = playerIsTh ? -165 : 165;
                    const wrongY = playerIsTh ? 165 : -165;
                    const centers=sim.actors.filter(a=>sim.fwStackMarkers.includes(a.slot));
                    if(centers.length!==2 || centers.some(c=>sim.actors.filter(a=>Math.hypot(a.x-c.x,a.y-c.y)<=58).length!==4) || sim.actors.some(a=>centers.filter(c=>Math.hypot(a.x-c.x,a.y-c.y)<=58).length!==1)){
                      failSim(sim,"制導 44 分攤失敗！","兩個隨機點名各需四人，範圍不可重疊。");return false;
                    }
                    addLog(sim, "制導 44 分攤安全通過 ✓", "ok");
                    return true;
                  }
                };
                if (t < 23.5) {
                  sim.phase = g1 === "spread"
                    ? "制導 1：8 人分散（H1 場中 / TN 北 / DPS 南）"
                    : "制導 1：44 分攤（看兩個玩家標記）";
                  sim.castName = g1 === "spread" ? "制導：8人分散" : "制導：44分攤（兩個玩家標記）";
                  sim.castProgress = (t - 20.0) / 3.5;
                  sim.castRemaining = 23.5 - t;
                  sim.castKind = "normal";
                  sim.actors.forEach((a) => {
                    if (a.isPlayer && !demoRef.current) return;
                    const tgt = g1 === "spread"
                      ? getGuidanceSpreadTarget(a.slot)
                      : { x: 0, y: sim.fwNorth.includes(a.slot) ? -165 : 165 };
                    const next = moveToward(a.x, a.y, tgt.x, tgt.y, BASE_SPEED * 1.15 * dt);
                    a.x = next.x;
                    a.y = next.y;
                  });
                } else if (t < 27.0) {
                  if (!sim.fwGuidance1Done) {
                    sim.fwGuidance1Done = true;
                    if (!validateGuidance(g1)) return;
                  }
                  sim.phase = g2 === "spread"
                    ? "制導 2：8 人分散（H1 場中 / TN 北 / DPS 南）"
                    : "制導 2：44 分攤（看兩個玩家標記）";
                  sim.castName = g2 === "spread" ? "制導：8人分散" : "制導：44分攤（兩個玩家標記）";
                  sim.castProgress = (t - 23.5) / 3.5;
                  sim.castRemaining = 27.0 - t;
                  sim.castKind = "normal";
                  sim.actors.forEach((a) => {
                    if (a.isPlayer && !demoRef.current) return;
                    const tgt = g2 === "spread"
                      ? getGuidanceSpreadTarget(a.slot)
                      : { x: 0, y: sim.fwNorth.includes(a.slot) ? -165 : 165 };
                    const next = moveToward(a.x, a.y, tgt.x, tgt.y, BASE_SPEED * 1.15 * dt);
                    a.x = next.x;
                    a.y = next.y;
                  });
                } else {
                  if (!sim.fwGuidance2Done) {
                    sim.fwGuidance2Done = true;
                    if (!validateGuidance(g2)) return;
                    clearSim(sim, "終審判決 + 動靜劍 通關！", "強制移動、兩次動靜劍與制導全部處理正確！");
                  }
                }
              }
            }
          }
        }

        // === MODULE 2: FATE CALIBRATION ALPHA ===
        // Practice pacing (not encounter seconds):
        // 0-2.5s Cast -> 2.5-15.5s Observation (1st sword 3.5-6.5, debuff aura 6.5-10.5, 2nd sword 10.5-13.5, north clones 11.5+)
        // 15.5-23.5s Walk/Positioning (8.0s total; 1st Sword cast bar 19.5-23.5s) -> 23.5s 1st Sword resolves
        // 23.5–26.0s: assigned debuff placement resolves before the second sword.
        // 26.0–29.0s: second sword telegraph; sword and Sacrament resolve together.
        if (sim.moduleId === "alpha") {
          if (t < 2.5) {
            sim.phase = "讀條：未來觀測 α";
            sim.castName = "未來觀測 α";
            sim.castProgress = t / 2.5;
            sim.castRemaining = 2.5 - t;
            sim.castKind = "normal";
          } else if (t < 15.5) {
            sim.phase =
              t < 6.5
                ? "觀測階段（1/3）：記住第 1 次動靜劍"
                : t < 10.5
                ? "觀測階段（2/3）：看自己分身的光環（大圈 / 電 / 集團罪 / 無）"
                : "觀測階段（3/3）：記住第 2 次動靜劍 + A 側發光安全分身";
            sim.castName = "未來觀測 α（觀測記憶中）";
            sim.castProgress = (t - 2.5) / 13.0;
            sim.castRemaining = 15.5 - t;
            sim.castKind = "normal";
          } else {
            const is11hSafe = sim.alphaSafeInner === 0;
            const pentLabel = is11hSafe ? "右下 SE 五邊形" : "左下 SW 五邊形";
            if (t < 19.5) {
              sim.phase = "走位緩衝期：前往安全區就位（" + pentLabel + "：左 3 電 / 右分攤）";
              sim.castName = "準備第 1 劍（走位中）";
              sim.castProgress = (t - 15.5) / 4.0;
              sim.castRemaining = 23.5 - t;
              sim.castKind = "normal";
            } else if (t < 23.5) {
              sim.phase = "執行階段：處理第 1 次動靜劍（" + pentLabel + "就位）";
              sim.castName = sim.alphaSword1 === "motion" ? "一測 第 1 劍：行動命令" : "一測 第 1 劍：靜止命令";
              sim.castProgress = (t - 19.5) / 4.0;
              sim.castRemaining = 23.5 - t;
              sim.castKind = sim.alphaSword1;
            } else if (t < 26.0) {
              sim.phase = "罪罰即將結算（第 1 劍後、第 2 劍前）";
              sim.castName = "罪罰結算";
              sim.castProgress = (t - 23.5) / 2.5;
              sim.castRemaining = 26.0 - t;
              sim.castKind = "danger";
            } else {
              sim.phase = "執行階段：第 2 次動靜劍與十字聖禮";
              sim.castName = sim.alphaSword2 === "motion" ? "一測 第 2 劍：行動命令" : "一測 第 2 劍：靜止命令";
              sim.castProgress = Math.min(1, (t - 26.0) / 3.0);
              sim.castRemaining = Math.max(0, 29.0 - t);
              sim.castKind = sim.alphaSword2;
            }

            const aiFreeze =
              (t >= 22.5 && t <= 23.6 && sim.alphaSword1 === "stillness") ||
              (t >= 28.0 && t <= 29.1 && sim.alphaSword2 === "stillness");

            sim.actors.forEach((a) => {
              if ((a.isPlayer && !demoRef.current) || aiFreeze) return;
              const tgt = getAlphaSafeTarget(a, sim);
              const next = moveToward(a.x, a.y, tgt.x, tgt.y, BASE_SPEED * 1.05 * dt);
              a.x = next.x;
              a.y = next.y;
            });

            // 1. Resolve 1st Sword at 23.5s
            if (t >= 23.5 && !sim.alphaSword1Done) {
              sim.alphaSword1Done = true;
              if (!evaluateSword(sim, sim.alphaSword1, "一測第 1 劍")) return;
            }

            // 2. Resolve the assigned debuff positions before the second sword.
            if (t >= 26.0 && !sim.alphaDebuffsDone) {
              sim.alphaDebuffsDone = true;
              const bigTarget = is11hSafe ? { x: -68, y: -212 } : { x: 68, y: -212 };
              if (player.alphaRole === "bigCircle") {
                if (Math.hypot(player.x - bigTarget.x, player.y - bigTarget.y) > 55 ||
                    Math.hypot(player.x, player.y) > ARENA_R - 20) {
                  failSim(sim, "大圈站位錯誤！", "大圈去 A 側安全分身前的小安全區中央，不要貼場邊。");
                  return;
                }
              } else if (player.alphaRole === "lightning") {
                const inSafeLeft = is11hSafe
                  ? player.x > 0 && player.x < 98 && player.y > 105
                  : player.x < -72 && player.y > 105;
                if (!inSafeLeft) {
                  failSim(
                    sim,
                    "電（加重罪）站位錯誤！",
                    "3 名電點名必須前往 " + pentLabel + " 的左側（面對場中）微散！"
                  );
                  return;
                }
              } else {
                // share or none -> RIGHT side of single safe pentagon
                const grpCenter = is11hSafe ? { x: 120, y: 185 } : { x: -40, y: 205 };
                // A wide group radius overlaps the separately designated lightning side.
                const onStackSide = is11hSafe ? player.x >= 98 : player.x >= -72 && player.x < 0;
                const partners = sim.actors.filter(a => !a.isPlayer && (a.alphaRole === "share" || a.alphaRole === "none"));
                const together = partners.length === 3 && partners.every(a => Math.hypot(a.x - player.x, a.y - player.y) <= 48);
                if (!onStackSide || !together || Math.hypot(player.x - grpCenter.x, player.y - grpCenter.y) > 52) {
                  failSim(
                    sim,
                    "未進安全區右側分攤！",
                    "集團罪與 3 名無點名需在 " + pentLabel + " 的右側（面對場中）集合分攤！"
                  );
                  return;
                }
              }
              const big = sim.actors.find(a => a.alphaRole === "bigCircle")!;
              const share = sim.actors.find(a => a.alphaRole === "share")!;
              const nearby = (a: Actor, b: Actor, r: number) => Math.hypot(a.x-b.x,a.y-b.y) <= r;
              if (sim.actors.some(a => a !== big && nearby(a,big,235))) {
                failSim(sim,"名譽罪波及隊友！","大圈必須與全隊隔離。"); return;
              }
              if (sim.actors.filter(a => nearby(a,share,48)).length !== 4) {
                failSim(sim,"集團罪分攤人數錯誤！","集團罪需要四人，且不可波及電點名。"); return;
              }
              addLog(sim, "罪罰通過 ✓ 留在雷射安全區，準備第 2 劍！", "ok");
              setFlash(sim, "罪罰通過 ✓ 準備第 2 劍與十字聖禮", "ok", 1.8);
            }

            // 3. Sword and Sacrament resolve together. Both checks must pass.
            if (t >= 29.0 && !sim.alphaSword2Done) {
              sim.alphaSword2Done = true;
              if (!evaluateSword(sim, sim.alphaSword2, "一測第 2 劍")) return;
              const hitLaser = ALPHA_CLONES.some((c) => {
                if (c.innerIndex === sim.alphaSafeInner) return false;
                return sim.actors.some(a=>hitByCrossLaser(a.x,a.y,c.x,c.y,c.angle));
              });
              if (hitLaser) {
                failSim(
                  sim,
                  "命中十字聖禮雷射！",
                  "請站進安全區：大圈站安全分身前，其餘 7 人全進安全分身對面的 " + pentLabel + "！"
                );
                return;
              }
              sim.alphaResolved = true;
              clearSim(sim, "未來觀測 α（一測）通關！", "第 1 劍、罪罰、第 2 劍與十字聖禮全部處理正確！");
            }
          }
        }

        // === MODULE 3: FATE CALIBRATION BETA ===
        // Exact real-order staging:
        // 0-2.5s Cast
        // 2.5-9.5s Stage 1 Observation: Big Light(A)/Dark(B) stationary, Small Light/Dark move -> tethers appear (6.0-9.5s)
        // 9.5-12.5s Stage 2 A Clone Green Orbs (2 big orbs = 4/4, many small = 8-spread w/ H1 center)
        // 12.5-19.0s Stage 3 B/C/D Chariot (鋼鐵) + Dynamo (月環) telegraphs + Move to Forced March starting spots
        // 19.0-23.0s Stage 4 Forced March (real pull toward Big Light / push away from Big Dark!)
        // 23.0-28.2s Stage 5 A 5-man Share + B/C/D 3 Super Jumps
        // 28.2-32.4s Stage 6 Resolve 4/4 Stack (Light A / Dark C) or 8-man Spread (H1 fixed center)
        // 32.4-37.3s Stage 7 (V5: 5.2s to reach donut) Sprint into B/C/D Dynamo safe circle -> Clear!
        if (sim.moduleId === "beta") {
          if (t < 2.5) {
            sim.phase = "讀條：未來觀測 β";
            sim.castName = "未來觀測 β";
            sim.castProgress = t / 2.5;
            sim.castRemaining = 2.5 - t;
            sim.castKind = "normal";
          } else if (t < 9.5) {
            sim.phase =
              t < 6.0
                ? "① 觀測階段：大光(A)/大暗(B) 場邊不動、小光(頭光)/小暗移動"
                : "① 觀測階段：辨識長線 / 短線 / 無點名連線";
            sim.castName = "未來觀測 β（光暗與連線觀測）";
            sim.castProgress = (t - 2.5) / 7.0;
            sim.castRemaining = 9.5 - t;
            sim.castKind = "normal";
          } else if (t < 12.5) {
            sim.phase = "② 觀測結束 → A 點分身綠球預告（" + (sim.betaIsShare ? "2 大綠球 = 4/4 光上暗下" : "多小綠球 = 8 人分散・H1場中") + "）";
            sim.castName = sim.betaIsShare ? "A 分身：2 大綠球（4/4 分攤）" : "A 分身：多小綠球（8 人分散）";
            sim.castProgress = (t - 9.5) / 3.0;
            sim.castRemaining = 12.5 - t;
            sim.castKind = "normal";
          } else if (t < 19.0) {
            sim.phase = "③ B/C/D 鋼鐵＋月環預告 → 就位準備強制移動（大光A / 大暗B / 小光+近線2 / 遠線3 / 無線B左）";
            sim.castName = "二測強制移動倒數（月環：" + sim.betaDonutClone + " 點）";
            sim.castProgress = (t - 12.5) / 6.5;
            sim.castRemaining = 19.0 - t;
            sim.castKind = "danger";
            sim.actors.forEach((a) => {
              if (a.isPlayer && !demoRef.current) return;
              const tgt = getBetaStartTarget(a, sim);
              const next = moveToward(a.x, a.y, tgt.x, tgt.y, BASE_SPEED * 1.15 * dt);
              a.x = next.x;
              a.y = next.y;
            });
          } else if (t < 23.0) {
            sim.phase = "④ 強制移動中！（小光吸向大光A / 小暗背離大暗B → A 5人分攤、B/C/D 誘餌）";
            sim.castName = "二測強制移動";
            sim.castProgress = (t - 19.0) / 4;
            sim.castRemaining = 23.0 - t;
            sim.castKind = "danger";
            sim.betaMarchActive = true;

            if (!sim.betaMarchStarted) {
              sim.betaMarchStarted = true;
              addLog(sim, "觸發二測強制移動！（小光拉向大光 / 小暗推離大暗）", "warn");
              const bigLight = sim.actors.find((x) => x.betaRole === "bigLight");
              const bigDark = sim.actors.find((x) => x.betaRole === "bigDark");
              const blPos = bigLight ? { x: bigLight.x, y: bigLight.y } : { x: 0, y: -240 };
              const bdPos = bigDark ? { x: bigDark.x, y: bigDark.y } : { x: 240, y: 0 };

              pointerTargetRef.current = null;
              if(Math.hypot(blPos.x,blPos.y+240)>35 || Math.hypot(bdPos.x-240,bdPos.y)>35){
                failSim(sim,"光暗親位置錯誤！","大光北、大暗東貼外周。");return;
              }
              sim.actors.forEach(a => {
                if (a.betaRole === "bigLight" || a.betaRole === "bigDark") return;
                const light = a.betaRole === "smallLight";
                const anchor = light ? blPos : bdPos;
                const dx = light ? anchor.x-a.x : a.x-anchor.x;
                const dy = light ? anchor.y-a.y : a.y-anchor.y;
                const len = Math.hypot(dx,dy);
                if (len < 1) { failSim(sim,"親斥方向重合！","不能站在判決親身上。"); return; }
                a.marchDirX = dx/len; a.marchDirY = dy/len; a.marchDist = 180;
              });
            }
            const bigLight = sim.actors.find(a=>a.betaRole==="bigLight")!;
            const bigDark = sim.actors.find(a=>a.betaRole==="bigDark")!;
            for (const a of sim.actors) {
              if (a.betaRole === "bigLight" || a.betaRole === "bigDark") continue;
              const step = a.marchDist / 4 * dt;
              a.x += a.marchDirX * step; a.y += a.marchDirY * step;
              if (Math.hypot(a.x,a.y) > ARENA_R || (a.betaRole==="smallLight" && Math.hypot(a.x-bigLight.x,a.y-bigLight.y)<18) ||
                (a.betaRole!=="smallLight" && Math.hypot(a.x-bigDark.x,a.y-bigDark.y)>455)) {
                failSim(sim,"強制移動親斥失敗！",a.slot+" 撞親／場外或離暗親過遠。"); return;
              }
            }
          } else if (t < 28.2) {
            sim.betaMarchActive = false;
            const needA = (a: Actor) => a.betaRole==="bigLight" || a.betaRole==="smallLight" || a.betaRole==="smallDarkNear";
            const bait = (a: Actor): Vec2 => needA(a) ? {x:0,y:-235} : a.betaRole==="bigDark" ? {x:240,y:0} : a.betaRole==="smallDarkFar" ? {x:0,y:240} : {x:-240,y:0};
            sim.phase = t<27.2 ? "⑤ 靠外周：A 側 5 人分攤／遠近線判定" : "⑤ B/C/D 三次超級跳";
            sim.castName = t<27.2 ? "遠近線與集團罪" : "超級跳";
            sim.castRemaining = (t<27.2?27.2:28.2)-t;
            sim.castProgress = Math.max(0,1-sim.castRemaining/(t<27.2?4.2:1));
            sim.castKind = "danger";
            for (const a of sim.actors) {
              if (a.isPlayer && !demoRef.current) continue;
              const dest=bait(a), next=moveToward(a.x,a.y,dest.x,dest.y,BASE_SPEED*dt);
              a.x=next.x;a.y=next.y;
            }
            if(t>=27.2 && !sim.betaFiveShareDone) {
              sim.betaFiveShareDone=true;
              for(const kind of ["near","far"] as const) {
                const [a,b]=sim.actors.filter(a=>a.betaTether===kind);
                const d=Math.hypot(a.x-b.x,a.y-b.y);
                if(kind==="near"?d>54:d<350){ failSim(sim,"遠近線判定失敗！",kind==="near"?"近線需靠攏":"遠線需拉開");return; }
              }
              if(sim.actors.some(a=>needA(a) && Math.hypot(a.x,a.y+235)>65)){ failSim(sim,"集團罪站位錯誤！","魚子醬打法：大光、3 小光與近線小暗在 A 側集合。");return; }
              if(!validBetaFiveStack(sim.actors)){ failSim(sim,"集團罪分攤失敗！","以無線小光（集團罪點名）實際位置為圓心；大光、3 小光及近線小暗均需在圈內，其他三名小暗組須在圈外。");return; }
              addLog(sim,"五人分攤與遠近線通過 ✓","ok");
            }
          } else if (t < 32.4) {
            if(!sim.betaJumpsDone){
              sim.betaJumpsDone=true;
              const origins={B:{x:-195,y:-170},C:{x:0,y:-260},D:{x:195,y:-170}};
              const hits=new Map<Actor,number>();
              for(const cid of ["B","C","D"] as const){
                const o=origins[cid];
                const target=sim.actors.reduce((f,a)=>Math.hypot(a.x-o.x,a.y-o.y)>Math.hypot(f.x-o.x,f.y-o.y)?a:f);
                sim.betaJumpCenters[cid]={x:target.x,y:target.y};
                for(const a of sim.actors.filter(a=>Math.hypot(a.x-target.x,a.y-target.y)<82))hits.set(a,(hits.get(a)||0)+1);
              }
              if([...hits].some(([a,n])=>n>1||["bigLight","smallLight","smallDarkNear"].includes(a.betaRole||"")) || hits.size!==3){
                failSim(sim,"超級跳誘導失敗！","分身選擇距離最遠的人；重複跳或波及北側分攤會致死。");return;
              }
              addLog(sim,"超級跳通過 ✓","ok");
            }

            sim.phase = sim.betaIsShare
              ? "⑥ 北分身結算：4/4 分攤（光上 A / 暗下 C）"
              : "⑥ 北分身結算：8 人分散（H1 固定場中 / TN 北 / DPS 南）";
            sim.castName = sim.betaIsShare ? "4/4 分攤（光上暗下）" : "8 人分散（H1 場中）";
            sim.castProgress = (t - 28.2) / 4.2;
            sim.castRemaining = 32.4 - t;
            sim.castKind = "normal";
            sim.actors.forEach((a) => {
              if (a.isPlayer && !demoRef.current) return;
              const isLight = a.betaRole === "bigLight" || a.betaRole === "smallLight";
              const tgt = sim.betaIsShare
                ? isLight ? { x: 0, y: -145 } : { x: 0, y: 145 }
                : getGuidanceSpreadTarget(a.slot);
              const next = moveToward(a.x, a.y, tgt.x, tgt.y, BASE_SPEED * 1.15 * dt);
              a.x = next.x;
              a.y = next.y;
            });
            if (t >= 32.3 && !sim.betaSpreadShareDone) {
              sim.betaSpreadShareDone = true;
              const isLight = player.betaRole === "bigLight" || player.betaRole === "smallLight";
              if (sim.betaIsShare) {
                const targetY = isLight ? -145 : 145;
                if (Math.hypot(player.x, player.y - targetY) > 58) {
                  failSim(
                    sim,
                    "4/4 分攤站位錯誤！",
                    isLight ? "光組（大光+3小光）應在 A 側偏中央分攤！" : "暗組（大暗+3小暗）應在 C 側偏中央分攤！"
                  );
                  return;
                }
                if(!validBetaSplitStack(sim.actors)) {
                  failSim(sim,"4/4 分攤人數錯誤！","兩個圈分別以大光、大暗的實際位置為圓心；每人必須只在自己的四人圈內。");return;
                }
              } else {
                // This drill uses the stated Fish/Taiwan spread assignment, not arbitrary empty space.
                const assigned = getGuidanceSpreadTarget(player.slot);
                if (Math.hypot(player.x - assigned.x, player.y - assigned.y) > (player.slot === "H1" ? 28 : 42)) {
                  failSim(
                    sim,
                    player.slot === "H1" ? "H1 未回到分散中央！" : "未到本站打法的職能分散位！",
                    "多人分散不能重疊；本練習也會檢查 H1 場中及各職能約定位置。"
                  );
                  return;
                }
                const overlap=sim.actors.some(a=>sim.actors.some(b=>a!==b&&Math.hypot(a.x-b.x,a.y-b.y)<46));
                if (overlap) {
                  failSim(sim, "8 人分散重疊！", "多顆小綠球為 8 人分散（H1 固定站場中 (0,0)），請與隊友拉開距離！");
                  return;
                }
              }
              addLog(sim, (sim.betaIsShare ? "4/4 分攤" : "8 人分散") + "安全通過 ✓ 立刻衝進月環安全區！", "ok");
            }
          } else {
            const donutCenter = sim.betaJumpCenters[sim.betaDonutClone] ?? getBetaDonutCenter(sim.betaDonutClone);
            sim.phase = "⑦ 鋼鐵＋月環結算：立刻衝進 " + sim.betaDonutClone + " 點月環分身安全圈！";
            sim.castName = "月環安全圈（" + sim.betaDonutClone + " 點）";
            sim.castProgress = Math.min(1, (t - 32.4) / 4.9);
            sim.castRemaining = Math.max(0, 37.3 - t);
            sim.castKind = "danger";
            sim.actors.forEach((a) => {
              if (a.isPlayer && !demoRef.current) return;
              const tgt = moveToward(donutCenter.x, donutCenter.y, 0, 0, 26);
              const next = moveToward(a.x, a.y, tgt.x, tgt.y, SPRINT_SPEED * 0.92 * dt);
              a.x = next.x;
              a.y = next.y;
            });
            if (t >= 37.3 && !sim.betaDonutDone) {
              sim.betaDonutDone = true;
              if (sim.actors.some(a=>Math.hypot(a.x-donutCenter.x,a.y-donutCenter.y)>84 || (["B","C","D"] as const).some(c=>c!==sim.betaDonutClone&&Math.hypot(a.x-(sim.betaJumpCenters[c]??getBetaDonutCenter(c)).x,a.y-(sim.betaJumpCenters[c]??getBetaDonutCenter(c)).y)<=82))) {
                failSim(sim, "命中鋼鐵/月環 AoE！", "請在結算前衝進 " + sim.betaDonutClone + " 點月環分身腳下安全圓內！");
                return;
              }
              clearSim(sim, "未來觀測 β（二測）通關！", "已完成強制位移落點、分攤／分散與月環的單人站位練習。");
            }
          }
        }

        // === MODULE 4: EXATRINES (3 fixed groups, six permutations 地火) ===
        if (sim.moduleId === "exatrines") {
          const t = sim.simTime - sim.exaRoundStart;
          const waves = EXA_WAVES[sim.exaPattern];
          const checkWaveHit = (tileIds: string[]): boolean =>
            tileIds.some((tid) => {
              const tile = EXA_TILES[tid];
              return Math.hypot(player.x - tile.x, player.y - tile.y) < tile.r;
            });

          const [fromId, toId] = EXA_ROUTE[sim.exaPattern];
          const from = EXA_TILES[fromId];
          const to = EXA_TILES[toId];
          const placedAt = (point: Vec2) => Math.hypot(player.x - point.x, player.y - point.y) <= 58;
          const getAiExaTarget = (a: Actor): Vec2 => {
            const ox = ((a.id % 3) - 1) * 12;
            const oy = (Math.floor(a.id / 3) - 1) * 12;
            if(sim.exaRounds===2 && sim.exaRound===1 && t>=EXA_W1+14 && t<EXA_W1+25) return a.slot==="MT"?{x:0,y:-145}:{x:ox,y:75+oy};
            if (t >= EXA_W3 + 0.1) return { x: ox, y: oy };
            const spot = t < EXA_W1 + 0.1 ? from : to;
            return { x: spot.x + ox * 0.2, y: spot.y + oy * 0.2 };
          };

          if (sim.exaWave1Done && !sim.exaWave3Done &&
              distToSegment(player.x, player.y, from.x, from.y, to.x, to.y) > 58) {
            failSim(sim, "離開 3 穿 1 練習路線！", "留在原位到第一波炸完，再直線穿進炸過的指定位置；不要繞到場邊。");
            return;
          }

          sim.actors.forEach((a) => {
            if (a.isPlayer && !demoRef.current) return;
            const tgt = getAiExaTarget(a);
            const next = moveToward(a.x, a.y, tgt.x, tgt.y, SPRINT_SPEED * 0.85 * dt);
            a.x = next.x;
            a.y = next.y;
          });

          if (t < 3.0) {
            sim.phase = "藍光預覽（" + getExaPatternLabel(sim.exaPattern, true) + "）";
            sim.castName = "神聖大審判（藍光預覽）";
            sim.castProgress = t / 3.0;
            sim.castRemaining = 3.0 - t;
            sim.castKind = "normal";
          } else if (t < EXA_W3 + 0.3) {
            const nextWaveTime = !sim.exaWave1Done ? EXA_W1 : !sim.exaWave2Done ? EXA_W2 : EXA_W3;
            const waveNum = !sim.exaWave1Done ? 1 : !sim.exaWave2Done ? 2 : 3;
            sim.phase = "地火第 " + waveNum + " 波判定中（3 穿 1 躲避）";
            sim.castName = "神聖大審判 第 " + waveNum + " 波";
            sim.castProgress = Math.max(0, Math.min(1, 1 - (nextWaveTime - t) / EXA_WAVE_INTERVAL));
            sim.castRemaining = Math.max(0, nextWaveTime - t);
            sim.castKind = "danger";

            if (t >= EXA_W1 && !sim.exaWave1Done) {
              sim.exaWave1Done = true;
              if (checkWaveHit(waves[0])) {
                failSim(sim, "命中第 1 波地火！", "請先站進第 3 波區域，等第 1 波光柱炸完再穿進去！");
                return;
              }
              if (!placedAt(from)) {
                failSim(sim, "未站到第三波練習起點！", "這是 3 穿 1 練習：第一波結算時應在預告的第三波指定位置，而非場邊空隙。");
                return;
              }
              addLog(sim, showHintsRef.current ? "第 1 波地火安全！立刻穿進第 1 波位置！" : "第 1 波地火安全！", "ok");
              setFlash(sim, showHintsRef.current ? "第 1 波炸完！立刻穿進去！" : "第 1 波地火炸裂", "ok", 1.5);
            }
            if (t >= EXA_W2 && !sim.exaWave2Done) {
              sim.exaWave2Done = true;
              if (checkWaveHit(waves[1])) {
                failSim(sim, "命中第 2 波地火！", "第 1 波炸完後需即時穿進安全區，避免留在第 2 波範圍！");
                return;
              }
              if (!placedAt(to)) {
                failSim(sim, "未穿進已炸過的第一波位置！", "第一波炸完後要直線穿進指定安全點；沒移動不算練完 3 穿 1。");
                return;
              }
              addLog(sim, "第 2 波地火安全！", "ok");
            }
            if (t >= EXA_W3 && !sim.exaWave3Done) {
              sim.exaWave3Done = true;
              if (checkWaveHit(waves[2])) {
                failSim(sim, "命中第 3 波地火！", "請確認已在第 1 波炸完後穿進第 1 波安全區！");
                return;
              }
              if (!placedAt(to)) {
                failSim(sim, "太早離開第一波安全點！", "等第三波炸完才離開第一波落點，回中央集合。");
                return;
              }
              addLog(sim, "第 3 波地火安全！立刻回中央集合吃株連！", "ok");
            }
          } else {
            if (!sim.exaStackDone) {
              sim.phase = "株連（8 人紫色分攤）：回場地中央集合！";
              sim.castName = "株連（8 人分攤）";
              sim.castProgress = Math.min(1, (t - EXA_W3) / 3.0);
              sim.castRemaining = Math.max(0, EXA_W3 + 3.0 - t);
              sim.castKind = "danger";
            } else {
              sim.phase = sim.exaRound===2?"第二輪株連結束":"加重誅罰：MT 承受坦克死刑（演出）";
              sim.castName = sim.exaRound===2?"結算":"加重誅罰（MT 死刑）";
              sim.castProgress = Math.min(1, (t - (EXA_W3 + 3.0)) / 1.4);
              sim.castRemaining = Math.max(0, EXA_W3 + 4.4 - t);
              sim.castKind = "danger";
            }
            if (t >= EXA_W3 + 3.0 && !sim.exaStackDone) {
              sim.exaStackDone = true;
              if (Math.hypot(player.x, player.y) > 92) {
                failSim(sim, "未進株連分攤！", "三波地火結束後請立刻回中央集合分攤株連！");
                return;
              }
              addLog(sim, sim.exaRound===2?"第二輪株連分攤成功 ✓":"株連分攤成功 ✓ 接著 MT 承受加重誅罰！", "ok");
            }
            if (t >= EXA_W3 + 4.4 && sim.exaStackDone) {
              if (sim.exaRounds===2 && sim.exaRound===1) {
                // Real log: first-to-first wave gap 45.5s. The tank hits are visual only.
                const tankTimes=[EXA_W1+18.3,EXA_W1+19.4,EXA_W1+20.5,EXA_W1+24.4];
                if(t<EXA_W1+15.2){sim.phase="第一輪株連完成・等候第三次死刑";sim.castName="加重誅罰（準備）";sim.castRemaining=EXA_W1+15.2-t;}
                else if(t<tankTimes[3]){
                  sim.phase="第三次死刑：MT 無敵接加重誅罰三連與誅罰（演出）";
                  sim.castName=t<tankTimes[2]?"加重誅罰（三連）":"誅罰";
                  sim.castRemaining=Math.max(0,tankTimes[3]-t);
                } else {sim.phase="第二輪神聖大審判準備";sim.castName="神聖大審判";sim.castRemaining=Math.max(0,45.5-t);}
                for(let i=sim.exaTankHits;i<tankTimes.length&&t>=tankTimes[i];i++){
                  sim.exaTankHits=i+1;
                  addLog(sim,i===3?"誅罰（MT 死刑演出）":"加重誅罰 第 "+(i+1)+" 段（演出）","info");
                }
                if(t>=45.5) {
                  const patterns:ExaPattern[]=["A","A_mirror","B","C","B_mirror","C_mirror"];
                  sim.exaRound=2;sim.exaRoundStart+=45.5;
                  sim.exaPattern=patterns[Math.floor(Math.random()*patterns.length)];
                  sim.exaWave1Done=false;sim.exaWave2Done=false;sim.exaWave3Done=false;sim.exaStackDone=false;
                  sim.castProgress=0;sim.castRemaining=EXA_W1;sim.castKind="normal";
                  addLog(sim,"第二輪神聖大審判！重新觀察預告順序。","warn");
                }
              } else {
                clearSim(sim, "神聖大審判（3 穿 1 地火 + 株連）通關！", sim.exaRounds===2?"兩輪地火與株連走位完成（死刑為演出）。":"完美穿過三波地火並完成株連分攤！");
              }
            }
          }
        }

        // === MODULE 5: TEMPORAL PRISON ===
        if (sim.moduleId === "prison") {
          sim.castName = "時間牢獄（狂暴讀條）";
          sim.castProgress = Math.min(1, t / 39.0);
          sim.castRemaining = Math.max(0, 39.0 - t);
          sim.castKind = "danger";

          const activeCage = sim.cages.find((c) => t >= c.spawnTime && !c.locked);
          sim.phase = activeCage
            ? "第 " + activeCage.index + " 牢籠生成中（" + "外圈順時針" + "）"
            : t < 3.0
            ? "準備依順位進入 7 個外圈金色牢籠（A、B 之間 1:30 起順時針，每 45° 一座）"
            : "等待最後時間靜止結算";

          // AI enters its assigned cage on time
          sim.actors.forEach((a) => {
            if ((a.isPlayer && !demoRef.current) || a.jailed) return;
            const ord = a.prisonOrder || 8;
            if (ord <= 7) {
              const cage = sim.cages[ord - 1];
              if (t >= cage.spawnTime - 1.2) {
                const next = moveToward(a.x, a.y, cage.x, cage.y, BASE_SPEED * 1.15 * dt);
                a.x = next.x;
                a.y = next.y;
              } else {
                // Stay slightly outside waiting
                const next = moveToward(a.x, a.y, a.startX * 0.7, a.startY * 0.7, BASE_SPEED * 0.6 * dt);
                a.x = next.x;
                a.y = next.y;
              }
            } else {
              // 8th player stays outside attacking boss (away from center Cage 7!)
              const next = moveToward(a.x, a.y, 0, -95, BASE_SPEED * dt);
              a.x = next.x;
              a.y = next.y;
            }
          });

          // Lock cages every 4.0s
          for (const cage of sim.cages) {
            if (!cage.locked && t >= cage.lockTime) {
              cage.locked = true;
              const inside = sim.actors.filter(
                (a) => !a.jailed && Math.hypot(a.x - cage.x, a.y - cage.y) <= 40
              );
              if (inside.length === 0) {
                cage.failed = true;
                failSim(sim, "第 " + cage.index + " 牢籠空籠！團滅", "必須有剛好 1 名玩家站進金色牢籠內！");
                return;
              }
              if (inside.length > 1) {
                cage.failed = true;
                failSim(
                  sim,
                  "第 " + cage.index + " 牢籠兩人同籠！團滅",
                  "同籠成員：" + inside.map((x) => x.slot).join(" + ") + "，請嚴格遵守順位！"
                );
                return;
              }
              const occ = inside[0];
              occ.jailed = true;
              occ.jailedCage = cage.index;
              occ.x = cage.x;
              occ.y = cage.y;
              cage.occupantSlot = occ.slot;
              addLog(sim, "第 " + cage.index + " 牢籠鎖定 ✓（" + occ.slot + " 進入金色水晶靜止）", "ok");
              if (occ.isPlayer) {
                setFlash(sim, "已成功進入第 " + cage.index + " 牢籠！", "ok", 2.0);
              }
            }
          }

          if (t >= 37.3 && t < 38.6) {
            sim.prisonTimeStopFlash = 1 - (t - 37.3) / 1.3;
          } else {
            sim.prisonTimeStopFlash = 0;
          }

          if (sim.cages.every(c=>c.locked) && t >= 38.6) {
            clearSim(sim, "時間牢獄 通關！", "7 個金色牢籠都由一人進入；這裡只驗收站位，不驗證團隊能否在狂暴前擊殺。");
          }
        }
      }

      // === UPDATE MUTABLE MOTION REF EVERY RAF ===
      if(Math.hypot(player.x-prevPx,player.y-prevPy)>0.1) player.facing=Math.atan2(player.y-prevPy,player.x-prevPx);
      const actualSpeed = Math.hypot(player.x - prevPx, player.y - prevPy) / Math.max(dt, 0.001);
      const isKeyHeld = keysRef.current.size > 0;
      const isJumping = jumpTimerRef.current > 0;
      if (actualSpeed > 5 || isKeyHeld || isJumping) {
        motionRef.current.lastMovedAt = sim.simTime;
      }
      motionRef.current.actualSpeed = actualSpeed;
      motionRef.current.isKeyHeld = isKeyHeld;
      motionRef.current.isJumping = isJumping;
    };

    const drawArena = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const sim = simRef.current;
      const t = sim.moduleId==="exatrines" ? sim.simTime-sim.exaRoundStart : sim.simTime;
      const player = sim.actors.find((a) => a.isPlayer);

      ctx.save();
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

      // Background
      const bgGrad = ctx.createRadialGradient(CX, CY, 30, CX, CY, 330);
      bgGrad.addColorStop(0, "#2c2218");
      bgGrad.addColorStop(0.75, "#1d1812");
      bgGrad.addColorStop(1, "#1d1812");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

      if (sim.moduleId === "prison" && sim.prisonTimeStopFlash > 0) {
        ctx.filter = "saturate(" + Math.max(0.2, 1 - sim.prisonTimeStopFlash * 0.8).toFixed(2) + ")";
      }

      ctx.translate(CX, CY);

      // Outer death wall + arena floor
      ctx.beginPath();
      ctx.arc(0, 0, ARENA_R, 0, Math.PI * 2);
      ctx.fillStyle = "#694c31";
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#f3eee2";
      ctx.stroke();

      ctx.save();
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8;ctx.beginPath();
        ctx.moveTo(Math.cos(a-.045)*ARENA_R,Math.sin(a-.045)*ARENA_R);
        ctx.lineTo(Math.cos(a+.045)*ARENA_R,Math.sin(a+.045)*ARENA_R);
        ctx.lineTo(Math.cos(a)*ARENA_R*.89,Math.sin(a)*ARENA_R*.89);
        ctx.closePath();ctx.fillStyle="#8f7651";ctx.fill();
      }
      for(const r of [.87,.81,.74,.56]) {ctx.beginPath();ctx.arc(0,0,ARENA_R*r,0,Math.PI*2);ctx.lineWidth=2;ctx.strokeStyle="rgba(22,13,6,.75)";ctx.stroke();}
      ctx.restore();
      // Floor pattern: 7-gear hexagon in every module
      ctx.save();
      Object.values(GEAR_TILES).forEach((tile) => {
        ctx.beginPath();
        ctx.arc(tile.x, tile.y, tile.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(226, 185, 79, 0.045)";
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = "rgba(226, 185, 79, 0.28)";
        ctx.stroke();

        // Inner gear ring
        ctx.beginPath();
        ctx.arc(tile.x, tile.y, tile.r * 0.68, 0, Math.PI * 2);
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(226, 185, 79, 0.14)";
        ctx.stroke();
      });
      // Outer connecting ring
      ctx.beginPath();
      ctx.arc(0, 0, 168, 0, Math.PI * 2);
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = "rgba(226, 185, 79, 0.18)";
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Waymarks (A/B/C/D outer cardinals + 1/2/3/4 inner intercardinals)
      WAYMARKS.forEach((w) => {
        ctx.save();
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.inner ? 13 : 15, 0, Math.PI * 2);
        ctx.fillStyle = w.color + "28";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = w.color;
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 13px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(w.label, w.x, w.y + 0.5);
        ctx.restore();
      });

      // === MODULE-SPECIFIC FLOOR TELEGRAPHS ===
      if (sim.moduleId === "finalWord") {
        // Boss at center
        ctx.beginPath();
        ctx.arc(0, 0, 32, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(234, 179, 8, 0.2)";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#eab308";
        ctx.stroke();
        ctx.fillStyle = "#fde68a";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("完美亞歷山大", 0, 0);

        // Hints for standing positions during 9s countdown
        if (showHintsRef.current && sim.fwBuffAssigned && t < 13.0 && player) {
          const tgt = getFwStandTarget(player, sim.actors);
          ctx.save();
          ctx.beginPath();
          ctx.arc(tgt.x, tgt.y, 26, 0, Math.PI * 2);
          ctx.strokeStyle = "#4ade80";
          ctx.setLineDash([5, 4]);
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.fillStyle = "rgba(74, 222, 128, 0.12)";
          ctx.fill();
          ctx.restore();
        }

        // Bright pull/push arrows during Forced March (13.0 - 17.0s)
        if (sim.fwMarchActive) {
          const bigLight = sim.actors.find((a) => a.fwRole === "bigLight");
          const bigDark = sim.actors.find((a) => a.fwRole === "bigDark");
          sim.actors.forEach((a) => {
            if (a.fwRole === "smallLight" && bigLight) {
              ctx.save();
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(a.x + a.marchDirX * 42, a.y + a.marchDirY * 42);
              ctx.strokeStyle = "#facc15";
              ctx.lineWidth = 3;
              ctx.stroke();
              ctx.restore();
            } else if (a.fwRole === "smallDark" && bigDark) {
              ctx.save();
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(a.x + a.marchDirX * 42, a.y + a.marchDirY * 42);
              ctx.strokeStyle = "#c084fc";
              ctx.lineWidth = 3;
              ctx.stroke();
              ctx.restore();
            }
          });
        }

        // Guidance visuals & player hints (8-man spread w/ H1 center; 4/4 stack A=TH / C=DD)
        if (t >= 20.0 && t < 27.0) {
          const isStack = (t < 23.5 ? sim.fwGuidanceOrder[0] : sim.fwGuidanceOrder[1]) === "stack";
          if (isStack) {
            const stackSpots = [
              { y: -165, label: "A點 "+sim.fwNorth.join("/"), isTh: true },
              { y: 165, label: "C點 "+SLOTS.filter(a=>!sim.fwNorth.includes(a)).join("/"), isTh: false },
            ];
            stackSpots.forEach((sp) => {
              const isMine = player ? sim.fwNorth.includes(player.slot) === sp.isTh : false;
              ctx.save();
              ctx.beginPath();
              ctx.arc(0, sp.y, 76, 0, Math.PI * 2);
              ctx.fillStyle = isMine && showHintsRef.current ? "rgba(74, 222, 128, 0.18)" : "rgba(251, 191, 36, 0.12)";
              ctx.fill();
              ctx.strokeStyle = isMine && showHintsRef.current ? "#4ade80" : "#fbbf24";
              ctx.lineWidth = isMine && showHintsRef.current ? 2.8 : 2;
              if (isMine && showHintsRef.current) ctx.setLineDash([6, 4]);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.fillStyle = isMine && showHintsRef.current ? "#bbf7d0" : "#fde68a";
              ctx.font = "bold 12px sans-serif";
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              if (showHintsRef.current) ctx.fillText(sp.label, 0, sp.y + (sp.isTh ? -88 : 88));
              ctx.restore();
            });
          } else if (showHintsRef.current && player) {
            const tgt = getGuidanceSpreadTarget(player.slot);
            ctx.save();
            ctx.beginPath();
            ctx.arc(tgt.x, tgt.y, 26, 0, Math.PI * 2);
            ctx.strokeStyle = "#4ade80";
            ctx.setLineDash([5, 4]);
            ctx.lineWidth = 2.4;
            ctx.stroke();
            ctx.fillStyle = "rgba(74, 222, 128, 0.14)";
            ctx.fill();
            ctx.setLineDash([]);
            ctx.fillStyle = "#bbf7d0";
            ctx.font = "bold 11px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(player.slot === "H1" ? "H1 固定場中" : player.slot + " 分散點", tgt.x, tgt.y - 34);
            ctx.restore();
          }
        }
      }

      // V5: real in-game style 制導 telegraphs — ALWAYS drawn (hints ON or OFF)
      if (sim.moduleId === "finalWord" && sim.outcome === "playing" && t >= 20.0 && t < 27.0) {
        const gStack = (t < 23.5 ? sim.fwGuidanceOrder[0] : sim.fwGuidanceOrder[1]) === "stack";
        const pulse = 0.5 + 0.5 * Math.sin(t * 7);
        ctx.save();
        if (!gStack) {
          // 8-man spread: pulsing violet/pink rings around every player
          sim.actors.forEach((a) => {
            const rr = 20 + pulse * 9;
            ctx.beginPath();
            ctx.arc(a.x, a.y, rr, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(236, 72, 153, " + (0.75 + pulse * 0.25).toFixed(3) + ")";
            ctx.lineWidth = 3.2;
            ctx.shadowColor = "#f0abfc";
            ctx.shadowBlur = 12;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(a.x, a.y, rr + 7, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(192, 132, 252, " + (0.35 + pulse * 0.35).toFixed(3) + ")";
            ctx.lineWidth = 1.8;
            ctx.stroke();
            // outward spread ticks
            for (let k = 0; k < 4; k++) {
              const ang = Math.PI / 4 + (k * Math.PI) / 2;
              ctx.beginPath();
              ctx.moveTo(a.x + Math.cos(ang) * (rr + 3), a.y + Math.sin(ang) * (rr + 3));
              ctx.lineTo(a.x + Math.cos(ang) * (rr + 12 + pulse * 4), a.y + Math.sin(ang) * (rr + 12 + pulse * 4));
              ctx.strokeStyle = "#f5d0fe";
              ctx.lineWidth = 2.4;
              ctx.stroke();
            }
          });
          // burst cue around the boss (center): expanding pink shockwave + outward rays
          ctx.shadowBlur = 18;
          for (let k = 0; k < 3; k++) {
            const ph = ((t * 0.9) + k / 3) % 1;
            ctx.beginPath();
            ctx.arc(0, 0, 30 + ph * 70, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(244, 114, 182, " + ((1 - ph) * 0.85).toFixed(3) + ")";
            ctx.lineWidth = 4;
            ctx.stroke();
          }
          ctx.shadowBlur = 0;
          for (let k = 0; k < 12; k++) {
            const ang = (k * Math.PI) / 6 + t * 0.4;
            const r0 = 36 + pulse * 6;
            const r1 = 62 + pulse * 12;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
            ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
            ctx.strokeStyle = "rgba(250, 204, 255, 0.9)";
            ctx.lineWidth = 3;
            ctx.stroke();
          }
        } else {
          // 4/4 stack: glowing golden/orange rings + inward-pointing arrows at A (TH) and C (DD)
          sim.actors.filter(a=>sim.fwStackMarkers.includes(a.slot)).map(a=>({x:a.x,y:a.y,dir:a.y<0?1:-1})).forEach((sp) => {
            ctx.save();
            ctx.shadowColor = "#fbbf24";
            ctx.shadowBlur = 18 + pulse * 10;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, 58, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(251, 146, 60, " + (0.16 + pulse * 0.12).toFixed(3) + ")";
            ctx.fill();
            ctx.strokeStyle = "#fbbf24";
            ctx.lineWidth = 4;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, 76 + 8 + pulse * 8, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(253, 186, 116, " + (0.8 - pulse * 0.4).toFixed(3) + ")";
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.shadowBlur = 0;
            // 4 inward arrows around the anchor, tips pointing toward the stack center
            for (let k = 0; k < 4; k++) {
              const ang = (k * Math.PI) / 2 + Math.PI / 4;
              const ux = Math.cos(ang), uy = Math.sin(ang);
              const tipR = 26 + pulse * 6;      // tip close to center
              const tailR = 70 + pulse * 6;
              const tx = sp.x + ux * tipR, ty = sp.y + uy * tipR;
              const bx = sp.x + ux * tailR, by = sp.y + uy * tailR;
              ctx.beginPath();
              ctx.moveTo(bx, by);
              ctx.lineTo(tx, ty);
              ctx.strokeStyle = "#fdba74";
              ctx.lineWidth = 5;
              ctx.stroke();
              // arrow head
              const px = -uy, py = ux;
              ctx.beginPath();
              ctx.moveTo(sp.x + ux * (tipR - 12), sp.y + uy * (tipR - 12));
              ctx.lineTo(tx + px * 9, ty + py * 9);
              ctx.lineTo(tx - px * 9, ty - py * 9);
              ctx.closePath();
              ctx.fillStyle = "#fef08a";
              ctx.fill();
            }
            // stack marker core
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, 9 + pulse * 3, 0, Math.PI * 2);
            ctx.fillStyle = "#fde047";
            ctx.fill();
            ctx.restore();
          });
        }
        ctx.restore();
      }

      if (sim.moduleId === "alpha") {
        const is11hSafe = sim.alphaSafeInner === 0;
        // 4 Perfect Alexander Clones along North arc (appear at t >= 11.5s)
        if (t >= 11.5) {
          ALPHA_CLONES.forEach((c) => {
            const isSafe = c.innerIndex === sim.alphaSafeInner;
            ctx.save();
            if (isSafe) {
              // V4: safe inner clone — pulsing golden/white halo + animated flapping golden wings
              const pulse = 0.5 + 0.5 * Math.sin(t * 4.2);
              const halo = ctx.createRadialGradient(c.x, c.y, 6, c.x, c.y, 58 + pulse * 10);
              halo.addColorStop(0, "rgba(255, 255, 255, " + (0.75 + pulse * 0.2).toFixed(3) + ")");
              halo.addColorStop(0.35, "rgba(253, 224, 71, " + (0.55 + pulse * 0.25).toFixed(3) + ")");
              halo.addColorStop(1, "rgba(250, 204, 21, 0)");
              ctx.beginPath();
              ctx.arc(c.x, c.y, 58 + pulse * 10, 0, Math.PI * 2);
              ctx.fillStyle = halo;
              ctx.fill();
              const flap = Math.sin(t * 7); // wing beat
              const lift = flap * 16;
              const spread = 1 + flap * 0.12;
              [-1, 1].forEach((side) => {
                ctx.beginPath();
                ctx.moveTo(c.x + side * 10, c.y - 2);
                ctx.bezierCurveTo(
                  c.x + side * 30 * spread, c.y - 34 - lift,
                  c.x + side * 62 * spread, c.y - 30 - lift * 1.4,
                  c.x + side * 74 * spread, c.y - 4 - lift * 1.6
                );
                ctx.bezierCurveTo(
                  c.x + side * 58 * spread, c.y + 2 - lift * 0.6,
                  c.x + side * 46 * spread, c.y + 14,
                  c.x + side * 34, c.y + 8
                );
                ctx.bezierCurveTo(
                  c.x + side * 26, c.y + 16,
                  c.x + side * 18, c.y + 12,
                  c.x + side * 10, c.y + 6
                );
                ctx.closePath();
                const wg = ctx.createLinearGradient(c.x, c.y - 30, c.x, c.y + 14);
                wg.addColorStop(0, "#fffbe6");
                wg.addColorStop(0.5, "#fde047");
                wg.addColorStop(1, "#f59e0b");
                ctx.fillStyle = wg;
                ctx.shadowColor = "#fde047";
                ctx.shadowBlur = 16;
                ctx.fill();
                ctx.shadowBlur = 0;
                ctx.lineWidth = 2;
                ctx.strokeStyle = "#ffffff";
                ctx.stroke();
                // feather lines
                ctx.lineWidth = 1.2;
                ctx.strokeStyle = "rgba(180, 83, 9, 0.7)";
                for (let k = 1; k <= 3; k++) {
                  ctx.beginPath();
                  ctx.moveTo(c.x + side * (12 + k * 4), c.y + 2);
                  ctx.lineTo(c.x + side * (26 + k * 13) * spread, c.y - 14 - lift * (0.6 + k * 0.25));
                  ctx.stroke();
                }
              });
              ctx.beginPath();
              ctx.arc(c.x, c.y, 17, 0, Math.PI * 2);
              ctx.fillStyle = "#fffbeb";
              ctx.fill();
              ctx.lineWidth = 3.5;
              ctx.strokeStyle = "#facc15";
              ctx.stroke();
              if (showHintsRef.current) {
                ctx.fillStyle = "#fef08a";
                ctx.font = "bold 11px sans-serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText("安全分身", c.x, c.y + 34);
              }
            } else {
              // V4: laser clones — dark metallic steel body + subtle charging red/orange cross reticle
              const charge = Math.max(0, Math.min(1, (t - 23.5) / 2.5));
              const body = ctx.createRadialGradient(c.x - 5, c.y - 6, 2, c.x, c.y, 19);
              body.addColorStop(0, "#64748b");
              body.addColorStop(0.6, "#334155");
              body.addColorStop(1, "#0f172a");
              ctx.beginPath();
              ctx.arc(c.x, c.y, 18, 0, Math.PI * 2);
              ctx.fillStyle = body;
              ctx.fill();
              ctx.lineWidth = 2;
              ctx.strokeStyle = "#475569";
              ctx.stroke();
              // dark steel "shoulders" (folded, no wings)
              ctx.fillStyle = "#1e293b";
              [-1, 1].forEach((side) => {
                ctx.beginPath();
                ctx.moveTo(c.x + side * 14, c.y - 6);
                ctx.lineTo(c.x + side * 30, c.y + 4);
                ctx.lineTo(c.x + side * 16, c.y + 10);
                ctx.closePath();
                ctx.fill();
              });
              const flick = 0.55 + 0.35 * Math.sin(t * 9);
              ctx.save();
              ctx.translate(c.x, c.y);
              ctx.rotate(c.angle);
              ctx.globalAlpha = 0.35 + flick * 0.4 + charge * 0.25;
              ctx.strokeStyle = charge > 0.5 ? "#f97316" : "#ef4444";
              ctx.lineWidth = 1.8 + charge * 1.6;
              const rr = 26 + charge * 4;
              ctx.beginPath();
              ctx.moveTo(-rr, 0); ctx.lineTo(rr, 0);
              ctx.moveTo(0, -rr); ctx.lineTo(0, rr);
              ctx.stroke();
              ctx.beginPath();
              ctx.arc(0, 0, 9, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
              if (showHintsRef.current) {
                ctx.fillStyle = "#94a3b8";
                ctx.font = "bold 10px sans-serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText("分身", c.x, c.y + 34);
              }
            }

            // Cross lasers resolve with the second sword at 29.0s.
            if (!isSafe && t >= 27.4 && t <= 29.6) {
              const len = 560;
              [c.angle, c.angle + Math.PI / 2].forEach((ang) => {
                ctx.beginPath();
                ctx.moveTo(c.x - Math.cos(ang) * len, c.y - Math.sin(ang) * len);
                ctx.lineTo(c.x + Math.cos(ang) * len, c.y + Math.sin(ang) * len);
                ctx.lineWidth = 68;
                ctx.strokeStyle = t >= 28.85 ? "rgba(248, 113, 113, 0.62)" : "rgba(248, 113, 113, 0.32)";
                ctx.stroke();
              });
            }
            ctx.restore();
          });
        }

        // Observation: all 8 shadows through punishments, then only Defamation and three unmarked survive the second sword.
        if (t >= 2.5 && t < 13.5 && player) {
          const shadowPos=(a:Actor):Vec2=>({x:Math.cos(a.id*Math.PI/4+t*.8)*140,y:Math.sin(a.id*Math.PI/4+t*.8)*140});
          const visibleActors=sim.actors.filter(a=>t<10.5||a.alphaRole==="bigCircle"||a.alphaRole==="none");
          const ownAlive=visibleActors.includes(player);
          const {x:sx,y:sy}=shadowPos(player);
          for(const a of visibleActors.filter(a=>!a.isPlayer)){
            const pos=shadowPos(a);ctx.save();
            ctx.beginPath();ctx.arc(pos.x,pos.y,12,0,Math.PI*2);ctx.fillStyle="rgba(250,204,21,.32)";ctx.fill();
            ctx.strokeStyle="#fde047";ctx.stroke();
            if(t>=6.5&&t<10.5&&a.alphaRole!=="none"){
              ctx.beginPath();ctx.arc(pos.x,pos.y-18,a.alphaRole==="bigCircle"?12:7,0,Math.PI*2);
              ctx.fillStyle=a.alphaRole==="bigCircle"?"#c084fc":a.alphaRole==="lightning"?"#fde047":"#93c5fd";ctx.fill();
            }
            ctx.fillStyle="#fff";ctx.font="10px sans-serif";ctx.textAlign="center";ctx.fillText(a.slot,pos.x,pos.y+18);ctx.restore();
          }

          if(ownAlive){
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(player.x, player.y);
          ctx.lineTo(sx, sy);
          ctx.strokeStyle = "#86efac";
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.stroke();
          ctx.restore();

          ctx.save();
          ctx.beginPath();
          ctx.arc(sx, sy, 16, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(250, 204, 21, 0.32)";
          ctx.fill();
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = "#fef9c3";
          ctx.font = "bold 10px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          if (showHintsRef.current) ctx.fillText("你的分身", sx, sy + 30);
          ctx.restore();
          }

          // 1st Sword Cue (3.5 - 6.5s) & 2nd Sword Cue (10.5 - 13.5s): large crisp sword icon above the shadow
          const activeSword: SwordKind | null =
            t >= 3.5 && t < 6.5 ? sim.alphaSword1 : t >= 10.5 && t < 13.5 ? sim.alphaSword2 : null;
          if (activeSword) for(const a of visibleActors) {
            const {x:sx,y:sy}=shadowPos(a);
            // Match the observed white motion / dark-purple stillness blade cues; keep distinct silhouettes.
            const ix = sx;
            const iy = sy - 66;
            const isMotion = activeSword === "motion";
            ctx.save();
            const glow = ctx.createRadialGradient(ix, iy, 4, ix, iy, 46);
            glow.addColorStop(0, isMotion ? "rgba(255, 249, 219, 0.88)" : "rgba(157, 92, 211, 0.82)");
            glow.addColorStop(1, "rgba(0, 0, 0, 0)");
            ctx.beginPath();
            ctx.arc(ix, iy, 46, 0, Math.PI * 2);
            ctx.fillStyle = glow;
            ctx.fill();
            ctx.beginPath();
            ctx.arc(ix, iy, 32, 0, Math.PI * 2);
            ctx.fillStyle = isMotion ? "rgba(88, 78, 51, 0.94)" : "rgba(33, 16, 54, 0.95)";
            ctx.fill();
            ctx.lineWidth = 3.5;
            ctx.strokeStyle = isMotion ? "#fff5d0" : "#a879d9";
            ctx.shadowColor = isMotion ? "#f8e7b0" : "#7e42b5";
            ctx.shadowBlur = 16;
            ctx.stroke();
            ctx.shadowBlur = 0;
            if (isMotion) {
              // outward motion wave arcs on both sides
              ctx.lineCap = "round";
              for (let k = 0; k < 3; k++) {
                const rr = 36 + k * 8 + (Math.sin(t * 8) + 1) * 2;
                ctx.lineWidth = 3 - k * 0.6;
                ctx.strokeStyle = "rgba(255, 249, 225, " + (0.95 - k * 0.25).toFixed(2) + ")";
                ctx.beginPath();
                ctx.arc(ix, iy, rr, -0.55, 0.55);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(ix, iy, rr, Math.PI - 0.55, Math.PI + 0.55);
                ctx.stroke();
              }
              // White-gold motion blade (point up)
              const sg = ctx.createLinearGradient(ix, iy - 24, ix, iy + 10);
              sg.addColorStop(0, "#ffffff");
              sg.addColorStop(0.35, "#fffceb");
              sg.addColorStop(1, "#f4e4b2");
              ctx.fillStyle = sg;
              ctx.beginPath();
              ctx.moveTo(ix, iy - 25);
              ctx.lineTo(ix + 6, iy - 15);
              ctx.lineTo(ix + 6, iy + 7);
              ctx.lineTo(ix - 6, iy + 7);
              ctx.lineTo(ix - 6, iy - 15);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = "#fbbf24";
              ctx.fillRect(ix - 14, iy + 7, 28, 4.5);
              ctx.fillStyle = "#fed7aa";
              ctx.fillRect(ix - 2.5, iy + 11.5, 5, 10);
            } else {
              // Dark-violet stillness blade with a contrasting stop ring
              ctx.lineWidth = 3;
              ctx.strokeStyle = "#c9a6ec";
              ctx.setLineDash([4, 3]);
              ctx.beginPath();
              ctx.arc(ix, iy, 26, 0, Math.PI * 2);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.strokeStyle = "rgba(195, 157, 235, 0.95)";
              ctx.lineWidth = 2;
              for (let k = 0; k < 6; k++) {
                const ang = (k / 6) * Math.PI * 2 + Math.PI / 6;
                const x1 = ix + Math.cos(ang) * 36, y1 = iy + Math.sin(ang) * 36;
                ctx.beginPath();
                ctx.moveTo(ix + Math.cos(ang) * 30, iy + Math.sin(ang) * 30);
                ctx.lineTo(x1, y1);
                ctx.moveTo(x1 - Math.cos(ang + 0.9) * 5, y1 - Math.sin(ang + 0.9) * 5);
                ctx.lineTo(x1, y1);
                ctx.lineTo(x1 - Math.cos(ang - 0.9) * 5, y1 - Math.sin(ang - 0.9) * 5);
                ctx.stroke();
              }
              const ig = ctx.createLinearGradient(ix, iy - 24, ix, iy + 10);
              ig.addColorStop(0, "#52346d");
              ig.addColorStop(0.4, "#41255b");
              ig.addColorStop(1, "#2a163d");
              ctx.fillStyle = ig;
              ctx.beginPath();
              ctx.moveTo(ix, iy - 25);
              ctx.lineTo(ix + 6, iy - 15);
              ctx.lineTo(ix + 6, iy + 7);
              ctx.lineTo(ix - 6, iy + 7);
              ctx.lineTo(ix - 6, iy - 15);
              ctx.closePath();
              ctx.fill();
              ctx.lineWidth = 1.5;
              ctx.strokeStyle = "#f0f9ff";
              ctx.stroke();
              ctx.fillStyle = "#7e42b5";
              ctx.fillRect(ix - 14, iy + 7, 28, 4.5);
              ctx.fillStyle = "#c9a6ec";
              ctx.fillRect(ix - 2.5, iy + 11.5, 5, 10);
            }
            ctx.restore();
            if (showHintsRef.current) {
              ctx.fillStyle = isMotion ? "#fdba74" : "#bae6fd";
              ctx.font = "bold 12px sans-serif";
              ctx.textAlign = "center";
              ctx.fillText(isMotion ? "白劍・動" : "紫黑劍・靜", sx + 58, iy);
            }
          }

          // Visual Debuff Auras on shadow (6.5 - 10.5s) — V4 larger & crisper
          if (t >= 6.5 && t < 10.5) {
            ctx.save();
            if (player.alphaRole === "bigCircle") {
              // huge purple gear ring
              const R = 78 + Math.sin(t * 8) * 6;
              ctx.beginPath();
              ctx.arc(sx, sy, R, 0, Math.PI * 2);
              ctx.fillStyle = "rgba(220, 38, 38, 0.20)";
              ctx.fill();
              ctx.lineWidth = 7;
              ctx.strokeStyle = "#f43f5e";
              ctx.shadowColor = "#a855f7";
              ctx.shadowBlur = 14;
              ctx.stroke();
              ctx.shadowBlur = 0;
              ctx.fillStyle = "#d8b4fe";
              const teeth = 14;
              for (let k = 0; k < teeth; k++) {
                const a0 = (k / teeth) * Math.PI * 2 + t * 0.8;
                ctx.save();
                ctx.translate(sx + Math.cos(a0) * (R + 6), sy + Math.sin(a0) * (R + 6));
                ctx.rotate(a0);
                ctx.fillRect(-5, -6, 10, 12);
                ctx.restore();
              }
              ctx.beginPath();
              ctx.arc(sx, sy, R - 12, 0, Math.PI * 2);
              ctx.lineWidth = 2.5;
              ctx.strokeStyle = "#f3e8ff";
              ctx.stroke();
            } else if (player.alphaRole === "lightning") {
              // bright yellow lightning bolt + overhead funnel
              ctx.save();
              ctx.shadowColor = "#fde047";
              ctx.shadowBlur = 16;
              ctx.beginPath();
              ctx.moveTo(sx - 30, sy - 78);
              ctx.lineTo(sx + 30, sy - 78);
              ctx.lineTo(sx + 6, sy - 40);
              ctx.lineTo(sx - 6, sy - 40);
              ctx.closePath();
              ctx.fillStyle = "rgba(253, 224, 71, 0.85)";
              ctx.fill();
              ctx.lineWidth = 2.5;
              ctx.strokeStyle = "#fffbeb";
              ctx.stroke();
              ctx.beginPath();
              ctx.moveTo(sx + 8, sy - 38);
              ctx.lineTo(sx - 18, sy - 4);
              ctx.lineTo(sx - 2, sy - 4);
              ctx.lineTo(sx - 12, sy + 30);
              ctx.lineTo(sx + 20, sy - 12);
              ctx.lineTo(sx + 3, sy - 12);
              ctx.lineTo(sx + 16, sy - 38);
              ctx.closePath();
              ctx.fillStyle = "#facc15";
              ctx.fill();
              ctx.lineWidth = 2.5;
              ctx.strokeStyle = "#ffffff";
              ctx.stroke();
              ctx.restore();
            } else if (player.alphaRole === "share") {
              // bright cyan/white dual spinning waist gears
              [-1, 1].forEach((side, gi) => {
                const gx = sx + side * 30;
                const gy = sy + 4;
                const rot = t * 3.2 * (gi === 0 ? 1 : -1);
                ctx.save();
                ctx.translate(gx, gy);
                ctx.rotate(rot);
                ctx.shadowColor = "#22d3ee";
                ctx.shadowBlur = 12;
                ctx.fillStyle = gi === 0 ? "#22d3ee" : "#f8fafc";
                for (let k = 0; k < 8; k++) {
                  ctx.save();
                  ctx.rotate((k / 8) * Math.PI * 2);
                  ctx.fillRect(-4, -25, 8, 10);
                  ctx.restore();
                }
                ctx.beginPath();
                ctx.arc(0, 0, 18, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
                ctx.beginPath();
                ctx.arc(0, 0, 8, 0, Math.PI * 2);
                ctx.fillStyle = "#0f172a";
                ctx.fill();
                ctx.lineWidth = 2;
                ctx.strokeStyle = "#ffffff";
                ctx.stroke();
                ctx.restore();
              });
              ctx.beginPath();
              ctx.ellipse(sx, sy + 4, 52, 16, 0, 0, Math.PI * 2);
              ctx.lineWidth = 2.5;
              ctx.strokeStyle = "rgba(165, 243, 252, 0.9)";
              ctx.stroke();
              // V6: bright cyan inward stack chevrons
              ctx.fillStyle = "#67e8f9";
              ctx.shadowColor = "#22d3ee";
              ctx.shadowBlur = 10;
              for (let k = 0; k < 4; k++) {
                const ang = (k / 4) * Math.PI * 2 + Math.PI / 4;
                const d = 70 - (Math.sin(t * 5) + 1) * 4;
                ctx.save();
                ctx.translate(sx + Math.cos(ang) * d, sy + Math.sin(ang) * d);
                ctx.rotate(ang + Math.PI);
                ctx.beginPath();
                ctx.moveTo(12, 0);
                ctx.lineTo(-6, -10);
                ctx.lineTo(-6, 10);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
              }
              ctx.shadowBlur = 0;
            } else {
              // 無點名: clean neutral aura
              ctx.beginPath();
              ctx.arc(sx, sy, 24, 0, Math.PI * 2);
              ctx.lineWidth = 2;
              ctx.strokeStyle = "rgba(226, 232, 240, 0.55)";
              ctx.stroke();
            }
            ctx.restore();
          }
        }

        // Execution hints for Alpha: single safe pentagon highlight + player target circle
        if (showHintsRef.current && t >= 15.5 && player) {
          // Highlight the single safe pentagon (SE if 11h safe, SW if 1h safe)
          const poly: Vec2[] = is11hSafe
            ? [
                { x: 16, y: 150 },
                { x: 120, y: 148 },
                { x: 152, y: 196 },
                { x: 86, y: 236 },
                { x: 16, y: 236 },
              ]
            : [
                { x: -16, y: 150 },
                { x: -120, y: 148 },
                { x: -158, y: 196 },
                { x: -96, y: 236 },
                { x: -16, y: 236 },
              ];
          ctx.save();
          ctx.beginPath();
          poly.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.closePath();
          ctx.fillStyle = "rgba(74, 222, 128, 0.08)";
          ctx.fill();
          ctx.strokeStyle = "rgba(74, 222, 128, 0.45)";
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "#86efac";
          ctx.font = "bold 10px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(
            is11hSafe ? "SE 安全區（左3電 / 右分攤）" : "SW 安全區（左3電 / 右分攤）",
            is11hSafe ? 82 : -84,
            140
          );

          const tgt = getAlphaSafeTarget(player, sim);
          ctx.beginPath();
          ctx.arc(tgt.x, tgt.y, 24, 0, Math.PI * 2);
          ctx.strokeStyle = "#4ade80";
          ctx.setLineDash([5, 4]);
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.fillStyle = "rgba(74, 222, 128, 0.14)";
          ctx.fill();
          ctx.restore();
        }
      }

      if (sim.moduleId === "beta") {
        // Stage 1: Observation cues (2.5 - 9.5s) — Big Light/Dark stationary at A/B, Small move -> Tethers at 6.0-9.5s
        if (t >= 2.5 && t < 9.5 && player) {
          const shadowPos=(a:Actor):Vec2 => a.betaRole==="bigLight"?{x:0,y:-215}:a.betaRole==="bigDark"?{x:215,y:0}:{
            x:Math.cos(t*1.4+a.id*Math.PI/4)*105,y:Math.sin(t*1.4+a.id*Math.PI/4)*105};
          const own=shadowPos(player);
          ctx.save();ctx.beginPath();ctx.moveTo(player.x,player.y);ctx.lineTo(own.x,own.y);
          ctx.strokeStyle="#86efac";ctx.lineWidth=2;ctx.setLineDash([5,4]);ctx.stroke();ctx.setLineDash([]);
          if(t>=6.0) for(const kind of ["near","far"] as const){
            const [a,b]=sim.actors.filter(a=>a.betaTether===kind);
            const pa=shadowPos(a),pb=shadowPos(b);
            ctx.beginPath();ctx.moveTo(pa.x,pa.y);ctx.lineTo(pb.x,pb.y);
            ctx.strokeStyle=kind==="near"?"#22c55e":"#93c5fd";ctx.lineWidth=3.2;ctx.stroke();
            if(kind==="far"){ctx.lineWidth=1;ctx.strokeStyle="#ffffff";ctx.setLineDash([4,4]);ctx.stroke();ctx.setLineDash([]);}
          }
          for(const a of sim.actors){
            const q=shadowPos(a); const light=a.betaRole==="bigLight"||a.betaRole==="smallLight";
            ctx.beginPath();ctx.arc(q.x,q.y,13,0,Math.PI*2);
            ctx.fillStyle=light?"rgba(250,204,21,.65)":"rgba(168,85,247,.65)";ctx.fill();
            ctx.strokeStyle=a.isPlayer?"#22d3ee":"#f3eee2";ctx.lineWidth=a.isPlayer?3:1.5;ctx.stroke();
            ctx.beginPath();ctx.arc(q.x,q.y-22,6,0,Math.PI*2);ctx.fillStyle=light?"#fef08a":"#c084fc";ctx.fill();
            ctx.fillStyle="#fff";ctx.font="bold 10px sans-serif";ctx.textAlign="center";
            ctx.fillText(a.slot,q.x,q.y+17);
          }
          if(showHintsRef.current) {
            ctx.font="bold 11px sans-serif";ctx.fillStyle="#e6c278";
            ctx.fillText(getBetaRoleLabel(player.betaRole)+(t>=6&&player.betaTether?(player.betaTether==="near"?"・近線":"・遠線"):""),own.x,own.y+32);
          }
          ctx.restore();
        }

        // Stage 2: Observation Ends -> North (A) Clone Green Orbs (9.5 - 12.8s)
        if (t >= 9.5 && t < 12.8) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(0, -242, 16, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(74, 222, 128, 0.3)";
          ctx.fill();
          ctx.strokeStyle = "#4ade80";
          ctx.lineWidth = 2;
          ctx.stroke();

          const bob = Math.sin(t * 5) * 3;
          if (sim.betaIsShare) {
            // 2 HUGE green orbs (4/4)
            [-1, 1].forEach((side) => {
              const ox = side * 40;
              const oy = -196 + bob * side;
              const g = ctx.createRadialGradient(ox - 8, oy - 9, 3, ox, oy, 27);
              g.addColorStop(0, "#f0fdf4");
              g.addColorStop(0.45, "#4ade80");
              g.addColorStop(1, "#15803d");
              ctx.beginPath();
              ctx.arc(ox, oy, 27, 0, Math.PI * 2);
              ctx.fillStyle = g;
              ctx.shadowColor = "#4ade80";
              ctx.shadowBlur = 18;
              ctx.fill();
              ctx.shadowBlur = 0;
              ctx.lineWidth = 3;
              ctx.strokeStyle = "#dcfce7";
              ctx.stroke();
            });
            if (showHintsRef.current) {
              ctx.fillStyle = "#bbf7d0";
              ctx.font = "bold 12px sans-serif";
              ctx.textAlign = "center";
              ctx.fillText("2 大綠球 = 4/4 光上暗下", 0, -150);
            }
          } else {
            // 8 scattered SMALL green orbs (spread)
            const small: Vec2[] = [
              { x: -78, y: -214 }, { x: -52, y: -184 }, { x: -26, y: -216 }, { x: 0, y: -186 },
              { x: 26, y: -216 }, { x: 52, y: -184 }, { x: 78, y: -214 }, { x: 0, y: -160 },
            ];
            small.forEach((o, i) => {
              const oy = o.y + Math.sin(t * 6 + i) * 2.5;
              ctx.beginPath();
              ctx.arc(o.x, oy, 6.5, 0, Math.PI * 2);
              ctx.fillStyle = "#86efac";
              ctx.shadowColor = "#4ade80";
              ctx.shadowBlur = 8;
              ctx.fill();
              ctx.shadowBlur = 0;
              ctx.lineWidth = 1.5;
              ctx.strokeStyle = "#f0fdf4";
              ctx.stroke();
            });
            if (showHintsRef.current) {
              ctx.fillStyle = "#bbf7d0";
              ctx.font = "bold 12px sans-serif";
              ctx.textAlign = "center";
              ctx.fillText("多小綠球 = 8 人分散（H1 場中）", 0, -138);
            }
          }
          ctx.restore();
        }

        // Stage 3 & Stage 7: B/C/D clones with Chariot (鋼鐵) on 2 unsafe clones + Dynamo (月環) on 1 safe clone
        if (t >= 12.5) {
          const showTelegraph = (t >= 12.5 && t < 16.5) || (t >= 32.4 && (showHintsRef.current || sim.betaDonutDone));
          (["B", "C", "D"] as ("B" | "C" | "D")[]).forEach((cid) => {
            const pos = sim.betaJumpCenters[cid] ?? getBetaDonutCenter(cid);
            const isDonut = cid === sim.betaDonutClone;
            ctx.save();
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, 16, 0, Math.PI * 2);
            ctx.fillStyle = !showTelegraph ? "#676f7e" : isDonut ? "rgba(250, 204, 21, 0.42)" : "rgba(239, 68, 68, 0.28)";
            ctx.fill();
            ctx.strokeStyle = !showTelegraph ? "#ded8c7" : isDonut ? "#facc15" : "#f87171";
            ctx.lineWidth = isDonut ? 3 : 2;
            ctx.stroke();

            if (showTelegraph) {
              ctx.beginPath();ctx.arc(0,0,ARENA_R,0,Math.PI*2);ctx.clip();
              const pulse = 0.5 + 0.5 * Math.sin(t * 6);
              if (isDonut) {
                // Safe Dynamo (月環): bright cyan/gold donut ring with glowing inner safe core
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, 600, 0, Math.PI * 2);
                ctx.arc(pos.x, pos.y, 84, 0, Math.PI * 2, true);
                ctx.fillStyle = "rgba(34, 211, 238, " + (0.22 + pulse * 0.14).toFixed(3) + ")";
                ctx.fill("evenodd");
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, 600, 0, Math.PI * 2);
                ctx.lineWidth = 3;
                ctx.strokeStyle = "#fde047";
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, 84, 0, Math.PI * 2);
                ctx.lineWidth = 3.5;
                ctx.strokeStyle = "#67e8f9";
                ctx.stroke();
                const core = ctx.createRadialGradient(pos.x, pos.y, 4, pos.x, pos.y, 80);
                core.addColorStop(0, "rgba(255, 255, 255, " + (0.55 + pulse * 0.25).toFixed(3) + ")");
                core.addColorStop(0.5, "rgba(165, 243, 252, 0.35)");
                core.addColorStop(1, "rgba(250, 204, 21, 0.12)");
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, 80, 0, Math.PI * 2);
                ctx.fillStyle = core;
                ctx.fill();
                if (showHintsRef.current) {
                  ctx.fillStyle = "#ecfeff";
                  ctx.font = "bold 11px sans-serif";
                  ctx.textAlign = "center";
                  ctx.fillText("月環 ✓", pos.x * 0.72, pos.y * 0.72);
                }
              } else {
                // Dangerous Chariot (鋼鐵): pulsing crimson filled circle
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, 82, 0, Math.PI * 2);
                ctx.fillStyle = "rgba(220, 38, 38, " + (0.28 + pulse * 0.2).toFixed(3) + ")";
                ctx.fill();
                ctx.strokeStyle = "#ef4444";
                ctx.lineWidth = 3 + pulse * 1.5;
                ctx.shadowColor = "#ef4444";
                ctx.shadowBlur = 10 + pulse * 8;
                ctx.stroke();
                ctx.shadowBlur = 0;
                // inner crimson spikes toward center (chariot look)
                ctx.strokeStyle = "rgba(254, 202, 202, 0.8)";
                ctx.lineWidth = 2;
                for (let k = 0; k < 8; k++) {
                  const a0 = (k / 8) * Math.PI * 2 + t;
                  ctx.beginPath();
                  ctx.moveTo(pos.x + Math.cos(a0) * 30, pos.y + Math.sin(a0) * 30);
                  ctx.lineTo(pos.x + Math.cos(a0) * (62 + pulse * 8), pos.y + Math.sin(a0) * (62 + pulse * 8));
                  ctx.stroke();
                }
                if (showHintsRef.current) {
                  ctx.fillStyle = "#fecaca";
                  ctx.font = "bold 11px sans-serif";
                  ctx.textAlign = "center";
                  ctx.fillText("鋼鐵 ✗", pos.x * 0.72, pos.y * 0.72);
                }
              }
            }
            ctx.restore();
          });
        }

        // Execution hint for Beta starting position (12.5 - 19.0s)
        if (showHintsRef.current && t >= 12.5 && t < 19.0 && player) {
          const tgt = getBetaStartTarget(player, sim);
          ctx.save();
          ctx.beginPath();
          ctx.arc(tgt.x, tgt.y, 26, 0, Math.PI * 2);
          ctx.strokeStyle = "#4ade80";
          ctx.setLineDash([5, 4]);
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.restore();
        }

        if(showHintsRef.current && t>=23.0 && t<28.2 && player){
          const r=player.betaRole;
          const dest=r==="bigDark"?{x:240,y:0}:r==="smallDarkFar"?{x:0,y:240}:r==="smallDarkNone"?{x:-240,y:0}:{x:0,y:-235};
          ctx.save();ctx.beginPath();ctx.arc(dest.x,dest.y,32,0,Math.PI*2);ctx.strokeStyle="#4ade80";ctx.lineWidth=3;ctx.setLineDash([6,4]);ctx.stroke();ctx.restore();
        }
        // Distinguish fixed strategy targets (dashed green) from real player-centred damage circles.
        // These are training overlays only: the actual future calibration does not show attack AoEs in advance.
        if(showHintsRef.current && ((t>=23.0 && t<27.2)||(sim.betaIsShare && t>=28.2 && t<32.3))) {
          const five=t<27.2;
          const centers=five?[betaFiveMarker(sim.actors)].filter((a):a is NonNullable<typeof a>=>!!a):sim.actors.filter(a=>a.betaRole==="bigLight" || a.betaRole==="bigDark");
          for(const beacon of centers) {
            ctx.save();ctx.beginPath();ctx.arc(beacon.x,beacon.y,five?BETA_FIVE_RADIUS:BETA_SPLIT_RADIUS,0,Math.PI*2);
            ctx.strokeStyle=five||beacon.betaRole==="bigLight"?"#facc15":"#c084fc";ctx.lineWidth=2;ctx.stroke();ctx.restore();
          }
        }
        // Execution hint for Stage 6 (4/4 stack or 8-man spread w/ H1 center, 28.2 - 32.4s)
        if (showHintsRef.current && t >= 28.2 && t < 32.4 && player) {
          const isLight = player.betaRole === "bigLight" || player.betaRole === "smallLight";
          const tgt = sim.betaIsShare
            ? { x: 0, y: isLight ? -145 : 145 }
            : getGuidanceSpreadTarget(player.slot);
          ctx.save();
          ctx.beginPath();
          ctx.arc(tgt.x, tgt.y, sim.betaIsShare ? 52 : 26, 0, Math.PI * 2);
          ctx.strokeStyle = "#4ade80";
          ctx.setLineDash([5, 4]);
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.fillStyle = "rgba(74, 222, 128, 0.12)";
          ctx.fill();
          ctx.setLineDash([]);
          ctx.fillStyle = "#bbf7d0";
          ctx.font = "bold 11px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(
            sim.betaIsShare
              ? isLight ? "光組 4 人分攤（A 側偏中央）" : "暗組 4 人分攤（C 側偏中央）"
              : player.slot === "H1" ? "H1 固定場中" : player.slot + " 分散點",
            tgt.x,
            tgt.y - (sim.betaIsShare ? 60 : 34)
          );
          ctx.restore();
        }

        // Beta Forced March arrows
        if (sim.betaMarchActive) {
          sim.actors.forEach((a) => {
            if (a.betaRole === "bigLight" || a.betaRole === "bigDark") return;
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(a.x + a.marchDirX * 42, a.y + a.marchDirY * 42);
            ctx.strokeStyle = a.betaRole === "smallLight" ? "#facc15" : "#c084fc";
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.restore();
          });
        }
      }

      if (sim.moduleId === "exatrines") {
        const waves = EXA_WAVES[sim.exaPattern];
        // V5: staggered wave spawn — W1 at 0.8s (amber), W2 at 2.0s (cyan), W3 at 3.2s (violet).
        // Each wave's tiles stay marked in its own colour (with falling orb + pulsing ring) until it erupts,
        // so the 1st / 2nd / 3rd order is readable even with 攻略提示 OFF. Eruptions at 5.2 / 7.2 / 9.2.
        const waveTimes = [EXA_W1, EXA_W2, EXA_W3];
        waveTimes.forEach((wt, idx) => {
          const col = EXA_WAVE_COLORS[idx];
          const spawn = EXA_SPAWN[idx];
          if (t < spawn || t > wt + 0.55) return;
          const age = t - spawn;
          const pulse = 0.5 + 0.5 * Math.sin(t * 6 + idx);
          const erupting = t >= wt - 0.08;
          const appear = Math.min(1, age / 0.35);
          waves[idx].forEach((tid) => {
            const tile = EXA_TILES[tid];
            ctx.save();
            ctx.beginPath();
            ctx.arc(tile.x, tile.y, tile.r, 0, Math.PI * 2);
            ctx.fillStyle = erupting
              ? "rgba(" + col.rgb + ", 0.66)"
              : "rgba(" + col.rgb + ", " + ((0.16 + pulse * 0.12) * appear).toFixed(3) + ")";
            ctx.fill();
            ctx.strokeStyle = col.main;
            ctx.lineWidth = erupting ? 5 : 3.2;
            ctx.shadowColor = col.main;
            ctx.shadowBlur = erupting ? 24 : 8 + pulse * 10;
            ctx.stroke();
            if (!erupting) {
              // pulsing outer ring
              ctx.beginPath();
              ctx.arc(tile.x, tile.y, tile.r + 5 + pulse * 7, 0, Math.PI * 2);
              ctx.strokeStyle = "rgba(" + col.rgb + ", " + (0.75 - pulse * 0.45).toFixed(3) + ")";
              ctx.lineWidth = 2.2;
              ctx.stroke();
            }
            ctx.shadowBlur = 0;
            {
              ctx.fillStyle = col.light;
              ctx.font = "bold 22px sans-serif";
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText("第 " + (idx + 1) + " 波", tile.x, tile.y + 34);
            }
            ctx.restore();

            // falling orb in the wave colour: drops over ~1.1s right after spawn, then keeps hovering/bobbing above the tile
            if (!erupting) {
              const drop = Math.min(1, age / 1.1);
              const ease = drop * drop;
              const hoverY = tile.y - 78;
              const oy = tile.y - 250 * (1 - ease) + (drop >= 1 ? Math.sin(t * 4 + idx) * 6 : 0);
              const fy = drop < 1 ? oy : hoverY + Math.sin(t * 4 + idx) * 6;
              ctx.save();
              const tg = ctx.createLinearGradient(tile.x, fy - 56, tile.x, fy);
              tg.addColorStop(0, "rgba(" + col.rgb + ", 0)");
              tg.addColorStop(1, "rgba(" + col.rgb + ", 0.6)");
              ctx.fillStyle = tg;
              ctx.fillRect(tile.x - 7, fy - 60, 14, 60);
              const og = ctx.createRadialGradient(tile.x - 5, fy - 5, 2, tile.x, fy, 24);
              og.addColorStop(0, col.orb0);
              og.addColorStop(0.4, col.orb1);
              og.addColorStop(1, col.orb2);
              ctx.beginPath();
              ctx.arc(tile.x, fy, 22 + pulse * 2, 0, Math.PI * 2);
              ctx.fillStyle = og;
              ctx.shadowColor = col.main;
              ctx.shadowBlur = 20;
              ctx.fill();
              ctx.restore();
            }
          });
        });

        // Hint arrow for strict non-diagonal 3穿1
        if (showHintsRef.current && t < EXA_W3) {
          ctx.save();
          ctx.strokeStyle = "#4ade80";
          ctx.lineWidth = 2.6;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          const [fromId, toId] = EXA_ROUTE[sim.exaPattern];
          const from = EXA_TILES[fromId], to = EXA_TILES[toId];
          ctx.moveTo(from.x, from.y);
          ctx.lineTo(to.x, to.y);
          ctx.stroke();
          ctx.restore();
        }

        // 株連 Purple Stack at center
        if (t >= EXA_W3 && !sim.exaStackDone) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(0, 0, 86, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(192, 132, 252, 0.24)";
          ctx.fill();
          ctx.strokeStyle = "#c084fc";
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.fillStyle = "#f3e8ff";
          ctx.font = "bold 13px sans-serif";
          ctx.textAlign = "center";
          if (showHintsRef.current) ctx.fillText("株連 8 人分攤", 0, -96);
          ctx.restore();
        }
      }

      // V4: 加重誅罰 MT tank-buster visual right after 株連 resolves
      if (sim.moduleId === "exatrines" && sim.exaStackDone && sim.outcome !== "fail" && sim.exaRound===1 && (sim.exaRounds===1?t<EXA_W3+4.4:t>=EXA_W1+15.2&&t<EXA_W1+24.7)) {
        const mt = sim.actors.find((a) => a.slot === "MT");
        if (mt) {
          const k = Math.max(0, Math.min(1, (t - (EXA_W3 + 3.0)) / 1.4));
          const flash = 0.5 + 0.5 * Math.sin(t * 18);
          ctx.save();
          ctx.beginPath();
          ctx.arc(mt.x, mt.y, 46 - k * 18, 0, Math.PI * 2);
          ctx.strokeStyle = "#ef4444";
          ctx.lineWidth = 4;
          ctx.shadowColor = "#ef4444";
          ctx.shadowBlur = 16;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(mt.x, mt.y, 30, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(239, 68, 68, " + (0.25 + flash * 0.35).toFixed(3) + ")";
          ctx.fill();
          // buster crosshair
          ctx.strokeStyle = "#fecaca";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(mt.x - 40, mt.y); ctx.lineTo(mt.x - 18, mt.y);
          ctx.moveTo(mt.x + 18, mt.y); ctx.lineTo(mt.x + 40, mt.y);
          ctx.moveTo(mt.x, mt.y - 40); ctx.lineTo(mt.x, mt.y - 18);
          ctx.moveTo(mt.x, mt.y + 18); ctx.lineTo(mt.x, mt.y + 40);
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.fillStyle = "#fecaca";
          ctx.font = "bold 13px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("加重誅罰", mt.x, mt.y - 50);
          ctx.restore();
        }
      }

      if (sim.moduleId === "prison") {
        sim.cages.forEach((cage) => {
          if (t < cage.spawnTime - 0.8 && !showHintsRef.current) return;
          const active = t >= cage.spawnTime && !cage.locked;
          const progress = active ? Math.min(1, (t - cage.spawnTime) / PRISON_LOCK_DELAY) : 0;
          ctx.save();
          ctx.beginPath();
          ctx.arc(cage.x, cage.y, 38, 0, Math.PI * 2);
          if (cage.failed) {
            ctx.fillStyle = "rgba(239, 68, 68, 0.45)";
            ctx.strokeStyle = "#ef4444";
          } else if (cage.locked) {
            ctx.fillStyle = "rgba(250, 204, 21, 0.38)";
            ctx.strokeStyle = "#facc15";
          } else if (active) {
            ctx.fillStyle = "rgba(250, 204, 21, 0.18)";
            ctx.strokeStyle = "#fde047";
          } else {
            ctx.fillStyle = "rgba(250, 204, 21, 0.05)";
            ctx.strokeStyle = "rgba(250, 204, 21, 0.28)";
          }
          ctx.lineWidth = active || cage.locked ? 3 : 1.5;
          ctx.fill();
          ctx.stroke();

          if (active) {
            ctx.beginPath();
            ctx.arc(cage.x, cage.y, 38 * (1 - progress), 0, Math.PI * 2);
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2;
            ctx.stroke();
          }

          ctx.fillStyle = "#fef08a";
          ctx.font = "bold 12px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(
            cage.locked ? "🔒 " + (cage.occupantSlot || "") : "第 " + cage.index + " 籠",
            cage.x,
            cage.y + (cage.locked ? -22 : 0)
          );
          ctx.restore();
        });
      }

      // === DRAW ALL 8 ACTORS ===
      sim.actors.forEach((a) => {
        ctx.save();
        const jumpOffset = a.isPlayer && jumpTimerRef.current > 0 ? Math.sin((jumpTimerRef.current / 0.65) * Math.PI) * 14 : 0;
        const r = a.isPlayer ? 13 : 10;

        // Player highlight ring
        if (a.isPlayer) {
          ctx.beginPath();
          ctx.arc(a.x, a.y - jumpOffset, r + 5, 0, Math.PI * 2);
          ctx.strokeStyle = "#22d3ee";
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        if(a.isPlayer){
          const f=a.facing ?? -Math.PI/2;
          ctx.beginPath();ctx.moveTo(a.x+Math.cos(f)*24,a.y-jumpOffset+Math.sin(f)*24);
          ctx.lineTo(a.x+Math.cos(f+.35)*15,a.y-jumpOffset+Math.sin(f+.35)*15);
          ctx.lineTo(a.x+Math.cos(f-.35)*15,a.y-jumpOffset+Math.sin(f-.35)*15);
          ctx.closePath();ctx.fillStyle="#fde047";ctx.fill();
        }
        // Token circle
        ctx.beginPath();
        ctx.arc(a.x, a.y - jumpOffset, r, 0, Math.PI * 2);
        ctx.fillStyle = a.jailed ? "#facc15" : SLOT_COLORS[a.slot];
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();

        // Role badge above actor for Final Word
        if (sim.moduleId === "finalWord" && sim.fwBuffAssigned && a.fwRole) {
          const shortTag =
            a.fwRole === "bigLight" ? "大光" :
            a.fwRole === "smallLight" ? "小光" :
            a.fwRole === "bigDark" ? "大暗" : "小暗";
          ctx.fillStyle = a.fwRole.includes("Light") ? "#fef08a" : "#e9d5ff";
          ctx.font = "bold 10px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(shortTag, a.x, a.y - jumpOffset - r - 6);
        }

        // Slot label
        ctx.fillStyle = "#ffffff";
        ctx.font = a.isPlayer ? "bold 11px sans-serif" : "600 10px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        // V5: fan slot labels outward when actors cluster near C (終審判決) so labels stay readable
        let labX = a.x;
        let labY = a.y + r + 3;
        let labBase: CanvasTextBaseline = "top";
        if (sim.moduleId === "finalWord" && a.y > 120 && (a.fwRole === "smallDark" || a.fwRole === "smallLight" || a.fwRole === "bigDark")) {
          const crowded = sim.actors.some((o) => o !== a && Math.hypot(o.x - a.x, o.y - a.y) < 46);
          if (crowded) {
            labBase = "middle";
            if (a.fwRole === "smallLight") {
              labY = a.y + r + 9;
            } else if (a.x < -12) {
              labX = a.x - r - 16; labY = a.y + 2;
            } else if (a.x > 12) {
              labX = a.x + r + 16; labY = a.y + 2;
            } else {
              labX = a.x - r - 18; labY = a.y - 2;
            }
          }
        }
        ctx.textBaseline = labBase;
        ctx.fillText(a.isPlayer ? a.slot + " (你)" : a.slot, labX, labY);
        ctx.textBaseline = "top";

        // V5: sheathed (auto-attack OFF) badge on bottom-right of the player token
        if (a.isPlayer && !autoAttackRef.current) {
          const hx = a.x + r * 0.95;
          const hy = a.y - jumpOffset + r * 0.95;
          ctx.beginPath();
          ctx.arc(hx, hy, 8.5, 0, Math.PI * 2);
          ctx.fillStyle = "#052e16";
          ctx.fill();
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = "#4ade80";
          ctx.stroke();
          ctx.font = "11px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#86efac";
          ctx.fillText("✋", hx, hy + 0.5);
        }
        ctx.restore();
      });

      // === OVERHEAD 動靜劍 VISUAL BADGE (DIRECTLY ABOVE PLAYER) ===
      if (player && sim.outcome === "playing" && (sim.castKind === "motion" || sim.castKind === "stillness")) {
        const isMotion = sim.castKind === "motion";
        const passing = isMotion ? isPlayerConsideredMoving(t) : isPlayerConsideredStill();
        const m = motionRef.current;
        const onlyAutoAttackFailing =
          !isMotion &&
          !passing &&
          autoAttackRef.current &&
          m.actualSpeed <= 5 &&
          !m.isKeyHeld &&
          !m.isJumping;

        const jumpOffset = jumpTimerRef.current > 0 ? Math.sin((jumpTimerRef.current / 0.65) * Math.PI) * 14 : 0;
        const bx = Math.max(-ARENA_R + 30, Math.min(ARENA_R - 30, player.x));
        const by = Math.max(-ARENA_R - 14, player.y - jumpOffset - 46);

        ctx.save();
        // Live pass/fail outer glow ring (green = passing, red = failing)
        ctx.beginPath();
        ctx.arc(bx, by, 21, 0, Math.PI * 2);
        ctx.strokeStyle = passing ? "#22c55e" : "#ef4444";
        ctx.lineWidth = 3.5;
        ctx.shadowColor = passing ? "#22c55e" : "#ef4444";
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Radial countdown progress arc
        const remRatio = Math.max(0, Math.min(1, 1 - sim.castProgress));
        ctx.beginPath();
        ctx.arc(bx, by, 25, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * remRatio);
        ctx.strokeStyle = isMotion ? "#38bdf8" : "#e879f9";
        ctx.lineWidth = 2.6;
        ctx.stroke();

        // Dark badge core
        ctx.beginPath();
        ctx.arc(bx, by, 18.5, 0, Math.PI * 2);
        ctx.fillStyle = isMotion ? "rgba(8, 47, 73, 0.94)" : "rgba(46, 16, 101, 0.95)";
        ctx.fill();

        // Crisp sword icon
        if (isMotion) {
          // Bright white/cyan glowing upright sword
          ctx.strokeStyle = "#e0f2fe";
          ctx.fillStyle = "#ffffff";
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(bx, by - 12);
          ctx.lineTo(bx, by + 6);
          ctx.stroke();
          // Blade tip
          ctx.beginPath();
          ctx.moveTo(bx, by - 14);
          ctx.lineTo(bx - 3.5, by - 8);
          ctx.lineTo(bx + 3.5, by - 8);
          ctx.closePath();
          ctx.fill();
          // Crossguard
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(bx - 7, by + 2);
          ctx.lineTo(bx + 7, by + 2);
          ctx.stroke();
        } else {
          // Dark purple/magenta crossed swords (Stillness / Stop)
          ctx.strokeStyle = "#f0abfc";
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(bx - 9, by - 9);
          ctx.lineTo(bx + 9, by + 9);
          ctx.moveTo(bx + 9, by - 9);
          ctx.lineTo(bx - 9, by + 9);
          ctx.stroke();
          // Subtle stop ring inside
          ctx.beginPath();
          ctx.arc(bx, by, 11, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(217, 70, 239, 0.7)";
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        // Bold 動！ / 靜！ pill below badge
        const pillW = 36;
        const pillH = 16;
        const pillY = by + 13;
        ctx.fillStyle = isMotion ? "#0284c7" : "#7e22ce";
        ctx.strokeStyle = isMotion ? "#bae6fd" : "#f5d0fe";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(bx - pillW / 2, pillY, pillW, pillH, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(isMotion ? "動！" : "靜！", bx, pillY + pillH / 2 + 0.5);

        // Extra UX: if Stillness is ONLY failing because auto-attack is still ON, show bright 收刀! sub-label
        if (onlyAutoAttackFailing) {
          const subW = 42;
          const subH = 14;
          const subY = pillY + pillH + 2;
          ctx.fillStyle = "#dc2626";
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.roundRect(bx - subW / 2, subY, subW, subH, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#fef08a";
          ctx.font = "bold 10px sans-serif";
          ctx.fillText("收刀!", bx, subY + subH / 2 + 0.5);
        }
        ctx.restore();
      }

      // V6: post-dodge 8-man stack — purple triangle stack marker with inward arrows (drawn above party icons)
      if (sim.moduleId === "exatrines" && t >= EXA_W3 && !sim.exaStackDone && sim.outcome === "playing") {
        ctx.save();
        const pulse = 0.5 + 0.5 * Math.sin(t * 7);
        // V6b: clip4 shows a purple TRIANGLE stack marker -> draw triangle instead of circle
        const rr = 46 + pulse * 4;
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const a = -Math.PI / 2 + (k / 3) * Math.PI * 2;
          const vx = Math.cos(a) * rr, vy = Math.sin(a) * rr;
          if (k === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#d8b4fe";
        ctx.shadowColor = "#a855f7";
        ctx.shadowBlur = 16;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#c084fc";
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2;
          const d = 62 - pulse * 6;
          ctx.save();
          ctx.translate(Math.cos(ang) * d, Math.sin(ang) * d);
          ctx.rotate(ang + Math.PI);
          ctx.beginPath();
          ctx.moveTo(12, 0);
          ctx.lineTo(-6, -9);
          ctx.lineTo(-6, 9);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
      // Floating flash banner on canvas
      if (sim.flashText && t <= sim.flashUntil) {
        ctx.save();
        ctx.fillStyle =
          sim.flashTone === "ok"
            ? "rgba(21, 128, 61, 0.9)"
            : sim.flashTone === "fail"
            ? "rgba(185, 28, 28, 0.92)"
            : "rgba(30, 41, 59, 0.9)";
        ctx.fillRect(-190, -295, 380, 34);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        ctx.fillText(sim.flashText, 0, -278);
        ctx.restore();
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const rawDt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const dt = rawDt * speedRef.current;

      stepSimulation(dt);
      drawArena();

      hudAccum += rawDt;
      if (hudAccum >= 0.06) {
        hudAccum = 0;
        const sim = simRef.current;
        const player = sim.actors.find((a) => a.isPlayer);
        const moving = isPlayerConsideredMoving(sim.simTime);
        const jumping = motionRef.current.isJumping;
        const motionLabel = jumping ? "跳躍中" : moving ? "移動中" : "靜止中";

        let playerRoleText = "";
        let extraCueText = "";
        let fwTimerLeft: number | null = null;
        if (player) {
          if (sim.moduleId === "finalWord") {
            playerRoleText = sim.fwBuffAssigned
              ? (showHintsRef.current
                  ? getFwRoleLabel(player.fwRole)
                  : ({ bigLight: "大光", smallLight: "小光", bigDark: "大暗", smallDark: "小暗" } as Record<string, string>)[player.fwRole || ""] || "")
              : "無 Buff（預讀條中）";
            if (sim.fwBuffAssigned && sim.simTime < 13.0) {
              fwTimerLeft = Math.max(0, 13.0 - sim.simTime);
            }
          } else if (sim.moduleId === "alpha") {
            playerRoleText = showHintsRef.current
              ? getAlphaRoleLabel(player.alphaRole)
              : "請看金色分身光環（無 Buff 圖示）";
            extraCueText =
              showHintsRef.current && sim.simTime >= 3.5
                ? "記憶提示：" +
                  (sim.alphaSword1 === "motion" ? "動" : "靜") +
                  " → " +
                  (sim.alphaSword2 === "motion" ? "動" : "靜") +
                  "｜安全分身：" +
                  (sim.alphaSafeInner === 0 ? "11點(→SE安全)" : "1點(→SW安全)")
                : "";
          } else if (sim.moduleId === "beta") {
            playerRoleText = showHintsRef.current
              ? getBetaRoleLabel(player.betaRole)
              : getBetaRoleLabel(player.betaRole).replace(/（.*$/, "");
            extraCueText =
              showHintsRef.current && sim.simTime >= 9.5
                ? (sim.betaIsShare ? "4/4 分攤（光上暗下）" : "8 人分散（H1 場中）") +
                  (sim.simTime >= 12.5 ? "｜月環：" + sim.betaDonutClone + " 點" : "")
                : "";
          } else if (sim.moduleId === "exatrines") {
            playerRoleText = (sim.exaRounds===2?"第 "+sim.exaRound+" / 2 輪・":"")+getExaPatternLabel(sim.exaPattern, showHintsRef.current);
          } else if (sim.moduleId === "prison") {
            playerRoleText =
              player.prisonOrder === 8
                ? "第 8 順位（場內中央偏北輸出）"
                : "第 " + player.prisonOrder + " 順位（進第 " + player.prisonOrder + " 牢籠）";
          }
        }

        setSprintLeft(Number(sprintTimerRef.current.toFixed(1)));
        let stillnessWarn = sim.castKind === "stillness";
        let stillnessLeadSec = sim.castKind === "stillness" ? Math.max(0, sim.castRemaining) : 0;
        if (sim.moduleId === "finalWord") {
          if (sim.fwSword1 === "stillness" && sim.simTime >= 4.5 && sim.simTime < 10.0 && !sim.fwSword1Done) {
            stillnessWarn = true;
            stillnessLeadSec = Math.max(0, 10.0 - sim.simTime);
          } else if (sim.fwSword2 === "stillness" && sim.simTime >= 17.0 && sim.simTime < 20.0 && !sim.fwSword2Done) {
            stillnessWarn = true;
            stillnessLeadSec = Math.max(0, 20.0 - sim.simTime);
          }
        } else if (sim.moduleId === "alpha") {
          if (sim.alphaSword1 === "stillness" && sim.simTime >= 17.0 && sim.simTime < 23.5 && !sim.alphaSword1Done) {
            stillnessWarn = true;
            stillnessLeadSec = Math.max(0, 23.5 - sim.simTime);
          } else if (sim.alphaSword2 === "stillness" && sim.simTime >= 24.0 && sim.simTime < 29.0 && !sim.alphaSword2Done) {
            stillnessWarn = true;
            stillnessLeadSec = Math.max(0, 29.0 - sim.simTime);
          }
        }

        setHud({
          simTime: Number(sim.simTime.toFixed(1)),
          phase: showHintsRef.current ? sim.phase : neutralHudText(sim, "phase"),
          castName: showHintsRef.current ? sim.castName : neutralHudText(sim, "cast"),
          castProgress: sim.castProgress,
          castRemaining: Number(sim.castRemaining.toFixed(1)),
          castKind: sim.castKind,
          motionLabel,
          motionMoving: moving,
          playerRoleText,
          extraCueText,
          outcome: sim.outcome,
          outcomeTitle: sim.outcomeTitle,
          // V6b: hints OFF -> wipe/clear banner shows only what happened, not the strategy advice
          outcomeDetail: showHintsRef.current ? sim.outcomeDetail : (sim.outcome === "playing" ? "" : "按「再練一次 (R)」重新挑戰，依場上視覺判定。"),
          logs: showHintsRef.current ? sim.logs : sim.logs.map((e) => ({ ...e, text: neutralLogText(e.text) })),
          playerX: player ? Math.round(player.x) : 0,
          playerY: player ? Math.round(player.y) : 0,
          fwTimerLeft: fwTimerLeft !== null ? Number(fwTimerLeft.toFixed(1)) : null,
          stillnessWarn,
          stillnessLeadSec: Number(stillnessLeadSec.toFixed(1)),
          canPrisonJump:
            sim.moduleId === "prison" &&
            sim.outcome === "playing" &&
            !!player &&
            sim.simTime < Math.max(0, (sim.cages[Math.min(7, player.prisonOrder || 8) - 1]?.spawnTime ?? 0) - 2.5),
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

/*TEA2D_START*/  (window as any).__TEA2D_RESET__=()=>restartSim(moduleId,playerSlot,roleChoice,prisonChoice,false);/*TEA2D_END*/  const currentMeta = MODULE_META.find((m) => m.id === moduleId) || MODULE_META[0];
  const nextModule = ((): { id: ModuleId; short: string } | null => {
    const idx = MODULE_META.findIndex((m) => m.id === moduleId);
    const n = idx >= 0 ? MODULE_META[idx + 1] : undefined;
    return n ? { id: n.id, short: n.short } : null;
  })();


  const primaryStyle: CSSProperties = {
    padding: "6px 14px",
    borderRadius: 999,
    border: "1px solid transparent",
    background: theme.fill.primary,
    color: theme.text.onPrimary,
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
    whiteSpace: "nowrap",
  };

  const segStyle = (active: boolean): CSSProperties => ({
    border: 0,
    background: active ? "rgba(212, 168, 83, 0.18)" : "transparent",
    color: active ? theme.text.accent : theme.text.secondary,
    padding: "4px 10px",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: 12,
    whiteSpace: "nowrap",
  });

  const cardStyle: CSSProperties = {
    background: theme.bg.elevated,
    border: "1px solid " + theme.border.default,
    borderRadius: theme.radius.lg,
    padding: "10px 12px",
  };

  const btnStyle = (active: boolean): CSSProperties => ({
    padding: "6px 11px",
    borderRadius: 999,
    border: "1px solid " + (active ? theme.border.strong : theme.border.default),
    background: active ? theme.fill.accentSubtle : theme.fill.secondary,
    color: active ? theme.text.accent : theme.text.primary,
    fontSize: 13,
    fontWeight: active ? 600 : 500,
    cursor: "pointer",
    whiteSpace: "nowrap",
  });

  return (
    <div
      className="p4-root"
      style={{
        minHeight: "100vh",
        background: theme.bg.base,
        color: theme.text.primary,
        fontFamily: theme.font.family,
        padding: "8px 14px 10px",
        boxSizing: "border-box",
      }}
    >
      <style>{STYLED_CSS}</style>
      <div className="p4-shell" style={{ maxWidth: 1400, margin: "0 auto", display: "flex", flexDirection: "column", gap: 8 }}>
        {/* Styled top bar — row 1: title + module pills + hint mode + stats + theme */}
        <div
          className="p4-topbar"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 8,
            padding: "6px 10px",
            borderRadius: theme.radius.lg,
            background: theme.bg.elevated,
            border: "1px solid " + theme.border.default,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginRight: "auto", minWidth: 0 }}>
            <span
              style={{
                borderRadius: 999,
                padding: "2px 9px",
                fontSize: 11,
                fontWeight: 750,
                color: theme.text.accent,
                background: "rgba(212, 168, 83, 0.12)",
                border: "1px solid " + theme.border.default,
                whiteSpace: "nowrap",
              }}
            >
              TEA P4
            </span>
            <h1
              title="對照 Bilibili BV1DD4y1t7LZ（子言 / 魚子醬攻略）五段單人走位練習（近似判定）"
              style={{ margin: 0, fontSize: 16, fontWeight: 800, color: theme.text.primary, whiteSpace: "nowrap" }}
            >
              絕亞歷山大 P4（完美亞歷山大）模擬器
            </h1>
          </div>
          <div className="p4-pills" role="group" aria-label="階段" style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
            {MODULE_META.map((m) => (
              <button
                key={m.id}
                type="button"
                data-testid={"tab-" + m.id}
                aria-pressed={moduleId === m.id}
                onClick={() => handleModuleChange(m.id)}
                style={{ ...btnStyle(moduleId === m.id), padding: "4px 10px", fontSize: 12 }}
              >
                {m.label}
              </button>
            ))}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "4px 10px",
              borderRadius: 999,
              background: theme.fill.secondary,
              border: "1px solid " + theme.border.default,
              fontSize: 12,
              fontWeight: 600,
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ color: theme.text.success }}>通關 {stats.clears}</span>
            <span style={{ color: theme.text.tertiary }}>|</span>
            <span style={{ color: theme.text.danger }}>團滅 {stats.fails}</span>
          </div>
          <button
            type="button"
            data-testid="btn-theme"
            onClick={(e) => {
              themeCtl.toggle();
              e.currentTarget.blur();
            }}
            aria-label="切換深色 / 淺色主題"
            title="切換深色 / 淺色主題"
            style={{ ...btnStyle(false), background: "transparent", color: theme.text.secondary, padding: "4px 10px", fontSize: 12 }}
          >
            ◐ 主題
          </button>
        </div>

        <button className="p4-mobile-config-toggle" data-testid="mobile-config-toggle" onClick={()=>setMobileConfig(v=>!v)} style={btnStyle(false)}>{mobileConfig?"收起設定":"展開職能／模式設定"}</button>
        {/* Styled top bar — row 2: slot pills + role/pattern select + speed + restart */}
        <div
          className="p4-configbar" data-mobile-open={mobileConfig}
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            padding: "5px 10px",
            borderRadius: theme.radius.lg,
            background: theme.bg.elevated,
            border: "1px solid " + theme.border.default,
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 5 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: theme.text.secondary, marginRight: 4 }}>
              選擇位置：
            </span>
            {SLOTS.map((slot) => (
              <button
                key={slot}
                type="button"
                data-testid={"slot-" + slot}
                aria-pressed={playerSlot === slot}
                onClick={() => handleSlotChange(slot)}
                style={{
                  ...btnStyle(playerSlot === slot),
                  padding: "3px 10px",
                  fontSize: 12,
                }}
              >
                {slot}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            {moduleId !== "prison" ? (
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: theme.text.secondary }}>
                <span>{moduleId === "exatrines" ? "地火圖案：" : "點名分配："}</span>
                <select
                  data-testid="role-select"
                  value={roleChoice}
                  onChange={handleRoleChange}
                  style={{
                    background: theme.bg.subtle,
                    color: theme.text.primary,
                    border: "1px solid " + theme.border.default,
                    borderRadius: 999,
                    padding: "3px 10px",
                    fontSize: 12,
                  }}
                >
                  {moduleId === "finalWord" && (
                    <>
                      <option value="random">隨機點名</option>
                      <option value="bigLight">指定：大光</option>
                      <option value="smallLight">指定：小光</option>
                      <option value="bigDark">指定：大暗</option>
                      <option value="smallDark">指定：小暗</option>
                    </>
                  )}
                  {moduleId === "alpha" && (
                    <>
                      <option value="random">隨機點名</option>
                      <option value="bigCircle">指定：大圈（名譽罪）</option>
                      <option value="lightning">指定：電（加重罪）</option>
                      <option value="share">指定：集團罪（分攤）</option>
                      <option value="none">指定：無點名</option>
                    </>
                  )}
                  {moduleId === "beta" && (
                    <>
                      <option value="random">隨機點名</option>
                      <option value="bigLight">指定：大光（A）</option>
                      <option value="bigDark">指定：大暗（B）</option>
                      <option value="smallLight">指定：小光（NE 2點）</option>
                      <option value="smallDarkNear">指定：小暗・近線（NE 2點）</option>
                      <option value="smallDarkFar">指定：小暗・遠線（SE 3點）</option>
                      <option value="smallDarkNone">指定：小暗・無線（B 左側）</option>
                    </>
                  )}
                  {moduleId === "exatrines" && (
                    <>
                      <option value="random">隨機圖案（本站收錄 4 種）</option>
                      <option value="twoRounds">兩輪連續（隨機圖案）</option>
                      <option value="A">{getExaPatternLabel("A", showHints)}</option>
                      <option value="A_mirror">{getExaPatternLabel("A_mirror", showHints)}</option>
                      <option value="B">{getExaPatternLabel("B", showHints)}</option>
                      <option value="B_mirror">{getExaPatternLabel("B_mirror", showHints)}</option>
                      <option value="C">{getExaPatternLabel("C",showHints)}</option><option value="C_mirror">{getExaPatternLabel("C_mirror",showHints)}</option>
                    </>
                  )}
                </select>
              </label>
            ) : (
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: theme.text.secondary }}>
                <span>牢獄順位：</span>
                <select
                  data-testid="prison-select"
                  value={prisonChoice}
                  onChange={handlePrisonChoiceChange}
                  style={{
                    background: theme.bg.subtle,
                    color: theme.text.primary,
                    border: "1px solid " + theme.border.default,
                    borderRadius: 999,
                    padding: "3px 10px",
                    fontSize: 12,
                  }}
                >
                  <option value="rolePriority">依職能順位（H1→H2→ST→MT→D3→D4→D1→D2）</option>
                  <option value="random">隨機順位（1–8）</option>
                  <option value="1">指定：第 1 籠（1:30）</option>
                  <option value="2">指定：第 2 籠（3:00 B）</option>
                  <option value="3">指定：第 3 籠（4:30）</option>
                  <option value="4">指定：第 4 籠（6:00 C）</option>
                  <option value="5">指定：第 5 籠（7:30）</option>
                  <option value="6">指定：第 6 籠（9:00 D）</option>
                  <option value="7">指定：第 7 籠（外圈 10:30）</option>
                  <option value="8">指定：第 8 人（場內中央偏北）</option>
                </select>
              </label>
            )}

            <button
              type="button"
              data-testid="btn-speed"
              data-speed={speedMult < 1 ? "0.7" : "1.0"}
              aria-pressed={speedMult < 1}
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                // V4: toggle via ref so the simulation dt multiplier updates immediately,
                // and blur so a later Space (jump) keypress can't re-activate this button.
                const next = speedRef.current < 1 ? 1 : 0.7;
                speedRef.current = next;
                setSpeedMult(next);
                e.currentTarget.blur();
              }}
              style={{ ...btnStyle(speedMult < 1), padding: "4px 10px", fontSize: 12 }}
            >
              速度：{speedMult < 1 ? "0.7" : "1.0"}x（點擊切換 {speedMult < 1 ? "1.0" : "0.7"}x）
            </button>
          <div
            className="p4-segmented"
            role="group"
            aria-label="模式"
            data-testid="mode-toggle"
            data-hints={showHints ? "on" : "off"}
            style={{
              display: "inline-flex",
              border: "1px solid " + theme.border.default,
              borderRadius: 999,
              overflow: "hidden",
              background: theme.bg.subtle,
            }}
          >
            <button
              type="button"
              data-testid="btn-hints"
              aria-pressed={showHints && !demo}
              onClick={() => {const wasDemo=demoRef.current;demoRef.current=false;setDemo(false);setShowHints(true);if(wasDemo)restartSim(moduleId,playerSlot,roleChoice,prisonChoice,false);}}
              style={segStyle(showHints && !demo)}
            >
              練習（有提示）
            </button>
            <button
              type="button"
              data-testid="btn-hints-off"
              aria-pressed={!showHints && !demo}
              onClick={() => {const wasDemo=demoRef.current;demoRef.current=false;setDemo(false);setShowHints(false);if(wasDemo)restartSim(moduleId,playerSlot,roleChoice,prisonChoice,false);}}
              style={segStyle(!showHints && !demo)}
            >
              正式挑戰（無提示）
            </button>
            <button type="button" data-testid="btn-demo" aria-pressed={demo}
              onClick={()=>{demoRef.current=true;setDemo(true);setShowHints(true);restartSim(moduleId,playerSlot,roleChoice,prisonChoice,true);}}
              style={segStyle(demo)}>自動演示</button>
          </div>
          <button type="button" data-testid="btn-pause" disabled={!started || hud.outcome!=="playing"}
            onClick={()=>{const next=!paused;setPaused(next);simRef.current.running=!next;}}
            style={btnStyle(paused)}>{paused?"繼續":"暫停"}</button>

            <button
              type="button"
              data-testid="btn-restart"
              onClick={() => restartSim(moduleId, playerSlot, roleChoice, prisonChoice, true)}
              style={{ ...primaryStyle, padding: "4px 12px", fontSize: 12 }}
            >
              重新開始 (R)
            </button>
          </div>
        </div>

        {/* Main Workspace: Arena + HUD Panel */}
        <div className="p4-main" style={{ display: "grid", gridTemplateColumns: "minmax(320px, 1fr) clamp(300px, 28vw, 380px)", gap: 12, alignItems: "start" }}>
          {/* Arena Canvas */}
          <div className="p4-arena-card" style={{ ...cardStyle, padding: 8, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
            <div className="p4-mobile-status" data-testid="mobile-status" style={{width:"100%",fontSize:12,lineHeight:1.5}}>
              <strong>{hud.castName || "準備"}</strong> <span>{hud.castRemaining.toFixed(1)}s</span> · {hud.playerRoleText}
              <button data-testid="mobile-pause" disabled={!started||hud.outcome!=="playing"} onClick={()=>{const next=!paused;setPaused(next);simRef.current.running=!next;}} style={{...btnStyle(paused),padding:"2px 7px",fontSize:10}}>{paused?"繼續":"暫停"}</button> <button data-testid="mobile-retry" onClick={()=>restartSim(moduleId,playerSlot,roleChoice,prisonChoice,true)} style={{...btnStyle(false),padding:"2px 7px",fontSize:10}}>重試</button>
              <div style={{height:5,background:theme.bg.subtle,borderRadius:8}}><div style={{height:5,width:Math.max(0,Math.min(100,hud.castProgress*100))+"%",background:theme.text.accent}}/></div>
            </div>
            <div className="p4-canvas-wrap" style={{ position: "relative", width: "100%", maxWidth: 680 }}>
            <canvas
              ref={canvasRef}
              width={CANVAS_SIZE}
              height={CANVAS_SIZE}
              data-testid="arena-canvas"
              data-player-x={hud.playerX}
              data-player-y={hud.playerY}
              data-sim-time={hud.simTime}
              data-phase={hud.phase}
              data-started={started ? "1" : "0"}
              data-outcome={hud.outcome}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{
                width: "100%",
                aspectRatio: "1 / 1",
                borderRadius: theme.radius.md,
                cursor: "crosshair",
                touchAction: "none",
                display: "block",
              }}
            />
            {started && showHints && autoAttack && hud.outcome === "playing" && hud.stillnessWarn && (
              <div
                data-testid="stillness-aa-banner"
                data-lead-sec={hud.stillnessLeadSec}
                role="alert"
                style={{
                  position: "absolute",
                  top: 10,
                  left: 12,
                  right: 12,
                  zIndex: 20,
                  pointerEvents: "none",
                  padding: "12px 18px",
                  borderRadius: 12,
                  background: "rgba(220, 38, 38, 0.96)",
                  border: "2.5px solid #fde047",
                  boxShadow: "0 8px 28px rgba(220, 38, 38, 0.72)",
                  textAlign: "center",
                  color: "#ffffff",
                }}
              >
                <div style={{ fontSize: 18, fontWeight: 900, letterSpacing: "0.02em", lineHeight: 1.25 }}>
                  ⚠ 靜止命令！先按 E 停手收刀！（約 {hud.stillnessLeadSec.toFixed(1)}s 後判定）
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#fef08a", marginTop: 3 }}>
                  目前平A預設開啟中，不收刀會直接判團滅（優先按 E，亦可按 Esc 或點擊下方收刀按鈕）
                </div>
              </div>
            )}
            {!started && (
              <div
                data-testid="ready-overlay"
                onClick={startSimNow}
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 14,
                  borderRadius: theme.radius.md,
                  background: "rgba(9, 8, 14, 0.62)",
                  textAlign: "center",
                  padding: 16,
                  cursor: "pointer",
                }}
              >
                <div style={{ color: "#f8fafc", fontSize: 20, fontWeight: 700 }}>準備就緒</div>
                <div style={{ color: "#e2e8f0", fontSize: 13, maxWidth: 440, lineHeight: 1.6 }}>
                  {currentMeta.label}｜點擊場地或按「▶ 開始練習」立即開跑。
                </div>
                <button
                  type="button"
                  data-testid="btn-start"
                  onClick={(e) => {
                    e.stopPropagation();
                    e.currentTarget.blur();
                    startSimNow();
                  }}
                  style={{
                    padding: "12px 34px",
                    borderRadius: 999,
                    border: "2px solid #fde68a",
                    background: "#d97706",
                    color: "#ffffff",
                    fontSize: 20,
                    fontWeight: 800,
                    cursor: "pointer",
                    boxShadow: "0 0 24px rgba(251, 191, 36, 0.55)",
                  }}
                >
                  ▶ 開始練習
                </button>
                <div style={{ color: "#cbd5e1", fontSize: 12 }}>
                  WASD/方向鍵/點擊移動 · Space 跳躍 · E/Esc 停手收刀 · Shift 疾跑 · R 重開
                </div>
              </div>
            )}
            </div>

            <div
              data-testid="control-bar"
              style={{ fontSize: 12, color: theme.text.secondary, textAlign: "center", width: "100%" }}
            >
              WASD/方向鍵/點擊移動 · Space 跳躍 · E/Esc 停手收刀 · Shift 疾跑 · R 重開
              {started ? "" : " · 按「開始練習」或 R 開始"}
            </div>

            {/* Action buttons bar under arena */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, width: "100%", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button
                  type="button"
                  data-testid="btn-aa"
                  onClick={toggleAutoAttack}
                  style={{
                    ...btnStyle(!autoAttack),
                    borderColor: autoAttack ? theme.text.warning : theme.text.success,
                    color: autoAttack ? theme.text.warning : theme.text.success,
                  }}
                >
                  {autoAttack ? "⚔ 平A：開啟（按 E / Esc 停手）" : "✋ 已停手收刀（安全）"}
                </button>
                <button type="button" data-testid="btn-jump" onClick={triggerJump} style={btnStyle(false)}>
                  跳躍 (Space)
                </button>
                <button type="button" data-testid="btn-sprint" onClick={triggerSprint} style={btnStyle(sprintLeft > 0)}>
                  {sprintLeft > 0 ? "疾跑中 (" + sprintLeft + "s)" : "疾跑 (Shift)"}
                </button>
                {moduleId === "prison" && started && hud.canPrisonJump && (
                  <button
                    type="button"
                    data-testid="btn-prison-jump"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      jumpToMyPrisonCage();
                    }}
                    style={{ ...primaryStyle, padding: "4px 12px", fontSize: 12 }}
                  >
                    ⏩ 跳到自己進籠前
                  </button>
                )}
              </div>
              <span
                data-testid="motion-badge"
                style={{
                  padding: "4px 10px",
                  borderRadius: theme.radius.full,
                  fontSize: 12,
                  fontWeight: 700,
                  background: hud.motionMoving ? theme.fill.accentSubtle : theme.fill.secondary,
                  color: hud.motionMoving ? theme.text.accent : theme.text.secondary,
                  border: "1px solid " + (hud.motionMoving ? theme.text.accent : theme.border.default),
                }}
              >
                判定狀態：{hud.motionLabel}
              </span>
            </div>
          </div>

          {/* Right HUD Panel */}
          <div className="p4-side" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {/* Cast Bar & Current Phase */}
            <div style={cardStyle}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, color: theme.text.secondary }}>
                <span>階段進度</span>
                <span style={{ fontFamily: theme.font.mono }}>t = {hud.simTime.toFixed(1)}s</span>
              </div>
              <div style={{ fontSize: 14, fontWeight: 600, marginTop: 4, color: theme.text.primary }}>
                {hud.phase}
              </div>

              {/* Cast bar */}
              <div data-testid="cast-bar" style={{ marginTop: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                  <span
                    style={{
                      color:
                        hud.castKind === "motion"
                          ? theme.text.accent
                          : hud.castKind === "stillness"
                          ? "#c084fc"
                          : hud.castKind === "danger"
                          ? theme.text.danger
                          : theme.text.primary,
                    }}
                  >
                    {hud.castName || "待機"}
                  </span>
                  <span style={{ fontFamily: theme.font.mono, color: theme.text.secondary }}>
                    {hud.castRemaining > 0 ? hud.castRemaining.toFixed(1) + "s" : ""}
                  </span>
                </div>
                <div style={{ height: 10, borderRadius: 999, background: theme.bg.subtle, overflow: "hidden", border: "1px solid " + theme.border.subtle }}>
                  <div
                    style={{
                      height: "100%",
                      width: Math.max(0, Math.min(100, hud.castProgress * 100)) + "%",
                      background:
                        hud.castKind === "motion"
                          ? "#facc15"
                          : hud.castKind === "stillness"
                          ? "#a855f7"
                          : hud.castKind === "danger"
                          ? "#ef4444"
                          : "#60a5fa",
                      transition: "width 50ms linear",
                    }}
                  />
                </div>
              </div>
            </div>

            {moduleId === "prison" && showHints && (
              <div
                data-testid="prison-note"
                style={{ ...cardStyle, fontSize: 13, lineHeight: 1.6, color: theme.text.warning, fontWeight: 600 }}
              >
                攻略影片核對：實戰共 7 座時間牢獄，全部位於外圈，從 A、B 之間（右上 1:30）開始順時針每 45° 一座（1:30→3:00→4:30→6:00→7:30→9:00→10:30），A 點與場中沒有牢籠；7 人入籠，第 8 人留在場中央偏北（牢籠外、仍在場內）收尾輸出。
              </div>
            )}

            {/* Player Role / Debuff Card */}
            <div style={cardStyle}>
              <div style={{ fontSize: 12, color: theme.text.secondary }}>
                你的職能（{playerSlot}）與當前點名
              </div>
              <div data-testid="role-text" style={{ fontSize: 15, fontWeight: 700, marginTop: 4, color: theme.text.accent }}>
                {moduleId !== "prison" && /順位/.test(hud.playerRoleText) ? "" : hud.playerRoleText}
              </div>
              {hud.fwTimerLeft !== null && (
                <div style={{ fontSize: 13, marginTop: 4, color: theme.text.warning, fontWeight: 600 }}>
                  強制移動倒數：{hud.fwTimerLeft.toFixed(1)} 秒（剩 3.0 秒判第 1 次動靜劍）
                </div>
              )}
              {hud.extraCueText && (
                <div style={{ fontSize: 13, marginTop: 4, color: theme.text.primary }}>
                  {hud.extraCueText}
                </div>
              )}
            </div>

            {/* Outcome Banner */}
            {hud.outcome !== "playing" && (
              <div
                data-testid="result-banner"
                className={"p4-result " + (hud.outcome === "clear" ? "pass" : "fail")}
                style={{
                  ...cardStyle,
                  background: hud.outcome === "clear" ? theme.fill.successSubtle : theme.fill.dangerSubtle,
                  borderColor: hud.outcome === "clear" ? theme.text.success : theme.text.danger,
                }}
              >
                <div
                  style={{
                    fontSize: 17,
                    fontWeight: 800,
                    color: hud.outcome === "clear" ? theme.text.success : theme.text.danger,
                  }}
                >
                  {hud.outcome === "clear" ? "✓ " : "✗ "}
                  {hud.outcomeTitle}
                </div>
                {hud.outcome === "fail" ? (
                  <ul
                    data-testid="result-reasons"
                    style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 13, lineHeight: 1.55, color: theme.text.primary }}
                  >
                    {splitReasons(hud.outcomeDetail).map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                ) : (
                  <div style={{ fontSize: 13, marginTop: 4, color: theme.text.primary }}>
                    {hud.outcomeDetail}
                  </div>
                )}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                  <button
                    type="button"
                    data-testid="btn-retry"
                    onClick={() => restartSim(moduleId, playerSlot, roleChoice, prisonChoice, true)}
                    style={primaryStyle}
                  >
                    再練一次 (R)
                  </button>
                  {nextModule && (
                    <button
                      type="button"
                      data-testid="btn-next-module"
                      onClick={() => handleModuleChange(nextModule.id)}
                      style={{ ...btnStyle(false), borderColor: theme.border.strong }}
                    >
                      下一階段：{nextModule.short} →
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Collapsible Guide */}
            <div style={cardStyle}>
              <button
                type="button"
                onClick={() => setShowGuide((g) => !g)}
                style={{
                  width: "100%",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  background: "transparent",
                  border: "none",
                  color: theme.text.primary,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                <span>📖 本階段攻略要點（{currentMeta.short}）</span>
                <span>{showGuide ? "收起 ▲" : "展開 ▼"}</span>
              </button>
              {showGuide && (
                <div data-testid="guide-text" style={{ fontSize: 13, lineHeight: 1.6, color: theme.text.secondary, marginTop: 8 }}>
                  {showHints ? currentMeta.tip : "攻略提示已關閉（依場上視覺判定）"}
                </div>
              )}
            </div>

            {/* Event Log */}
            <div style={cardStyle}>
              <div style={{ fontSize: 12, fontWeight: 600, color: theme.text.secondary, marginBottom: 6 }}>
                即時判定紀錄
              </div>
              <div
                data-testid="event-log"
                style={{ display: "flex", flexDirection: "column", gap: 4, maxHeight: 170, overflowY: "auto", fontSize: 12 }}
              >
                {hud.logs.map((entry, idx) => (
                  <div
                    key={idx}
                    style={{
                      color:
                        entry.tone === "ok"
                          ? theme.text.success
                          : entry.tone === "fail"
                          ? theme.text.danger
                          : entry.tone === "warn"
                          ? theme.text.warning
                          : theme.text.secondary,
                    }}
                  >
                    <span style={{ fontFamily: theme.font.mono, opacity: 0.7 }}>[{entry.t.toFixed(1)}s] </span>
                    {entry.text}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
