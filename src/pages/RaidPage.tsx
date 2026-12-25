import { Link, useParams } from "react-router-dom";
import { raidCategories } from "../data/raidCategories";
import { getRaid, livePhases, liveRaids } from "../data/raids";
import { workshopForPhase } from "../lib/workshopRoute";

export function RaidPage() {
  const { raidId = "" } = useParams();
  const raid = getRaid(raidId);

  if (!raid) {
    return (
      <main className="page">
        <p>找不到這個副本。</p>
        <Link to="/">回總覽</Link>
      </main>
    );
  }

  const phases = livePhases(raid);
  const category = raidCategories.find(({ id }) => id === raid.category);
  const categoryPath = raid.savageSeries ? `/category/savage/${raid.savageSeries}` : `/category/${raid.category}`;
  const peers = liveRaids().filter(item => item.category === raid.category && (!raid.savageSeries || item.savageSeries === raid.savageSeries));
  return (
    <main className="page raid-overview editorial-raid">
      <nav className="editorial-breadcrumb" aria-label="頁面路徑">
        <Link to="/">首頁</Link><span aria-hidden="true">/</span>
        <Link to={categoryPath}>{category?.name}</Link><span aria-hidden="true">/</span>
        <span aria-current="page">{raid.name}</span>
      </nav>
      <section className="editorial-raid-title">
        <div>
          <h1>{raid.name}</h1>
          <p className="lede">{raid.englishName}</p>
          <p className="raid-hero-summary">{raid.summary}</p>
        </div>
        <span className="editorial-raid-code" aria-hidden="true">{raid.shortName}</span>
      </section>
      <div className="editorial-overview-grid">
        <nav className="editorial-raid-index" aria-label="副本目錄">
          <h2>{category?.name} · <span>目錄</span></h2>
          <ul>{peers.map(item => <li key={item.id}><Link to={`/raid/${item.id}`} aria-current={item.id === raid.id ? "page" : undefined}><span>{item.shortName}</span>{item.name}</Link></li>)}</ul>
          <Link className="back-link" to={categoryPath}>返回{raid.savageSeries ? "系列" : category?.name}目錄</Link>
        </nav>
        <section className="editorial-roadmap-section" aria-labelledby="raid-roadmap-title">
          <div className="section-head">
            <h2 id="raid-roadmap-title" className="section-title">攻略階段</h2><span className="muted">{phases.length} 個階段</span>
          </div>
          <div className="roadmap">
            {phases.map((phase) => {
              const workshop = workshopForPhase(raid.id, phase.id);
              return (
                <article key={phase.id} className="roadmap-item">
                  <div className="roadmap-code">{phase.code}</div>
                  <div className="roadmap-copy">
                    <h3>{phase.name}</h3>
                    <div className="muted">{phase.subtitle}</div>
                    <p>{phase.summary}</p>
                  </div>
                  <div className="card-actions">
                    {phase.guide ? <Link className="solid-btn" to={`/raid/${raid.id}/${phase.id}/guide`}>閱讀攻略</Link> : null}
                    {phase.simulator ? <Link className="ghost-btn" to={`/raid/${raid.id}/${phase.id}/sim`}>2D 練習</Link> : null}
                    {workshop ? <Link className="ghost-btn" to={`/workshop/${workshop.id}`}>3D 工坊</Link> : null}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
