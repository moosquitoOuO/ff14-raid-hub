import { Link } from "react-router-dom";
import { siteConfig, siteFullTitle } from "../data/siteConfig";
import type { ThemeKind } from "../hooks/useTheme";
import { assetUrl } from "../lib/assetUrl";

type HeaderProps = {
  theme: ThemeKind;
  onToggleTheme: () => void;
};

export function Header({ theme, onToggleTheme }: HeaderProps) {
  return (
    <header className="site-header">
      <Link className="brand-lockup" to="/" aria-label={siteFullTitle}>
        <img className="brand-mark" src={assetUrl("favicon.svg")} alt="" />
        <span className="brand-copy">
          <span className="brand-group">{siteConfig.raidGroupName}</span>
          <span className="brand-title">{siteConfig.siteTitle}</span>
        </span>
      </Link>
      <div className="header-actions">
        <Link className="nav-link" to="/">
          副本總覽
        </Link>
        <Link className="nav-link" to="/raid/tea">
          絕亞歷山大
        </Link>
        <button type="button" className="theme-toggle" onClick={onToggleTheme}>
          {theme === "dark" ? "淺色主題" : "深色主題"}
        </button>
      </div>
    </header>
  );
}
