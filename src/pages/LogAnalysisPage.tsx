import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { deathContext, elapsed, LogError, MAX_FILE_BYTES, parseNetworkLogAsync, playerEvents, players, repeatedDeathSources, type Analysis, type Fight, type LogEvent, type ErrorCode } from "../lib/logAnalysis";

const labels = { cast: "開始讀條", snapshot: "技能鎖定（快照）", resolve: "效果同步", death: "死亡紀錄", "status-add": "獲得狀態", "status-remove": "失去狀態" };
const errors: Record<ErrorCode,string> = { size: "檔案超過 20 MiB 上限，請改用較短的原始紀錄片段。", format: "找不到支援的 ACT 原始戰鬥紀錄。請確認是 Network_*.log，而非 ACT 匯出表格、聊天紀錄或 FFLogs 網址。", events: "超過分析容量上限（100,000 筆事件、1,000 個片段或單區域 2,000 個角色），請改用較短的原始紀錄片段。", lines: "超過 300,000 行解析上限（包含空白行），請改用較短的原始紀錄片段。", read: "無法讀取檔案，請重新選取。" };
function actorName(f: Fight, id?: string) { return id && id !== "E0000000" ? (f.actors.get(id)?.name ?? id) : "—"; }
const role = (job?: number) => job === undefined ? "" : [1,3,19,21,32,37].includes(job) ? "坦克" : [6,24,28,33,40].includes(job) ? "補師" : [2,4,5,7,20,22,23,25,26,27,29,30,31,34,35,38,39,41,42].includes(job) ? "輸出" : "";
function EventRow({ event, fight }: { event: LogEvent; fight: Fight }) {
  return <li className={`log-event log-${event.type}`}>
    <time>{elapsed(event.t,fight.start)}</time>
    <div><strong>{labels[event.type]}</strong>{event.ability && <span className="log-event-ability">{event.ability}</span>}
      <div className="log-event-names">{actorName(fight,event.source)} → {actorName(fight,event.target)}</div>
      {event.type === "resolve" && <div className="log-event-numbers">
        {event.hp !== undefined && <span>HP {event.hp.toLocaleString()}{event.maxHp !== undefined && ` / ${event.maxHp.toLocaleString()}`}</span>}
        {event.shield !== undefined && <span>護盾 {event.shield}%</span>}
        {event.matchedLine !== undefined ? <span>已配對技能快照 #{event.matchedLine}</span> : <span>未配對技能快照</span>}
      </div>}
      {event.duration !== undefined && <div className="log-event-names">紀錄持續時間 {event.duration}s</div>}
    </div>
    <small>ACT {event.packet}<br/>#{event.line}</small>
  </li>;
}
export function logAnalysisHref() {
  const url = new URL(window.location.href);
  url.searchParams.set("local-log","1");
  url.hash = "/workshop/log-analysis";
  return url.pathname + url.search + url.hash;
}
export function LogAnalysisPage() {
  const fileInput = useRef<HTMLInputElement>(null), generation = useRef(0);
  const isolated = new URLSearchParams(window.location.search).get("local-log") === "1";
  const [analysis,setAnalysis] = useState<Analysis>(), [error,setError] = useState(""), [busy,setBusy] = useState(false);
  const [fightIndex,setFightIndex] = useState(0), [player,setPlayer] = useState(""), [limit,setLimit] = useState(50), [deathLimit,setDeathLimit] = useState(10);
  const [filter,setFilter] = useState<"all"|"status"|"resolve"|"cast"|"death">("all");
  const fight = analysis?.fights[fightIndex], actorList = useMemo(() => fight ? players(fight) : [],[fight]);
  const events = useMemo(() => fight ? playerEvents(fight,player) : [],[fight,player]);
  const deaths = useMemo(() => events.filter(e=>e.type==="death"&&e.target===player),[events,player]);
  const repeated = useMemo(() => fight ? repeatedDeathSources(fight,player) : [], [fight,player]);
  const shown = events.filter(e=>filter==="all" || (filter==="status" ? e.type.startsWith("status-") : filter==="cast" ? e.type === "cast" || e.type === "snapshot" : e.type===filter));
  const clear = useCallback(() => {
    generation.current++; setAnalysis(undefined); setError(""); setBusy(false); setFightIndex(0); setPlayer(""); setFilter("all"); setLimit(50); setDeathLimit(10);
    if(fileInput.current) fileInput.current.value="";
  },[]);
  useEffect(()=> {
    // Hard document navigation prevents the existing portal analytics script
    // from remaining loaded when the private local-only tool is opened.
    if (!isolated) { window.location.replace(logAnalysisHref()); return; }
    window.scrollTo(0,0);
    // BFCache can restore a document's heap after browser Back/Forward.
    // Clear on pagehide and again on a persisted pageshow; cancel pending reads.
    const restore = (e: PageTransitionEvent) => { if (e.persisted) clear(); };
    window.addEventListener("pagehide",clear);
    window.addEventListener("pageshow",restore);
    return ()=> {
      generation.current++;
      window.removeEventListener("pagehide",clear);
      window.removeEventListener("pageshow",restore);
    };
  },[isolated,clear]);
  async function load(file: File) {
    const token=++generation.current;
    setAnalysis(undefined); setError(""); setBusy(true); setFightIndex(0); setPlayer(""); setLimit(50); setDeathLimit(10); setFilter("all");
    try {
      if(file.size>MAX_FILE_BYTES) throw new LogError("size");
      if(!/\.log$|\.txt$/i.test(file.name)) throw new LogError("format");
      const raw=await file.text(); if(token!==generation.current)return;
      // Deliberately no upload, analytics payload, storage, or remote API.
      const result=await parseNetworkLogAsync(raw,()=>token!==generation.current);
      if(!result||token!==generation.current)return;
      const firstCombat=Math.max(0,result.fights.findIndex(f=>f.kind==="combat"));
      setAnalysis(result); setFightIndex(firstCombat); setPlayer(players(result.fights[firstCombat])[0]?.id??"");
    } catch(e) { if(token===generation.current)setError(errors[e instanceof LogError?e.code:"read"]); }
    finally { if(token===generation.current) { setBusy(false); if(fileInput.current)fileInput.current.value=""; } }
  }
  if (!isolated) return null;
  return <main className="page log-analysis-page">
    <Link className="back-link" to="/workshop">返回璃娜的工作坊</Link>
    <section className="phase-hero log-heading"><div><span className="eyebrow">工作坊 · 本機工具</span><h1>戰鬥紀錄分析</h1><p className="lede">死掉之前發生了甚麼？用自己的 ACT 紀錄找出值得重看的片段。</p></div></section>
    <section className="log-private" aria-label="私隱保護"><span aria-hidden="true">◉</span><div><strong>紀錄只在你的瀏覽器內分析</strong><p>不會上傳或儲存戰鬥內容。清除、離開此頁或重新載入後，分析資料便會消失。</p></div></section>
    <section className="card log-panel" aria-labelledby="log-import-heading">
      <h2 id="log-import-heading">1. 匯入戰鬥紀錄</h2>
      <p>支援 ACT 的原始 Network_*.log 檔案（或同內容的 .txt），上限 20 MiB、300,000 行（含空白行）、100,000 筆事件。先選擇檔案，不需帳號或 API 金鑰。</p>
      <div className="log-file-controls">
        <label className="solid-btn log-file-label"><span>選擇本機檔案</span><input ref={fileInput} type="file" accept=".log,.txt" aria-label="選擇本機檔案" onChange={e=>{const file=e.currentTarget.files?.[0]; if(file) void load(file);}} /></label>
        <button type="button" className="ghost-btn" onClick={clear} disabled={!analysis&&!error&&!busy}>清除紀錄</button>
      </div>
      {busy && <p role="status">正在讀取及整理紀錄…</p>}
      {error && <p className="log-error" role="alert">{error}</p>}
      {analysis && <p role="status" className="muted">已辨識 {analysis.parsed.toLocaleString()} 行；略過 {analysis.skipped.toLocaleString()} 行不支援內容，{analysis.invalid.toLocaleString()} 行格式無效或時間逆序。</p>}
      <details className="log-how"><summary>怎樣取得自己的紀錄？</summary><ol><li>如你已經使用 ACT 及 FFXIV Plugin，在 ACT 的 Plugins → FFXIV Settings → Log file location 查看原始紀錄儲存位置。</li><li>找到 Network_版本_日期.log（不是 ACT 的 View Logs 或匯出報表）。太大的檔案可另存包含該場戰鬥的完整原始行片段。</li><li>在此頁選取檔案，再選戰鬥片段和角色。僅在你有權處理這些紀錄時匯入。</li></ol><p>目前不支援直接讀取 FFLogs 網址或 JSON 匯出。直接連接 FFLogs 需要註冊 OAuth 用戶端及遵守 API 限額；本站暫不使用外部帳號、API 或爬取。</p><a href="https://github.com/OverlayPlugin/cactbot/blob/main/docs/LogGuide.md" target="_blank" rel="noreferrer noopener">ACT 格式參考 ↗</a> · <a href="https://www.fflogs.com/api/docs" target="_blank" rel="noreferrer noopener">FFLogs API 說明 ↗</a></details>
    </section>
    {analysis && fight && <><section className="card log-panel" aria-labelledby="log-fight-heading"><h2 id="log-fight-heading">2. 選擇片段與角色</h2>
      <div className="log-select-grid"><label>戰鬥片段<select value={fightIndex} onChange={e=>{const i=Number(e.target.value);setFightIndex(i);setPlayer(players(analysis.fights[i])[0]?.id??"");setLimit(50); setDeathLimit(10);}}>{analysis.fights.map((f,i)=><option value={i} key={i}>{i+1}. {f.zone||"未知區域"} · {new Date(f.start).toLocaleString()} · {elapsed(f.end,f.start)}{f.kind==="outside"?" · 戰鬥外片段":f.kind==="segment"?" · 未分段紀錄":""}</option>)}</select></label>
      <label>角色<select value={player} onChange={e=>{setPlayer(e.target.value);setLimit(50); setDeathLimit(10);}}>{!actorList.length&&<option value="">沒有辨識到玩家</option>}{actorList.map(a=><option key={a.id} value={a.id}>{a.name} [{a.id}]{a.id===fight.self?" · 自己":""}{role(a.job)?` · ${role(a.job)}`:""}</option>)}</select></label></div>
      <p>{fight.kind==="outside" ? "離戰期間的觀察紀錄（260）：可能是其他人的戰鬥或戰鬥外事件，不代表一整場正式戰鬥。" : fight.kind==="combat" && fight.exactStart && fight.exactEnd ? "分段依據：遊戲戰鬥狀態（260）。" : "這是原始紀錄片段，開始或結束時間不完整；不能當成一整場正式戰鬥。"} {!fight.self&&" 未找到自己的角色標記（02），請自行選擇角色。"}</p>
      <div className="log-metrics"><div><strong>{deaths.length}</strong><span>觀察到的死亡</span></div><div><strong>{events.filter(e=>e.type==="resolve").length}</strong><span>效果同步</span></div><div><strong>{events.filter(e=>e.type==="status-add"||e.type==="status-remove").length}</strong><span>狀態變動</span></div></div>
    </section>
    <section className="card log-panel" aria-labelledby="log-death-heading"><h2 id="log-death-heading">3. 死亡前的時間線</h2>
      <p>每次死亡列出此前 10 秒內最多 15 筆與所選角色有關的原始紀錄。死亡來源是封包記載的來源，不代表真正失誤或原因。</p>
      {!deaths.length && <p className="muted">這個片段沒有所選角色的死亡紀錄；這不代表沒有失誤。</p>}
      {repeated.length>0 && <div className="log-private"><div><strong>值得回看的重複觀察</strong><p>{repeated.map(([s,n])=><span key={s} className="log-repeat">{actorName(fight,s)} [{s}] ×{n}</span>)} </p><p>以上只是重複出現的死亡來源，不是機制原因判定。</p></div></div>}
      {deaths.slice(0,deathLimit).map((d,i)=><details className="log-death" key={d.line} open={i===0?true:undefined}><summary>{elapsed(d.t,fight.start)} · {actorName(fight,d.source)} · #{d.line}</summary>{deathContext(fight,player,d).length ? <ol className="log-events">{deathContext(fight,player,d).map(e=><EventRow event={e} fight={fight} key={e.line}/>)}</ol> : <p className="muted">死亡前沒有足夠的相關事件。</p>}<ol className="log-events"><EventRow event={d} fight={fight}/></ol></details>)}
      {deaths.length>deathLimit&&<button type="button" className="ghost-btn" onClick={()=>setDeathLimit(l=>l+10)}>顯示更多死亡紀錄</button>}
    </section>
    <section className="card log-panel" aria-labelledby="log-events-heading"><h2 id="log-events-heading">4. 角色事件／減傷檢視</h2>
      <p>狀態增減與護盾可供核對減傷，但不自動認定減傷缺失。快照不等於傷害已生效；本工具僅使用 37 效果同步的更新 HP，配對需同一片段、相同序號及目標且沒有歧義。未配對事件不補猜傷害或來源。</p>
      <label className="log-filter">事件類型<select value={filter} onChange={e=>{setFilter(e.target.value as typeof filter);setLimit(50); setDeathLimit(10);}}><option value="all">所有觀察</option><option value="status">狀態變動</option><option value="resolve">效果同步／HP／護盾</option><option value="cast">讀條及快照</option><option value="death">死亡</option></select></label>
      <p className="muted">顯示 {Math.min(limit,shown.length)} / {shown.length} 筆事件，較新事件在前。</p>
      <ol className="log-events">{shown.slice(-limit).reverse().map(e=><EventRow event={e} fight={fight} key={e.line}/>)}</ol>
      {shown.length>limit&&<button type="button" className="ghost-btn" onClick={()=>setLimit(l=>l+50)}>顯示更多事件</button>}
    </section></>}
    <p className="workshop-note">紀錄內容可能不完整。本工具不計算 DPS、排名、精確站位或責任，不視未記錄的事件為未執行。名稱來自原始紀錄語系。</p>
  </main>;
}
