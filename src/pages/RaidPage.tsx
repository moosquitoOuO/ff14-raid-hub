import { Link, useParams } from "react-router-dom";
import { getRaid } from "../data/raids";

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

  if (raid.status !== "live") {
    return (
      <main className="page">
        <section className="coming-soon">
          <span className="status-pill status-soon">籌備中 / Coming Soon</span>
          <h1>
            {raid.name}（{raid.shortName}）
          </h1>
          <p>{raid.summary}</p>
          <Link className="ghost-btn" to="/">
            回副本總覽
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="page">
      <section className="hero-panel">
        <span className="eyebrow">{raid.shortName}</span>
        <h1>
          {raid.name}
        </h1>
        <p className="lede">{raid.englishName}</p>
        <p className="muted">{raid.summary}</p>
      </section>

      <div className="section-head">
        <h2 className="section-title">五階段路線圖</h2>
      </div>
      <div className="roadmap">
        {raid.phases.map((phase) => {
          const live = phase.status === "live";
          const defaultView = phase.guide ? "guide" : phase.simulator ? "sim" : "";
          return (
            <article key={phase.id} className="roadmap-item">
              <div className="roadmap-code">{phase.code}</div>
              <div>
                <strong>
                  {phase.name}
                </strong>
                <div className="muted">{phase.subtitle}</div>
                <p>{phase.summary}</p>
                {phase.status !== "live" && phase.guideSlotReady ? (
                  <div className="slot-note">圖文攻略欄位已就緒，之後可直接補上。</div>
                ) : null}
              </div>
              <div className="card-actions">
                {live && defaultView ? (
                  <Link className="solid-btn" to={`/raid/${raid.id}/${phase.id}/${defaultView}`}>
                    {phase.guide ? "閱讀攻略" : "開啟模擬器"}
                  </Link>
                ) : (
                  <span className="status-pill status-soon">籌備中 / Coming Soon</span>
                )}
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
