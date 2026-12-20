import { Link, useParams } from "react-router-dom";
import { GuideReader } from "../components/GuideReader";
import { SimulatorHost } from "../components/SimulatorHost";
import { getPhase, getRaid } from "../data/raids";
import type { ThemeKind } from "../hooks/useTheme";

type PhasePageProps = {
  theme: ThemeKind;
};

export function PhasePage({ theme }: PhasePageProps) {
  const { raidId = "", phaseId = "", view } = useParams();
  const raid = getRaid(raidId);
  const phase = raid ? getPhase(raidId, phaseId) : undefined;

  if (!raid || !phase) {
    return (
      <main className="page">
        <p>找不到這個階段。</p>
        <Link to="/">回總覽</Link>
      </main>
    );
  }

  if (phase.status !== "live") {
    return (
      <main className="page">
        <section className="coming-soon">
          <span className="status-pill status-soon">籌備中 / Coming Soon</span>
          <h1>
            {phase.code} {phase.name}
          </h1>
          <p className="muted">{phase.subtitle}</p>
          <p>{phase.summary}</p>
          <p className="slot-note">此階段已預留攻略與模擬器欄位，內容完成後即可接入。</p>
          <Link className="ghost-btn" to={`/raid/${raid.id}`}>
            回階段總覽
          </Link>
        </section>
      </main>
    );
  }

  const currentView = view === "sim" || (!phase.guide && phase.simulator) ? "sim" : "guide";

  if (currentView === "sim") {
    return <SimulatorHost raid={raid} phase={phase} theme={theme} />;
  }

  if (!phase.guide) {
    return (
      <main className="page">
        <section className="coming-soon">
          <h1>
            {phase.code} {phase.name}
          </h1>
          <p>這個階段目前沒有圖文攻略。</p>
        </section>
      </main>
    );
  }

  return (
    <main className="page">
      <section className="phase-hero">
        <div>
          <span className="eyebrow">
            {raid.shortName} · {phase.code}
          </span>
          <h1>
            {phase.name}
          </h1>
          <p className="muted">{phase.guide.title}</p>
        </div>
        <div className="card-actions">
          <div className="tab-row">
            <Link className="active" to={`/raid/${raid.id}/${phase.id}/guide`}>
              圖文攻略
            </Link>
            {phase.simulator ? (
              <Link to={`/raid/${raid.id}/${phase.id}/sim`}>模擬器</Link>
            ) : null}
          </div>
          {phase.simulator ? (
            <Link className="solid-btn" to={`/raid/${raid.id}/${phase.id}/sim`}>
              切換到本階段模擬器
            </Link>
          ) : null}
        </div>
      </section>
      <GuideReader markdown={phase.guide.markdown} imageBase={phase.guide.imageBase} />
    </main>
  );
}
