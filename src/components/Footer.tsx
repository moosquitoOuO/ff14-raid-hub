import { Link } from "react-router-dom";
import { siteCreditLine } from "../data/siteConfig";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="muted">{siteCreditLine}</div>
        <Link to="/feedback">回報問題</Link>
      </div>
    </footer>
  );
}
