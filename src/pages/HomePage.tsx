import { Link } from "react-router-dom";
import { CreditsPanel } from "../components/CreditsPanel";
import { raids } from "../data/raids";
import { siteConfig } from "../data/siteConfig";

export function HomePage() {
  return (
    <main className="page">
      <section className="hero-panel">
        <span className="eyebrow">{siteConfig.raidGroupName}</span>
        <h1>{siteConfig.siteTitle}</h1>
        <p className="lede">{siteConfig.tagline}</p>
        <p className="muted">目前開放：絕亞歷山大討滅戰（TEA）。其餘絕本欄位已排好，之後可直接接入。</p>
      </section>

      <div className="section-head">
        <h2 className="section-title">副本目錄</h2>
      </div>
      <div className="raid-grid">
        {raids.map((raid) => {
          const live = raid.status === "live";
          const body = (
            <>
              <div>
                <span className={`status-pill ${live ? "status-live" : "status-soon"}`}>
                  {live ? "開放中" : "籌備中"}
                </span>
              </div>
              <h3>
                {raid.name}（{raid.shortName}）
              </h3>
              <p className="muted">{raid.englishName}</p>
              <p>{raid.summary}</p>
              <div className="card-actions">
                <span className={live ? "solid-btn" : "ghost-btn"}>{live ? "進入副本" : "欄位已預留"}</span>
              </div>
            </>
          );
          return live ? (
            <Link key={raid.id} className="raid-card" to={`/raid/${raid.id}`}>
              {body}
            </Link>
          ) : (
            <article key={raid.id} className="raid-card">
              {body}
            </article>
          );
        })}
      </div>

      <div style={{ height: 24 }} />
      <CreditsPanel />
    </main>
  );
}
