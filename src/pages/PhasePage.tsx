import { useLayoutEffect, useRef } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { phaseFeedbackPath } from "./FeedbackPage";
import { GuideReader } from "../components/GuideReader";
import { PhaseNavigation } from "../components/PhaseNavigation";
import { SimulatorHost } from "../components/SimulatorHost";
import { getPhase, getRaid } from "../data/raids";
import type { ThemeKind } from "../hooks/useTheme";

type PhasePageProps = {
  theme: ThemeKind;
};

export function PhasePage({ theme }: PhasePageProps) {
  const { raidId = "", phaseId = "", view } = useParams();
  const location = useLocation();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const focusPhaseHeading = location.state?.focusPhaseHeading === true;

  useLayoutEffect(() => {
    if (focusPhaseHeading) titleRef.current?.focus({ preventScroll: true });
  }, [location.key, focusPhaseHeading]);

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

  const currentView = view === "sim" || (!phase.guide && phase.simulator) ? "sim" : "guide";

  if (!phase.guide && phase.simulator && view !== "sim") {
    return <Navigate to={`/raid/${raid.id}/${phase.id}/sim`} replace />;
  }

  if (view === "sim" && !phase.simulator && phase.guide) {
    return <Navigate to={`/raid/${raid.id}/${phase.id}/guide`} replace />;
  }

  if (currentView === "sim" && phase.simulator) {
    return <SimulatorHost raid={raid} phase={phase} theme={theme} />;
  }

  if (!phase.guide) {
    if (phase.simulator) {
      return <Navigate to={`/raid/${raid.id}/${phase.id}/sim`} replace />;
    }
    return (
      <main className="page">
        <h1>
          {phase.code} {phase.name}
        </h1>
        <p>這個階段目前沒有圖文攻略。</p>
        <Link to={`/raid/${raid.id}`}>回階段總覽</Link>
      </main>
    );
  }

  return (
    <main className="page">
      <section className="phase-hero">
        <div>
          <Link className="back-link" to={`/raid/${raid.id}`}>
            返回階段總覽
          </Link>
          <span className="eyebrow">
            {raid.shortName} · {phase.code}
          </span>
          <h1 ref={titleRef} tabIndex={-1}>{phase.name}</h1>
        </div>
        <div className="card-actions">
          <Link className="ghost-btn" to={phaseFeedbackPath(raid.id, phase.id, "guide")}>回報問題</Link>
          <div className="tab-row">
            <Link className="active" aria-current="page" to={`/raid/${raid.id}/${phase.id}/guide`}>
              攻略
            </Link>
            {phase.simulator ? (
              <Link to={`/raid/${raid.id}/${phase.id}/sim`}>模擬器</Link>
            ) : null}
          </div>
        </div>
      </section>
      <PhaseNavigation raid={raid} phase={phase} view="guide" position="top" />
      <GuideReader
        key={`${raid.id}/${phase.id}`}
        markdown={phase.guide.markdown}
        imageBase={phase.guide.imageBase}
      />
      <PhaseNavigation raid={raid} phase={phase} view="guide" position="bottom" />
    </main>
  );
}
