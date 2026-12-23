import { Link } from "react-router-dom";
import { siteConfig, siteCreditLine, siteReviewCreditLine } from "../data/siteConfig";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="muted footer-credits">
          <span className="footer-credit-editors">{siteCreditLine}</span>
          <span className="footer-credit-reviewers">{siteReviewCreditLine}</span>
        </div>
        <Link to="/feedback">回報問題</Link>
        <p className="site-disclaimer">{siteConfig.disclaimer}</p>
      </div>
    </footer>
  );
}
