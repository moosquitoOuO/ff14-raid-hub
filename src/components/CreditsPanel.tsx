import { siteConfig } from "../data/siteConfig";

export function CreditsPanel() {
  return (
    <section className="credits-panel" aria-labelledby="credits-heading">
      <h2 id="credits-heading">編輯名單 / 製作團隊</h2>
      <p className="muted">
        {siteConfig.raidGroupName}固定團攻略站。之後若有新編輯，可直接加入這份名單。
      </p>
      <ul className="credits-list">
        {siteConfig.editors.map((editor) => (
          <li key={editor.name}>
            <strong>{editor.name}</strong>
            <span className="muted">　{editor.role}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
