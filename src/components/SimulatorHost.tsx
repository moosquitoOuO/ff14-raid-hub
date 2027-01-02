import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useGameWorkspace } from "../hooks/useGameWorkspace";
import { siteConfig } from "../data/siteConfig";
import { phaseFeedbackPath } from "../pages/FeedbackPage";
import { livePhases, type PhaseDefinition, type RaidDefinition } from "../data/raids";
import { PhaseNavigation, phaseDestination } from "./PhaseNavigation";
import { withThemeQuery, type ThemeKind } from "../hooks/useTheme";
import tea1211TouchFullscreen from "../styles/tea-1211-touch-fullscreen.css?raw";
import realtimeTouchFullscreen from "../styles/realtime-touch-fullscreen.css?raw";
import teaP3TouchFullscreen from "../styles/tea-p3-touch-fullscreen.css?raw";
import uwuP4BTouchFullscreen from "../styles/uwu-p4b-touch-fullscreen.css?raw";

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
  const [isFullscreen, setIsFullscreen] = useState(false);
  const navigate = useNavigate();
  const compactTeaP3 = raid.id === "tea" && phase.id === "p3";
  const compactUwuP4B = raid.id === "uwu" && phase.id === "p4b";
  const compactRealtime = (raid.id === "dsr" && phase.id === "p7") || (raid.id === "m9s" && phase.id === "p1") || (raid.id === "top" && phase.id === "p5");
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

  useGameWorkspace(iframeRef, raid.shortName + " " + phase.code + " · " + phase.name + " 2D", iframeSrc);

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
      if (isTypingTarget(event.target) || document.querySelector("dialog.search-dialog[open]")) return;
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

  useEffect(() => {
    // Only reveal an actual newly opened teaching card inside our same-origin
    // simulator. Most 2D boards have their own scroll surface; the shell itself
    // deliberately remains viewport-sized. Keep challenge, guides and already
    // visible lessons stationary, and never steal the native Continue focus.
    const frame = iframeRef.current;
    if (!frame) return;
    let discovery: MutationObserver | undefined;
    let visibility: MutationObserver | undefined;
    let resizeObserver: ResizeObserver | undefined;
    let revealFrame = 0;
    let lastCard: HTMLElement | null = null;
    let wasVisible = false;
    let child: Window | null = null;
    const disconnect = () => {
      discovery?.disconnect();
      visibility?.disconnect();
      resizeObserver?.disconnect();
      cancelAnimationFrame(revealFrame);
      lastCard = null;
      child = null;
      wasVisible = false;
    };
    const reveal = () => {
      const card = lastCard;
      if (!child || !card?.isConnected || card.hidden) return;
      const rect = card.getBoundingClientRect();
      if (!rect.height || !rect.width) return;
      const fr = frame.getBoundingClientRect();
      const header = document.querySelector<HTMLElement>(".site-header");
      const headerBottom = document.fullscreenElement || !header ? 0 :
        Math.max(0, header.getBoundingClientRect().bottom);
      // Use the intersection with the actual outer viewport, not just the
      // iframe's CSS height. Do not resize/scroll the outer page.
      const top = Math.max(0, headerBottom - fr.top, -fr.top);
      const bottom = Math.min(child.innerHeight, window.innerHeight - fr.top);
      if (bottom <= top) return;
      let y = rect.top < top - 1 ? rect.top - top :
        rect.bottom > bottom + 1 ? rect.bottom - bottom : 0;
      // If a landscape/small viewport cannot show the whole board, keep the
      // native activation button reachable. The user can scroll the child to
      // read the rest, and we never keep repositioning it during a lesson.
      if (rect.height > bottom - top + 1) {
        const button = card.querySelector<HTMLElement>("#mentor2d-continue");
        const b = button?.getBoundingClientRect();
        y = b ? b.top < top - 1 ? b.top - top : b.bottom > bottom + 1 ? b.bottom - bottom : 0
          : rect.top < top - 1 ? rect.top - top : 0;
      }
      if (Math.abs(y) > 1) child.scrollBy({ top: y, behavior: "instant" });
    };
    const scheduleReveal = () => {
      cancelAnimationFrame(revealFrame);
      revealFrame = requestAnimationFrame(reveal);
    };
    const connect = () => {
      disconnect();
      // Some authentic simulator scripts mount the shared coach after load.
      // Discover only until it exists, then observe the card's hidden flag.
      let doc: Document | null = null;
      try {
        child = frame.contentWindow;
        doc = frame.contentDocument;
        if (!child || !doc || child.location.origin !== window.location.origin) return;
      } catch { return; }
      const findCard = () => {
        const card = doc?.querySelector<HTMLElement>("#mentor2d-card");
        if (!card || card === lastCard) return;
        discovery?.disconnect();
        lastCard = card;
        const check = () => {
          const visible = !card.hidden;
          if (visible && !wasVisible) scheduleReveal();
          wasVisible = visible;
        };
        visibility = new MutationObserver(check);
        visibility.observe(card, { attributes: true, attributeFilter: ["hidden"] });
        // On viewport/fullscreen size changes the same lesson can newly clip.
        // Observe the iframe, not contents or scroll positions.
        resizeObserver = new ResizeObserver(() => {
          if (!card.hidden) scheduleReveal();
        });
        resizeObserver.observe(frame);
        check();
      };
      findCard();
      if (!lastCard && doc.documentElement) {
        discovery = new MutationObserver(findCard);
        discovery.observe(doc.documentElement, { childList: true, subtree: true });
      }
    };
    frame.addEventListener("load", connect);
    connect();
    return () => {
      frame.removeEventListener("load", connect);
      disconnect();
    };
  }, [iframeSrc]);

  useEffect(() => {
    // Fullscreen can be exited by browser controls as well as this button.
    const sync = () => setIsFullscreen(document.fullscreenElement === shellRef.current);
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  useEffect(() => {
    // Browser scroll-to-click on the original 1211 Start/Retry can leave
    // the arena edges or touch controls outside the compact fullscreen frame.
    // Reveal only on fullscreen entry and those explicit actions, never during movement.
    if (raid.id !== "tea" || phase.id !== "p15") return;
    const frame = iframeRef.current;
    if (!frame) return;
    let childDocument: Document | null = null;
    let touchStyle: HTMLStyleElement | null = null;
    let raf = 0;
    const syncTouchStyle = () => {
      touchStyle?.remove();
      touchStyle = null;
      if (!childDocument || document.fullscreenElement !== shellRef.current) return;
      touchStyle = childDocument.createElement("style");
      touchStyle.textContent = tea1211TouchFullscreen;
      childDocument.head.append(touchStyle);
    };
    const reveal = () => {
      if (document.fullscreenElement !== shellRef.current) return;
      const touch = window.matchMedia("(pointer:coarse)").matches;
      const portrait = window.matchMedia("(orientation:portrait) and (max-width:360px) and (max-height:650px)").matches ||
        (touch && window.matchMedia("(orientation:portrait) and (max-width:600px)").matches);
      if (!portrait && !window.matchMedia("(orientation:landscape) and (max-height:519px) and (max-width:1100px)").matches) return;
      try {
        const child = frame.contentWindow;
        const canvas = frame.contentDocument?.querySelector("canvas");
        if (!child || !canvas) return;
        const rect = canvas.getBoundingClientRect();
        if (rect.height <= 0 || rect.height > child.innerHeight + 1) return;
        let bottom = rect.bottom;
        if (portrait || touch) {
          for (const controls of frame.contentDocument?.querySelectorAll(".tea-touch, .tea-touch-skills") ?? []) {
            const bounds = controls.getBoundingClientRect();
            if (bounds.height > 0) bottom = Math.max(bottom, bounds.bottom);
          }
          // Do not sacrifice the board on an unusually tiny viewport if the
          // board and both rows cannot fit together.
          const span = bottom - rect.top;
          if (span <= child.innerHeight + 1) {
            // Leave room for the status line to wrap once the first mechanic
            // is displayed, rather than pinning skill buttons to the bottom.
            const margin = portrait ? 24 : 4;
            const targetTop = Math.max(0, Math.min(margin, child.innerHeight - span - margin));
            const y = rect.top - targetTop;
            if (Math.abs(y) > 1) child.scrollBy({ top: y, behavior: "instant" });
            return;
          }
          bottom = rect.bottom;
        }
        const y = rect.top < -1 ? rect.top : bottom > child.innerHeight + 1 ? bottom - child.innerHeight : 0;
        if (Math.abs(y) > 1) child.scrollBy({ top: y, behavior: "instant" });
      } catch { /* same-origin guard */ }
    };
    const scheduleReveal = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => { raf = requestAnimationFrame(reveal); });
    };
    const onFullscreen = () => { syncTouchStyle(); scheduleReveal(); };
    const onAction = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (target?.closest?.(".ready-overlay button, #tea-start, #tea-retry")) scheduleReveal();
    };
    const connect = () => {
      childDocument?.removeEventListener("click", onAction, true);
      try { childDocument = frame.contentDocument; } catch { childDocument = null; }
      childDocument?.addEventListener("click", onAction, true);
      syncTouchStyle();
    };
    frame.addEventListener("load", connect);
    document.addEventListener("fullscreenchange", onFullscreen);
    const onResize = () => { if (window.matchMedia("(pointer:coarse)").matches) scheduleReveal(); };
    window.addEventListener("resize", onResize);
    connect();
    return () => {
      cancelAnimationFrame(raf);
      childDocument?.removeEventListener("click", onAction, true);
      frame.removeEventListener("load", connect);
      document.removeEventListener("fullscreenchange", onFullscreen);
      window.removeEventListener("resize", onResize);
      touchStyle?.remove();
    };
  }, [raid.id, phase.id, iframeSrc]);

  useEffect(() => {
    // P3 has its own six-button movement/turning pad and role-dependent LB.
    // Only in its active touch fullscreen, bring the play surface above settings.
    if (!compactTeaP3) return;
    const frame = iframeRef.current;
    if (!frame) return;
    const compact = window.matchMedia("(pointer:coarse) and (orientation:portrait) and (max-width:600px), (pointer:coarse) and (orientation:landscape) and (max-height:519px) and (min-width:480px) and (max-width:1100px)");
    let doc: Document | null = null;
    let style: HTMLStyleElement | null = null;
    let observer: MutationObserver | null = null;
    let active = false;
    let raf = 0;
    const reveal = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => {
        if (style?.isConnected && active) frame.contentWindow?.scrollTo({ top: 0, behavior: "instant" });
      }); });
    };
    const readActive = () => {
      const next = ["running", "paused", "ended"].includes(doc?.body.dataset.teaRun ?? "");
      if (next && !active) { active = next; reveal(); }
      else active = next;
    };
    const sync = () => {
      style?.remove(); style = null;
      if (!doc || document.fullscreenElement !== shellRef.current || !compact.matches) return;
      style = doc.createElement("style"); style.textContent = teaP3TouchFullscreen; doc.head.append(style);
      if (active) reveal();
    };
    const onAction = (event: MouseEvent) => {
      if ((event.target as Element | null)?.closest?.("#start, #retry, #tea-start, #tea-retry")) reveal();
    };
    const connect = () => {
      observer?.disconnect(); doc?.removeEventListener("click", onAction, true);
      try { doc = frame.contentDocument; } catch { doc = null; }
      active = false;
      if (doc?.body) {
        observer = new MutationObserver(readActive);
        observer.observe(doc.body, {attributes:true, attributeFilter:["data-tea-run"]});
        doc.addEventListener("click", onAction, true); readActive();
      }
      sync();
    };
    connect(); frame.addEventListener("load", connect);
    document.addEventListener("fullscreenchange", sync); compact.addEventListener("change", sync);
    return () => { cancelAnimationFrame(raf); observer?.disconnect(); doc?.removeEventListener("click", onAction, true);
      frame.removeEventListener("load", connect); document.removeEventListener("fullscreenchange", sync);
      compact.removeEventListener("change", sync); style?.remove(); };
  }, [compactTeaP3, iframeSrc]);

  useEffect(() => {
    // The real-time drill entries have an opt-in compact touch layout.
    // UWU P4B uses its own field/action structure. Leave standalone and
    // desktop play, other phases, and all mechanic handlers untouched.
    if (!compactRealtime && !compactUwuP4B) return;
    const frame = iframeRef.current;
    if (!frame) return;
    const compact = window.matchMedia("(pointer:coarse) and (orientation:portrait) and (max-width:600px), (pointer:coarse) and (orientation:landscape) and (max-height:519px) and (min-width:480px) and (max-width:1100px)");
    let doc: Document | null = null;
    let style: HTMLStyleElement | null = null;
    let raf = 0;
    const scheduleReveal = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        raf = requestAnimationFrame(() => {
          if (!style?.isConnected || (!compactUwuP4B && doc?.querySelector<HTMLElement>("#mentor2d-card")?.hidden === false)) return;
          frame.contentWindow?.scrollTo({ top: 0, behavior: "instant" });
        });
      });
    };
    const sync = () => {
      style?.remove();
      style = null;
      if (!doc || document.fullscreenElement !== shellRef.current || !compact.matches) return;
      style = doc.createElement("style");
      style.textContent = compactUwuP4B ? uwuP4BTouchFullscreen : realtimeTouchFullscreen;
      doc.head.append(style);
      // The play area now precedes setup; browser scroll-to-click must not
      // strand it offscreen. Let a newly opened teaching card take priority.
      scheduleReveal();
    };
    const onAction = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (target?.closest?.(compactUwuP4B ? "#start, #retry" : "#start, #restart, #overlayStart")) scheduleReveal();
    };
    const connect = () => {
      doc?.removeEventListener("click", onAction, true);
      try { doc = frame.contentDocument; } catch { doc = null; }
      doc?.addEventListener("click", onAction, true);
      sync();
    };
    connect();
    frame.addEventListener("load", connect);
    document.addEventListener("fullscreenchange", sync);
    compact.addEventListener("change", sync);
    return () => {
      cancelAnimationFrame(raf);
      style?.remove();
      doc?.removeEventListener("click", onAction, true);
      frame.removeEventListener("load", connect);
      document.removeEventListener("fullscreenchange", sync);
      compact.removeEventListener("change", sync);
    };
  }, [compactRealtime, compactUwuP4B, iframeSrc]);

  const toggleFullscreen = async () => {
    const node = shellRef.current;
    if (!node) return;
    if (document.fullscreenElement === node) {
      await document.exitFullscreen();
    } else {
      await node.requestFullscreen();
    }
    focusSimulator();
  };

  if (!phase.simulator) return null;

  return (
    <div className="sim-shell" ref={shellRef} data-compact-1211={raid.id === "tea" && phase.id === "p15" ? "true" : undefined} data-compact-realtime={compactRealtime || compactTeaP3 || compactUwuP4B ? "true" : undefined}>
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
          <button type="button" className="ghost-btn" onClick={toggleFullscreen} aria-pressed={isFullscreen}>
            {isFullscreen ? "退出全螢幕" : "全螢幕"}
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
