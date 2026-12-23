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
        <button type="button" className="theme-toggle" onClick={onToggleTheme}>
          {theme === "dark" ? "淺色主題" : "深色主題"}
        </button>
      </div>
    </header>
  );
}
