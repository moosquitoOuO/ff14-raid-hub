import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { PhaseDefinition, RaidDefinition } from "../data/raids";

type SimulatorHostProps = {
  raid: RaidDefinition;
  phase: PhaseDefinition;
};

export function SimulatorHost({ raid, phase }: SimulatorHostProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState(false);
  const navigate = useNavigate();
  const liveSimPhases = raid.phases.filter((item) => item.simulator);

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
          <label>
            階段切換{" "}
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
            <Link className="solid-btn" to={`/raid/${raid.id}/${phase.id}/guide`}>
              切換回圖文攻略
            </Link>
          ) : null}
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
          src={phase.simulator.src}
          onLoad={focusSimulator}
        />
        {!focused ? <div className="sim-focus-hint">點一下模擬器畫面，即可使用 WASD 與快捷鍵</div> : null}
      </div>
    </div>
  );
}
