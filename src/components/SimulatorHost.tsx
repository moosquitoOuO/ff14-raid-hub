import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { livePhases, type PhaseDefinition, type RaidDefinition } from "../data/raids";
import { withThemeQuery, type ThemeKind } from "../hooks/useTheme";

type SimulatorHostProps = {
  raid: RaidDefinition;
  phase: PhaseDefinition;
  theme: ThemeKind;
};

export function SimulatorHost({ raid, phase, theme }: SimulatorHostProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState(false);
  const navigate = useNavigate();
  const liveSimPhases = livePhases(raid).filter((item) => item.simulator);
  const simulatorSrc = phase.simulator?.src ?? "";
  const themeForSrcRef = useRef(theme);
  themeForSrcRef.current = theme;

  // Keep the iframe URL stable after first paint so a portal theme toggle
  // can sync through localStorage/storage events without resetting the sim.
  const iframeSrc = useMemo(
    () => withThemeQuery(simulatorSrc, themeForSrcRef.current),
    [simulatorSrc],
  );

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
          <Link className="ghost-btn" to={`/raid/${raid.id}`}>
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
                navigate(`/raid/${raid.id}/${event.target.value}/sim`);
              }}
            >
              {liveSimPhases.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.code} {item.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="sim-toolbar-group">
          {phase.guide ? (
            <div className="tab-row">
              <Link to={`/raid/${raid.id}/${phase.id}/guide`}>攻略</Link>
              <Link className="active" to={`/raid/${raid.id}/${phase.id}/sim`}>
                模擬器
              </Link>
            </div>
          ) : null}
          <a className="ghost-btn" href={iframeSrc} target="_blank" rel="noreferrer">
            新分頁開啟
          </a>
          <button type="button" className="ghost-btn" onClick={toggleFullscreen}>
            全螢幕
          </button>
        </div>
      </div>
      <div className="sim-frame-wrap" onMouseDown={focusSimulator}>
        <iframe
          ref={iframeRef}
          className="sim-frame"
          title={phase.simulator.title}
          src={iframeSrc}
          onLoad={focusSimulator}
        />
        {!focused ? <div className="sim-focus-hint">點一下模擬器畫面，即可使用 WASD 與快捷鍵</div> : null}
      </div>
    </div>
  );
}
