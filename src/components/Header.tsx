import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useMatch } from "react-router-dom";
import { getRaid } from "../data/raids";
import { raidCategories } from "../data/raidCategories";
import { siteConfig, siteFullTitle } from "../data/siteConfig";
import type { ThemeKind } from "../hooks/useTheme";
import { assetUrl } from "../lib/assetUrl";
import { QuickSearch } from "./QuickSearch";
import { useMotionPreference } from "../hooks/useMotionPreference";

type HeaderProps = {
  theme: ThemeKind;
  onToggleTheme: () => void;
};

export function Header({ theme, onToggleTheme }: HeaderProps) {
  const { explicit, reduced, toggleMotion } = useMotionPreference();
  const isHome = useMatch("/");
  const { pathname } = useLocation();
  const [raidMenuMode, setRaidMenuMode] = useState<"closed" | "hover" | "pinned">("closed");
  const raidMenuRef = useRef<HTMLDivElement>(null);
  const raidMenuButtonRef = useRef<HTMLButtonElement>(null);
  const raidMenuOpen = raidMenuMode !== "closed";
  useLayoutEffect(() => { setRaidMenuMode("closed"); }, [pathname]);
  useEffect(() => {
    if (!raidMenuOpen) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !raidMenuRef.current?.contains(event.target)) {
        setRaidMenuMode("closed");
      }
    };
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const focusInside = raidMenuRef.current?.contains(document.activeElement);
      setRaidMenuMode("closed");
      if (focusInside) {
        event.preventDefault();
        raidMenuButtonRef.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [raidMenuOpen]);
  const match = useMatch("/raid/:raidId/*");
  const currentRaid = match?.params.raidId ? getRaid(match.params.raidId) : undefined;
  const activeCategory = currentRaid?.category ?? raidCategories.find(({ id }) =>
    pathname === `/category/${id}` || pathname.startsWith(`/category/${id}/`))?.id;
  const isEnglish = document.documentElement.lang === "en";
  const localeHref = new URL(isEnglish ? "../" : "./en/", window.location.href);
  localeHref.hash = window.location.hash;
  localeHref.search = window.location.search;
  const themeLabel = theme === "dark" ? "切換淺色模式" : "切換深色模式";

  return (
    <header className="site-header">
      <Link className="brand-lockup" to="/" aria-label={siteFullTitle}>
        <img className="brand-mark" src={assetUrl("favicon.svg?v=compass-1")} style={{ colorScheme: theme }} alt="" />
        <span className="brand-copy">
          <span className="brand-title">{siteConfig.raidGroupName}</span>
        </span>
      </Link>
      <div className="header-actions">
        <nav className="header-nav" aria-label="網站導覽">
          <div className="raid-dropdown" ref={raidMenuRef}
            onPointerEnter={event => {
              if (event.pointerType === "mouse") {
                setRaidMenuMode(mode => mode === "closed" ? "hover" : mode);
              }
            }}
            onPointerLeave={event => {
              // Pointer-origin focus often remains on the trigger after clicking a link.
              // Only actual keyboard focus on an option should retain a transient disclosure.
              const focusedOption = document.activeElement?.matches(".raid-dropdown-option:focus-visible") && raidMenuRef.current?.contains(document.activeElement);
              if (event.pointerType === "mouse" && !focusedOption) {
                setRaidMenuMode(mode => mode === "hover" ? "closed" : mode);
              }
            }}
            onBlur={event => {
              if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
                setRaidMenuMode("closed");
              }
            }}
            onKeyDown={event => {
              if (event.key === "Escape" && raidMenuOpen) {
                event.preventDefault();
                event.stopPropagation();
                setRaidMenuMode("closed");
                raidMenuButtonRef.current?.focus({ preventScroll: true });
              }
            }}>
            <button type="button" className={`nav-link raid-dropdown-trigger${activeCategory ? " nav-current-category" : ""}`}
              ref={raidMenuButtonRef} aria-expanded={raidMenuOpen} aria-controls="raid-category-options"
              onClick={() => setRaidMenuMode(mode => mode === "pinned" ? "closed" : "pinned")}
              onKeyDown={event => {
                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  event.preventDefault();
                  const last = event.key === "ArrowUp";
                  setRaidMenuMode("pinned");
                  requestAnimationFrame(() => {
                    const links = raidMenuRef.current?.querySelectorAll<HTMLAnchorElement>(".raid-dropdown-option");
                    if (links?.length) links[last ? links.length - 1 : 0]?.focus({ preventScroll: true });
                  });
                }
              }}>
              <span>副本攻略</span>
              <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m4 6 4 4 4-4"/></svg>
            </button>
            <ul id="raid-category-options" className="raid-dropdown-options" hidden={!raidMenuOpen}>
              {raidCategories.map(({ id, name }) => {
                const active = activeCategory === id;
                const route = `/category/${id}`;
                return (
                  <li key={id}>
                    <Link className="raid-dropdown-option" to={route}
                      aria-current={active ? pathname === route ? "page" : "location" : undefined}
                      onClick={() => {
                        raidMenuButtonRef.current?.focus({ preventScroll: true });
                        setRaidMenuMode("closed");
                      }}>
                      <span>{name}</span>
                      {active && <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 8 3 3 7-7"/></svg>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
          <NavLink className="nav-link workshop-nav-link" to="/workshop" aria-label="璃娜的工作坊">
            <span className="workshop-nav-full">璃娜的工作坊</span>
            <span className="workshop-nav-short" aria-hidden="true">工作坊</span>
          </NavLink>
          {isHome && <NavLink className="nav-link header-icon-link header-gallery" to="/gallery"
            aria-label="固團相簿" title="固團相簿">
            <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <rect x="6" y="3" width="15" height="15" rx="2" />
              <path d="m6 14 4.6-4.6 4 4L17 11l4 4" />
              <circle cx="16" cy="7.5" r="1" />
              <path d="M3 7v12a2 2 0 0 0 2 2h12" />
            </svg>
          </NavLink>}
          {currentRaid && (
            <NavLink className="nav-link raid-nav-current" to={`/raid/${currentRaid.id}`} end aria-label={currentRaid.name} title={currentRaid.name}>
              <span className="raid-nav-full">{currentRaid.name}</span>
              <span className="raid-nav-short" aria-hidden="true">{currentRaid.shortName}</span>
            </NavLink>
          )}
        </nav>
        <div className="header-tools">
          <QuickSearch />
          {isHome && <Link className="home-feedback header-icon-link" to="/feedback" aria-label="回報問題" title="回報問題">
            <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.5 11.3a7.8 7.8 0 0 1-8.1 7.7 9.4 9.4 0 0 1-2.8-.4L5 21l.9-4.7a7.3 7.3 0 0 1-1.7-5A7.8 7.8 0 0 1 12.4 3.5a7.8 7.8 0 0 1 8.1 7.8Z"/>
              <path d="M12.4 7.2v4.4m0 3h.01"/>
            </svg>
          </Link>}
          {(isEnglish || import.meta.env.VITE_DUAL_LOCALE === "1") && (
            <a className="locale-toggle" href={localeHref.href}
              lang={isEnglish ? "zh-Hant" : "en"} aria-label={isEnglish ? "Switch to Traditional Chinese" : "Switch to English"}
              title={isEnglish ? "切換繁體中文（會重新載入模擬器）" : "切換 English（會重新載入模擬器）"}>
              {isEnglish ? "繁中" : "EN"}
            </a>
          )}
          <button type="button" className="motion-toggle" aria-label="減少動態效果" title={reduced ? "減少動態效果：開啟（包含系統偏好）" : "減少動態效果：關閉"} aria-pressed={explicit} onClick={toggleMotion}>
            <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M4 6h10m-6 6h12M4 18h10"/><path d="m17 4 3 2-3 2m-9 8 3 2-3 2"/></svg>
          </button>
          <button type="button" className="theme-toggle theme-icon-toggle" onClick={onToggleTheme}
            aria-label={themeLabel} title={themeLabel}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              {theme === "dark" ? <>
                <circle cx="12" cy="12" r="4.2" />
                <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
              </> : <path d="M20.8 15.2A8.8 8.8 0 0 1 8.8 3.2 8.8 8.8 0 1 0 20.8 15.2Z" />}
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
