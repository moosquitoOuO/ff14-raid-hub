// ACT FFXIV Network log format, not ACT's displayed/parsed log/export.
// Source: https://github.com/OverlayPlugin/cactbot/blob/main/docs/LogGuide.md
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_EVENTS = 100_000;
export const MAX_LINES = 300_000;
const MAX_LINE_LENGTH = 32_768;
export type Actor = { id: string; name: string; job?: number };
export type EventType = "cast" | "snapshot" | "resolve" | "death" | "status-add" | "status-remove";
export type LogEvent = { t: number; line: number; packet?: string; type: EventType; source?: string; target?: string; ability?: string; abilityId?: string; sequence?: string; hp?: number; maxHp?: number; shield?: number; duration?: number; matchedLine?: number };
export type Fight = { zone: string; start: number; end: number; exactStart: boolean; exactEnd: boolean; kind: "combat" | "segment" | "outside"; self?: string; actors: Map<string, Actor>; events: LogEvent[] };
export type Analysis = { fights: Fight[]; parsed: number; skipped: number; invalid: number };
export type ErrorCode = "size" | "format" | "events" | "lines" | "read";
export class LogError extends Error { code: ErrorCode; constructor(code: ErrorCode) { super(code); this.code = code; } }
const id = (s?: string) => /^[0-9A-Fa-f]{8}$/.test(s ?? "") ? s!.toUpperCase() : undefined;
const hex = (s?: string) => /^[0-9A-Fa-f]{1,8}$/.test(s ?? "") ? s!.toUpperCase().replace(/^0+(?=[0-9A-F])/, "") : undefined;
const nat = (s?: string) => /^\d{1,12}$/.test(s ?? "") ? Number(s) : undefined;
const decimal = (s?: string) => /^\d{1,8}(?:\.\d{1,8})?$/.test(s ?? "") ? Number(s) : undefined;
const isPlayer = (s: string) => /^10[0-9A-F]{6}$/.test(s);
const clean = (s: string) => s.slice(0, 160);
function timestamp(s?: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,7})?(Z|([+-])(\d{2}):(\d{2}))$/.exec(s ?? "");
  if (!m) return NaN;
  const [year, month, day, hour, minute, second] = m.slice(1,7).map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
  if (month < 1 || month > 12 || day < 1 || day > days[month-1] ||
      hour > 23 || minute > 59 || second > 59) return NaN;
  if (m[7] !== "Z") {
    const oh=Number(m[9]), om=Number(m[10]);
    if (oh > 14 || om > 59 || (oh === 14 && om !== 0)) return NaN;
  }
  // Date.parse is only called after strict calendar and clock validation;
  // otherwise it silently normalizes impossible dates and 24:00.
  return Date.parse(s!);
}

