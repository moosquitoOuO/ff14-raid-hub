import { Link, useParams } from "react-router-dom";
import { RaidCrest } from "../components/RaidCrest";
import { raidCategories } from "../data/raidCategories";
import { getRaid, livePhases } from "../data/raids";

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

  return (
    <main className="page raid-overview">
      {category && <Link className="back-link" to={raid.savageSeries ? `/category/savage/${raid.savageSeries}` : `/category/${category.id}`}>返回{raid.savageSeries ? "系列" : category.name}目錄</Link>}
      <section className="hero-panel raid-hero" data-raid={raid.id}>
        <RaidCrest raidId={raid.id} />
        <span className="eyebrow">{raid.shortName}</span>
        <h1>{raid.name}</h1>
        <p className="lede">{raid.englishName}</p>
        <p className="raid-hero-summary">{raid.summary}</p>
      </section>

      <div className="section-head">
        <div><p className="section-kicker">ENCOUNTER ROADMAP</p><h2 className="section-title">攻略階段</h2></div><span className="muted">{phases.length} 個階段</span>
      </div>
      <div className="roadmap">
        {phases.map((phase) => {
          const defaultView = phase.guide ? "guide" : phase.simulator ? "sim" : "";
          return (
            <article key={phase.id} className="roadmap-item">
              <div className="roadmap-code">{phase.code}</div>
              <div>
                <h3>{phase.name}</h3>
                <div className="muted">{phase.subtitle}</div>
                <p>{phase.summary}</p>
              </div>
              <div className="card-actions">
                {defaultView ? (
                  <Link className="solid-btn" to={`/raid/${raid.id}/${phase.id}/${defaultView}`}>
                    {phase.guide ? "閱讀攻略" : "開啟模擬器"}
                  </Link>
                ) : null}
                {phase.guide && phase.simulator ? (
                  <Link className="ghost-btn" to={`/raid/${raid.id}/${phase.id}/sim`}>
                    模擬器
                  </Link>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}
