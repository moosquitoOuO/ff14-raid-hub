import { lazy, Suspense, useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { phaseFeedbackPath } from "./FeedbackPage";
const RoleFocus = lazy(() => import("../components/RoleFocus").then(module => ({ default: module.RoleFocus })));
import { GuideReader } from "../components/GuideReader";
import { PhaseNavigation, phaseDestination } from "../components/PhaseNavigation";
import { SimulatorHost } from "../components/SimulatorHost";
import { getPhase, getRaid, livePhases } from "../data/raids";
import type { ThemeKind } from "../hooks/useTheme";
import { workshopForPhase } from "../lib/workshopRoute";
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

  const workshop = workshopForPhase(raid.id, phase.id);
  const phaseIndex = <>
    <h2><Link to={`/raid/${raid.id}`}>{raid.name}</Link></h2>
    <ul>{livePhases(raid).filter(item => item.guide || item.simulator).map(item => {
      const dest = phaseDestination(raid, item, "guide");
      return <li key={item.id}><Link to={dest.path} aria-current={item.id === phase.id ? "page" : undefined}>
        <strong>{item.code}</strong><span>{item.name}</span>
      </Link></li>;
    })}</ul>
  </>;
  const before = <>
    <section className="phase-hero">
      <div className="phase-heading">
        <span className="eyebrow">{raid.shortName} / {phase.code}</span>
        <h1 ref={titleRef} tabIndex={-1}>{phase.name}</h1>
        <p className="muted">{phase.subtitle}</p>
      </div>
      <div className="editorial-guide-actions">
        <div className="tab-row">
          <Link className="active" aria-current="page" to={`/raid/${raid.id}/${phase.id}/guide`}>攻略</Link>
          {phase.simulator && <Link to={`/raid/${raid.id}/${phase.id}/sim`}>2D 練習</Link>}
          {workshop && <Link to={`/workshop/${workshop.id}`}>3D 工坊</Link>}
        </div>
        <Link className="ghost-btn" to={feedbackHref}>回報問題</Link>
      </div>
    </section>
    <Suspense fallback={<section className="role-focus" aria-busy="true">正在載入職能指南…</section>}><RoleFocus key={guideKey} guideKey={guideKey} markdown={phase.guide!.markdown} strategy={workshop?.strategy ?? phase.guide!.title} /></Suspense>
    <PhaseNavigation raid={raid} phase={phase} view="guide" position="top" />
  </>;
  return (
    <main className="page guide-page editorial-guide">
      <nav className="editorial-breadcrumb" aria-label="頁面路徑">
        <Link to="/">首頁</Link><span aria-hidden="true">/</span>
        <Link to={`/raid/${raid.id}`}>{raid.name}</Link><span aria-hidden="true">/</span>
        <span aria-current="page">{phase.code}</span>
      </nav>
      <GuideReader
        key={`${raid.id}/${phase.id}`}
        markdown={phase.guide.markdown}
        imageBase={phase.guide.imageBase}
        feedbackHref={feedbackHref}
        onSectionChange={reportSectionChange}
        phaseIndex={phaseIndex}
        before={before}
        after={<PhaseNavigation raid={raid} phase={phase} view="guide" position="bottom" />}
      />
    </main>
  );
}
