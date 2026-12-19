import { siteConfig, siteFullTitle } from "../data/siteConfig";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div>
          <strong>{siteFullTitle}</strong>
          <div className="muted">固定團：{siteConfig.raidGroupName}</div>
        </div>
        <div>
          <div>編輯名單</div>
          <div className="muted">{siteConfig.editors.map((editor) => editor.name).join("、")}</div>
        </div>
      </div>
    </footer>
  );
}