function* scanNetworkLog(text: string): Generator<void, Analysis> {
  if (text.length > MAX_FILE_BYTES || new TextEncoder().encode(text).length > MAX_FILE_BYTES) throw new LogError("size");
  const fights: Fight[] = [];
  let parsed = 0, skipped = 0, invalid = 0, totalEvents = 0;
  let zone = "", self: string | undefined, actors = new Map<string, Actor>();
  let combatKnown = false, lastGameCombat: string | undefined, active: Fight | undefined, last = -Infinity;
  // Pending 21/22 snapshots are only joined to 37 using sequence AND target within the same segment.
  // The last two timestamps suffice to establish uniqueness in a sliding
  // time window; never copy/scan an unbounded same-sequence list.
  let pending = new Map<string, { latest: LogEvent; fingerprint: string; previousTime?: number }>();
  function remember(i?: string, name?: string, job?: number) {
    if (!i || i === "E0000000") return;
    const old = actors.get(i);
    const a = { id: i, name: name ? clean(name) : old?.name ?? i, job: job ?? old?.job };
    if (!actors.has(i) && actors.size >= 2000) throw new LogError("events");
    actors.set(i, a);
    // Refresh only already-referenced actors in this segment. Metadata for
    // unrelated actors remains in the bounded zone registry.
    if (active?.actors.has(i)) active.actors.set(i,a);
  }
  function begin(t: number, kind: Fight["kind"], exactStart: boolean) {
    active = { zone, start: t, end: t, exactStart, exactEnd: false, kind, self, actors: new Map(), events: [] };
    pending = new Map();
    referenceActor(self);
  }
  function referenceActor(i?: string) {
    if (!active || !i || i === "E0000000") return;
    const actor = actors.get(i);
    if (actor) active.actors.set(i, actor);
  }
  function finish(t: number, exactEnd = false) {
    if (active?.events.length) {
      active.end = Math.max(active.start, t, active.end);
      active.exactEnd = exactEnd;
      if (fights.length >= 1000) throw new LogError("events");
      fights.push(active);
    }
    active = undefined; pending.clear();
  }
  const recognized = new Set(["01","02","03","20","21","22","25","26","30","37","260"]);
  // Scan one row at a time: splitting the full file can allocate millions of
  // strings/array slots for a newline-only 20 MiB input. Bound even blank rows.
  let start = text.charCodeAt(0) === 0xfeff ? 1 : 0, n = 0;
  while (start < text.length) {
    if (++n > MAX_LINES) throw new LogError("lines");
    if ((n & 2047) === 0) yield;
    const newline = text.indexOf("\n", start);
    const end = newline === -1 ? text.length : newline;
    const rowEnd = newline !== -1 && text.charCodeAt(end-1) === 13 ? end-1 : end;
    const rowStart = start;
    start = end + 1;
    if (rowEnd <= rowStart) continue;
    if (rowEnd-rowStart > MAX_LINE_LENGTH) { skipped++; continue; }
    const raw = text.slice(rowStart,rowEnd);
    const f = raw.split("|");
    if (!recognized.has(f[0])) { skipped++; continue; }
    const t = timestamp(f[1]); if (!Number.isFinite(t)) { invalid++; continue; }
    if (t < last) { invalid++; continue; } // do not join out-of-order records
    const code = f[0];
    if (code === "01") {
      if (f.length < 5 || !hex(f[2])) { invalid++; continue; }
      finish(t); zone = clean(f[3]); actors = new Map(); self = undefined; combatKnown = false; lastGameCombat = undefined; last=t; parsed++; continue;
    }
    if (code === "02") {
      if (f.length < 5 || !id(f[2]) || !isPlayer(id(f[2])!)) { invalid++; continue; }
      if (self && self !== id(f[2])) finish(t);
      self = id(f[2]); remember(self, f[3]); if (active) { active.self = self; referenceActor(self); } last=t; parsed++; continue;
    }
    if (code === "03") {
      if (f.length < 22 || !id(f[2]) || !hex(f[4])) { invalid++; continue; }
      remember(id(f[2]), f[3], parseInt(f[4], 16)); last=t; parsed++; continue;
    }
    if (code === "260") {
      if (f.length < 7 || !f.slice(2,6).every(v => /^[01]$/.test(v))) { invalid++; continue; }
      combatKnown = true;
      if (f[3] === "1") { if (active?.kind !== "combat") { finish(active?.end ?? t); begin(t, "combat", lastGameCombat === "0" && f[5] === "1"); } }
      else if (active?.kind !== "outside") finish(t, active?.kind === "combat" && lastGameCombat === "1" && f[5] === "1");
      lastGameCombat = f[3]; last=t; parsed++; continue;
    }
    let event: LogEvent | undefined;
    if (code === "20" || code === "21" || code === "22") {
      const source = id(f[2]), target = id(f[6]), abilityId = hex(f[4]);
      if (f.length < (code === "20" ? 14 : 48) || !source || !target || !abilityId || !f[5] || (code !== "20" && (!hex(f[44]) || nat(f[45]) === undefined || nat(f[46]) === undefined || nat(f[46])! < 1 || nat(f[45])! >= nat(f[46])!))) { invalid++; continue; }
      remember(source, f[3]); remember(target, f[7]);
      event = { t, line: n, type: code === "20" ? "cast" : "snapshot", source, target, abilityId, ability: clean(f[5]), sequence: code === "20" ? undefined : hex(f[44]) };
    } else if (code === "25") {
      const target = id(f[2]), source = id(f[4]);
      if (f.length < 7 || !target || !source) { invalid++; continue; }
      remember(target, f[3]); remember(source, f[5]); event = { t, line: n, type:"death", target, source };
    } else if (code === "26" || code === "30") {
      const source = id(f[5]), target = id(f[7]), abilityId = hex(f[2]);
      if (f.length < (code === "26" ? 13 : 11) || !source || !target || !abilityId || !f[3]) { invalid++; continue; }
      remember(source, f[6]); remember(target, f[8]);
      event = { t, line: n, type: code === "26" ? "status-add" : "status-remove", source, target, abilityId, ability: clean(f[3]), duration: code === "26" ? decimal(f[4]) : undefined };
    } else if (code === "37") {
      const target = id(f[2]), sequence = hex(f[4]);
      if (f.length < 16 || !target || !sequence) { invalid++; continue; }
      remember(target, f[3]); const hp = nat(f[5]), maxHp = nat(f[6]), shield = nat(f[9]);
      event = { t, line: n, type:"resolve", target, sequence, hp: maxHp !== undefined && hp !== undefined && hp > maxHp ? undefined : hp, maxHp: maxHp && hp !== undefined && hp <= maxHp ? maxHp : undefined, shield: shield !== undefined && shield <= 100 ? shield : undefined };
    }
    if (!event) continue;
    event.packet = code; last=t; parsed++;
    if (!active) begin(t, combatKnown && lastGameCombat === "0" ? "outside" : "segment", false);
    if (++totalEvents > MAX_EVENTS) throw new LogError("events");
    const key = event.sequence && event.sequence !== "0" && event.target && event.target !== "E0000000" ? event.sequence + ":" + event.target : undefined;
    if (event.type === "snapshot" && key) {
      const old = pending.get(key);
      // Identical packet fields (except trailing checksum) are duplicate observations.
      const fingerprint = f.slice(0,-1).join("|");
      if (old?.fingerprint !== fingerprint) pending.set(key, { latest: event, fingerprint, previousTime: old?.latest.t });
    } else if (event.type === "resolve" && key) {
      const candidate = pending.get(key);
      if (candidate && t-candidate.latest.t <= 30_000 && (candidate.previousTime === undefined || t-candidate.previousTime > 30_000)) {
        const s = candidate.latest; event.source = s.source; event.ability = s.ability; event.abilityId = s.abilityId; event.matchedLine = s.line;
      }
      pending.delete(key);
    }
    referenceActor(event.source); referenceActor(event.target);
    active!.events.push(event); active!.end = t;
  }
  finish(active?.end ?? 0);
  if (!fights.length || !fights.some(f => f.events.some(e => e.type === "death" || e.type === "cast" || e.type === "snapshot" || e.type === "resolve"))) throw new LogError("format");
  return { fights, parsed, skipped, invalid };
}
export function parseNetworkLog(text: string): Analysis {
  const scan = scanNetworkLog(text);
  for (;;) { const step=scan.next(); if (step.done) return step.value; }
}
// Cooperative browser path: no worker download, no requests, cancellation
// between bounded batches; paints and UI actions can run during large imports.
export async function parseNetworkLogAsync(text: string, cancelled: () => boolean): Promise<Analysis | undefined> {
  const scan=scanNetworkLog(text);
  try {
    for (;;) {
      if (cancelled()) return undefined;
      const step=scan.next();
      if (step.done) return step.value;
      await new Promise<void>(resolve=>setTimeout(resolve,0));
    }
  } finally { scan.return(undefined as never); }
}
export function players(fight: Fight): Actor[] {
  const seen = new Set(fight.events.flatMap(e => [e.source, e.target]));
  if (fight.self) seen.add(fight.self);
  return [...fight.actors.values()].filter(a => isPlayer(a.id) && seen.has(a.id)).sort((a,b) => a.id === fight.self ? -1 : b.id === fight.self ? 1 : a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}
export function playerEvents(fight: Fight, actor: string) { return fight.events.filter(e => e.target === actor || e.source === actor); }
export function deathContext(fight: Fight, actor: string, death: LogEvent) {
  // Binary search by monotonic source line, then scan only the 10s window.
  let lo=0, hi=fight.events.length;
  while(lo<hi) { const mid=(lo+hi)>>>1; if(fight.events[mid].line<death.line) lo=mid+1; else hi=mid; }
  const context: LogEvent[]=[];
  for(let i=lo-1;i>=0 && fight.events[i].t>=death.t-10_000 && context.length<15;i--){
    const e=fight.events[i]; if(e.t<=death.t && (e.source===actor || e.target===actor)) context.push(e);
  }
  return context.reverse();
}
export function repeatedDeathSources(fight: Fight, actor: string) {
  const counts = new Map<string, number>();
  for (const d of fight.events) if (d.type === "death" && d.target === actor && d.source && d.source !== "E0000000") counts.set(d.source, (counts.get(d.source) ?? 0)+1);
  return [...counts.entries()].filter(([,n]) => n > 1);
}
export function elapsed(t: number, start: number) {
  const ms = Math.max(0,t - start);
  return `${Math.floor(ms/60_000)}:${String(Math.floor(ms/1000)%60).padStart(2,"0")}.${String(Math.floor(ms%1000/100))}`;
}
