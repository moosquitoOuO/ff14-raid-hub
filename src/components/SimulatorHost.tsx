import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { siteConfig } from "../data/siteConfig";
import { phaseFeedbackPath } from "../pages/FeedbackPage";
import { livePhases, type PhaseDefinition, type RaidDefinition } from "../data/raids";
import { PhaseNavigation, phaseDestination } from "./PhaseNavigation";
import { withThemeQuery, type ThemeKind } from "../hooks/useTheme";

type SimulatorHostProps = {
  raid: RaidDefinition;
  phase: PhaseDefinition;
  theme: ThemeKind;
};

const GAME_KEYS = new Set([
  "w",
  "a",
  "s",
  "d",
  "e",
  "j",
  "l",
  "W",
  "A",
  "S",
  "D",
  "E",
  "J",
  "L",
  " ",
  "Spacebar",
  "Escape",
  "Esc",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "KeyE",
  "KeyJ",
  "KeyL",
  "Space",
]);

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

function isChromeControl(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest("button, a, select, input, textarea, label, summary"));
}

export function SimulatorHost({ raid, phase, theme }: SimulatorHostProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState(false);
  const navigate = useNavigate();
  const phases = livePhases(raid).filter((item) => item.simulator || item.guide);
  const simulatorSrc = phase.simulator?.src ?? "";
  const themeForSrcRef = useRef(theme);
  themeForSrcRef.current = theme;

  // Keep the iframe URL stable after first paint so a portal theme toggle
  // can sync through localStorage/storage events without resetting the sim.
  const iframeSrc = useMemo(
    () => withThemeQuery(simulatorSrc, themeForSrcRef.current),
    [simulatorSrc],
  );

  const syncFocusedState = () => {
    const frame = iframeRef.current;
    setFocused(Boolean(frame && document.activeElement === frame));
  };

  const focusSimulator = () => {
    const frame = iframeRef.current;
    if (!frame) return;
    frame.focus();
    try {
      frame.contentWindow?.focus();
    } catch {
      /* cross-origin safety; same-origin hosts still work */
    }
    setFocused(true);
  };

  useEffect(() => {
    setFocused(false);
    focusSimulator();
  }, [phase.id]);

  useEffect(() => {
    const frame = iframeRef.current;
    if (!frame) return;

    const onFrameFocus = () => setFocused(true);
    const onFrameBlur = () => {
      window.requestAnimationFrame(syncFocusedState);
    };
    const onWindowFocus = () => {
      window.requestAnimationFrame(syncFocusedState);
    };

    frame.addEventListener("focus", onFrameFocus);
    frame.addEventListener("blur", onFrameBlur);
    window.addEventListener("focus", onWindowFocus);
    return () => {
      frame.removeEventListener("focus", onFrameFocus);
      frame.removeEventListener("blur", onFrameBlur);
      window.removeEventListener("focus", onWindowFocus);
    };
  }, [iframeSrc]);

  useEffect(() => {
    const onPointerUp = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.closest(".sim-frame, .sim-frame-wrap")) {
        focusSimulator();
        return;
      }
      // One-shot chrome actions should return keyboard control to the simulator.
      if (target.closest(".theme-toggle, .sim-toolbar .ghost-btn, .sim-toolbar .tab-row a")) {
        window.requestAnimationFrame(() => focusSimulator());
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (!GAME_KEYS.has(event.key) && !GAME_KEYS.has(event.code)) return;
      if (isTypingTarget(event.target)) return;
      const frame = iframeRef.current;
      if (frame && document.activeElement === frame) return;
      // Keep Space/Enter activation for focused chrome buttons and links.
      if (isChromeControl(event.target) && (event.key === " " || event.key === "Enter" || event.code === "Space")) {
        return;
      }
      event.preventDefault();
      focusSimulator();
    };

    window.addEventListener("pointerup", onPointerUp, true);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("pointerup", onPointerUp, true);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [phase.id]);

  const toggleFullscreen = async () => {
    const node = shellRef.current;
    if (!node) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await node.requestFullscreen();
    }
    focusSimulator();
  };

  if (!phase.simulator) return null;

  return (
    <div className="sim-shell" ref={shellRef}>
      <div className="sim-toolbar">
        <div className="sim-toolbar-group">
          <Link className="ghost-btn sim-desktop-back" to={`/raid/${raid.id}`}>
            返回階段總覽
          </Link>
          <strong className="sim-phase-title">
            {phase.code} {phase.name}
          </strong>
          <label>
            階段{" "}
            <select
              value={phase.id}
              onChange={(event) => {
                const selected = phases.find((item) => item.id === event.target.value);
                if (selected) navigate(phaseDestination(raid, selected, "sim").path);
              }}
            >
              {phases.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.code} {item.name}{item.simulator ? "" : "（僅攻略）"}
                </option>
              ))}
            </select>
          </label>
          <details className="sim-disclaimer">
            <summary>AI 編輯・免責</summary>
            <p>{siteConfig.disclaimer}</p>
          </details>
        </div>
        <div className="sim-toolbar-group">
          {phase.guide ? (
            <div className="tab-row">
              <Link to={`/raid/${raid.id}/${phase.id}/guide`}>攻略</Link>
              <Link className="active" aria-current="page" to={`/raid/${raid.id}/${phase.id}/sim`}>
                模擬器
              </Link>
            </div>
          ) : null}
          <a className="ghost-btn" href={iframeSrc} target="_blank" rel="noreferrer" aria-label="在新分頁開啟模擬器">
            新分頁
          </a>
          <Link className="ghost-btn" to={phaseFeedbackPath(raid.id, phase.id, "sim")} target="_blank"
            rel="noopener noreferrer" aria-label="回報問題（新分頁）">
            回報問題
          </Link>
          <button type="button" className="ghost-btn" onClick={toggleFullscreen}>
            全螢幕
          </button>
        </div>
      </div>
      <PhaseNavigation raid={raid} phase={phase} view="sim" position="simulator" />
      <div className="sim-frame-wrap" onMouseDown={focusSimulator}>
        <iframe
          ref={iframeRef}
          className="sim-frame"
          title={phase.simulator.title}
          src={iframeSrc}
          tabIndex={0}
          onLoad={focusSimulator}
        />
        {!focused ? <div className="sim-focus-hint">點一下模擬器畫面，即可使用 WASD 與快捷鍵</div> : null}
      </div>
    </div>
  );
}
