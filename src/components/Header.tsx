import { Link, NavLink, useMatch } from "react-router-dom";
import { getRaid } from "../data/raids";
import { raidCategories } from "../data/raidCategories";
import { siteConfig, siteFullTitle } from "../data/siteConfig";
import type { ThemeKind } from "../hooks/useTheme";
import { assetUrl } from "../lib/assetUrl";

type HeaderProps = {
  theme: ThemeKind;
  onToggleTheme: () => void;
};

export function Header({ theme, onToggleTheme }: HeaderProps) {
  const isHome = useMatch("/");
  const match = useMatch("/raid/:raidId/*");
  const savageSeriesMatch = useMatch("/category/savage/:seriesId");
  const currentRaid = match?.params.raidId ? getRaid(match.params.raidId) : undefined;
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
          {isHome && <NavLink className="nav-link" to="/" end>首頁</NavLink>}
          {raidCategories.map(({ id, name }) => (
            <NavLink key={id} className={`nav-link${(currentRaid?.category === id || (id === "savage" && savageSeriesMatch)) ? " nav-current-category" : ""}`}
              to={`/category/${id}`} end>{name}</NavLink>
          ))}
          <NavLink className="nav-link workshop-nav-link" to="/workshop" aria-label="璃娜的工作坊">
            <span className="workshop-nav-full">璃娜的工作坊</span>
            <span className="workshop-nav-short" aria-hidden="true">工作坊</span>
          </NavLink>
          {isHome && <NavLink className="nav-link" to="/gallery">固團相簿</NavLink>}
          {currentRaid && (
            <NavLink className="nav-link raid-nav-current" to={`/raid/${currentRaid.id}`} end aria-label={currentRaid.name}>
              <span className="raid-nav-full">{currentRaid.name}</span>
              <span className="raid-nav-short" aria-hidden="true">{currentRaid.shortName}</span>
            </NavLink>
          )}
        </nav>
        {isHome && <Link className="home-feedback" to="/feedback">回報問題</Link>}
        {(isEnglish || import.meta.env.VITE_DUAL_LOCALE === "1") && (
          <a className="locale-toggle" href={localeHref.href}
            lang={isEnglish ? "zh-Hant" : "en"} aria-label={isEnglish ? "Switch to Traditional Chinese" : "Switch to English"}
            title={isEnglish ? "切換繁體中文（會重新載入模擬器）" : "切換 English（會重新載入模擬器）"}>
            {isEnglish ? "繁中" : "EN"}
          </a>
        )}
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
    </header>
  );
}
