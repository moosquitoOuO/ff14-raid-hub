import { Link } from "react-router-dom";
import { livePhases, type PhaseDefinition, type RaidDefinition } from "../data/raids";

export type PhaseView = "guide" | "sim";

export function phaseDestination(raid: RaidDefinition, phase: PhaseDefinition, preferred: PhaseView) {
  const view = preferred === "sim"
    ? phase.simulator ? "sim" : "guide"
    : phase.guide ? "guide" : "sim";
  return { view, path: `/raid/${raid.id}/${phase.id}/${view}` };
}

type Props = {
  raid: RaidDefinition;
  phase: PhaseDefinition;
  view: PhaseView;
  position: "top" | "bottom" | "simulator";
};

export function PhaseNavigation({ raid, phase, view, position }: Props) {
  const phases = livePhases(raid).filter((item) => item.guide || item.simulator);
  const index = phases.findIndex((item) => item.id === phase.id);
  if (index < 0) return null;

  const pageLink = (adjacent: PhaseDefinition | undefined, direction: "prev" | "next") => {
    if (!adjacent) return null;
    const dest = phaseDestination(raid, adjacent, view);
    return (
      <Link className={`phase-page-link phase-page-link--${direction}`} rel={direction} to={dest.path} state={dest.view === "guide" ? { focusPhaseHeading: true } : undefined}>
        <span className="phase-page-direction">{direction === "prev" ? "上一階段" : "下一階段"}</span>
        <strong>{adjacent.code} {adjacent.name}</strong>
        {dest.view !== view && (
          <span className="phase-page-fallback">{dest.view === "guide" ? "僅有攻略" : "僅有模擬器"}</span>
        )}
      </Link>
    );
  };

  return (
    <nav className={`phase-navigation phase-navigation--${position}`}
      aria-label={position === "bottom" ? "攻略頁尾階段導覽" : "階段翻頁"}>
      {pageLink(phases[index - 1], "prev")}
      <span className="phase-page-position" aria-label={`第 ${index + 1} 階段，共 ${phases.length} 個階段`}>
        {index + 1} / {phases.length}
      </span>
      {pageLink(phases[index + 1], "next")}
    </nav>
  );
}
