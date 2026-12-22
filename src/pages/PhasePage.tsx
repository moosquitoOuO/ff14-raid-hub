import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { phaseFeedbackPath } from "./FeedbackPage";
import { GuideReader } from "../components/GuideReader";
import { PhaseNavigation } from "../components/PhaseNavigation";
import { SimulatorHost } from "../components/SimulatorHost";
import { getPhase, getRaid } from "../data/raids";
import type { ThemeKind } from "../hooks/useTheme";
import { canonicalGuideAnchor, extractToc, playerFacingMarkdown } from "../lib/markdown";

type PhasePageProps = {
  theme: ThemeKind;
};

function decodeLegacySection(hash: string): string {
  try { return decodeURIComponent(hash.slice(1)); } catch { return ""; }
}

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
  const guideKey = `${raidId}/${phaseId}`;
  const [reading, setReading] = useState<{ guideKey: string; id: string } | null>(null);
  const reportSectionChange = useCallback((id: string) => {
    setReading((current) => current?.guideKey === guideKey && current.id === id ? current : { guideKey, id });
  }, [guideKey]);
  const guideMarkdown = phase?.guide?.markdown;
  const guideToc = useMemo(() => guideMarkdown ? extractToc(playerFacingMarkdown(guideMarkdown)) : [], [guideMarkdown]);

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

  const explicitSection = canonicalGuideAnchor(new URLSearchParams(location.search).get("section") || decodeLegacySection(location.hash));
  const currentSection = reading?.guideKey === guideKey ? reading.id : "";
  const section = guideToc.find(({ id }) => id === currentSection)?.id
    ?? guideToc.find(({ id }) => id === explicitSection)?.id;
  const feedbackHref = phaseFeedbackPath(raid.id, phase.id, "guide", section);

  return (
    <main className="page guide-page">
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
          <Link className="ghost-btn" to={feedbackHref}>回報問題</Link>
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
        feedbackHref={feedbackHref}
        onSectionChange={reportSectionChange}
      />
      <PhaseNavigation raid={raid} phase={phase} view="guide" position="bottom" />
    </main>
  );
}
