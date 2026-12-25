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
        <p className="site-disclaimer site-analytics-notice">瀏覽統計：本站使用 Cloudflare Web Analytics 統計公開頁面的造訪及載入效能，不以 Cookie 追蹤個別訪客，不傳送回報或許願的填寫內容；統計僅供站主查看。</p>
      </div>
    </footer>
  );
}
