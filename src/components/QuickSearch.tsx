import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { buildSearchIndex, queryEntries, type SearchEntry } from "../lib/searchIndex";
import { readRecentPractice, resumeHref } from "../lib/practiceHistory";

const kindLabel: Record<SearchEntry["kind"],string> = { guide: "攻略", "2d": "2D", "3d": "3D", raid: "副本" };

export function QuickSearch() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const results = useMemo(() => open && query.trim() ? queryEntries(query, buildSearchIndex()) : [], [query, open]);
  const navigate = useNavigate();
  const location = useLocation();
  const recent = open ? readRecentPractice() : null;
  const close = () => { dialogRef.current?.close(); setOpen(false); };
  const show = () => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    setQuery(""); setActive(0); setOpen(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  };
  useEffect(() => { close(); }, [location.pathname, location.search]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const el = event.target;
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.isComposing || event.key !== "/") return;
      if (el instanceof HTMLElement && (el.closest("input,textarea,select,[contenteditable],dialog") || el.isContentEditable)) return;
      event.preventDefault(); show();
    };
    window.addEventListener("keydown", key);
    window.addEventListener("raid-quick-search", show);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("raid-quick-search", show); };
  }, []);
  useEffect(() => {
    if (open && results[active]) dialogRef.current?.querySelector<HTMLElement>(`[data-result-index="${active}"]`)?.scrollIntoView({block:"nearest", behavior:"instant"});
  }, [active, open, results]);
  const go = (entry: SearchEntry) => { close(); navigate(entry.path); };
  return <>
    <button ref={triggerRef} className="header-search" type="button" onClick={show} aria-label="快速搜尋" title="快速搜尋 /">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.5"/><path d="m16 16 4.2 4.2"/></svg><span>搜尋</span><kbd>/</kbd>
    </button>
    <dialog ref={dialogRef} className="search-dialog" aria-labelledby="quick-search-title"
      onClose={() => { setOpen(false); triggerRef.current?.focus({preventScroll:true}); }}
      onCancel={event => { event.preventDefault(); close(); }}
      onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); } }}
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <div className="search-inner">
        <div className="search-top"><h2 id="quick-search-title">全站搜尋</h2><button type="button" className="ghost-btn" onClick={close}>關閉 <kbd>Esc</kbd></button></div>
        <label className="search-input-label" htmlFor="quick-search-input">搜尋副本、機制、打法或模擬器</label>
        <input ref={inputRef} id="quick-search-input" autoComplete="off" value={query} placeholder="例如 1211、斷絕、火雷圈" type="search"
          onChange={event => { setQuery(event.currentTarget.value); setActive(0); }}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              if (results.length) setActive(i => (i + (event.key === "ArrowDown" ? 1 : -1) + results.length) % results.length);
            }
            if (event.key === "Enter" && results[active]) { event.preventDefault(); go(results[active]); }
          }} />
        <div className="search-results" aria-live="polite">
          {results.length ? <ul>{results.map((entry,i) => <li key={entry.path} data-result-index={i} className={active === i ? "active" : ""}>
            <Link to={entry.path} onClick={close} onMouseEnter={() => setActive(i)}><span><strong>{entry.title}</strong><small>{entry.detail}</small></span><span className="result-kind">{kindLabel[entry.kind]} ›</span></Link>
          </li>)}</ul> : query.trim() ? <p>找不到符合的內容，試試別的副本或機制名稱。</p> :
            <div className="search-empty"><p>可用上下方向鍵選擇結果，再按 Enter 開啟。</p>{recent && <Link className="recent-result" to={resumeHref(recent)} onClick={close}>繼續上次練習 · {recent.title} ›</Link>}</div>}
        </div>
      </div>
    </dialog>
  </>;
}
