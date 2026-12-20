import { Link } from "react-router-dom";
import { liveRaids } from "../data/raids";
import { siteConfig } from "../data/siteConfig";

export function HomePage() {
  const raids = liveRaids();

  return (
    <main className="page">
      <section className="hero-panel">
        <span className="eyebrow">{siteConfig.raidGroupName}</span>
        <h1>{siteConfig.siteTitle}</h1>
        <p className="lede">{siteConfig.tagline}</p>
      </section>

      <div className="section-head">
        <h2 className="section-title">副本目錄</h2>
      </div>
      <div className="raid-grid">
        {raids.map((raid) => (
          <Link key={raid.id} className="raid-card" to={`/raid/${raid.id}`}>
            <h3>
              {raid.name}（{raid.shortName}）
            </h3>
            <p className="muted">{raid.englishName}</p>
            <p>{raid.summary}</p>
            <div className="card-actions">
              <span className="solid-btn">進入副本</span>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
