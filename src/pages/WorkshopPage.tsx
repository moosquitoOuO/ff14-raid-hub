import { Fragment, useLayoutEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useGameWorkspace } from "../hooks/useGameWorkspace";
import { WorkshopGlyph } from "../components/WorkshopGlyph";
import { WorkshopWish } from "../components/WorkshopWish";
import { workshopCatalogGroups, workshopTools, type WorkshopTool } from "../data/workshop";
import { withThemeQuery, type ThemeKind } from "../hooks/useTheme";
import { assetUrl } from "../lib/assetUrl";
import { logAnalysisHref } from "./LogAnalysisPage";
import { workshopFeedbackPath } from "./FeedbackPage";

function jumpToWorkshopHeading(id: string) {
  const heading = document.getElementById(id);
  if (!heading) return;
  // HashRouter owns the fragment. Scroll and focus in-page without navigation.
  heading.focus({ preventScroll: true });
  heading.scrollIntoView({ block: "start", behavior: "instant" });
}

export function WorkshopPage() {
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  return (
    <main className="page workshop-page">
      <Link className="back-link" to="/">返回首頁</Link>
      <section className="hero-panel workshop-intro">
        <div className="workshop-intro-copy">
          <h1>璃娜的工作坊</h1>
          <p className="lede">獨立於絕本和零式的練習工具與小實驗，直接在瀏覽器體驗。</p>
        </div>
        <img className="editorial-workshop-portrait" src={assetUrl("workshop/shared/lina-encourage.webp")} alt="" width="480" height="536" />
      </section>

      <nav className="workshop-jump-nav" aria-label="工作坊快速跳轉">
        <button className="ghost-btn" type="button" aria-controls="workshop-kind-ultimate" onClick={() => jumpToWorkshopHeading("workshop-kind-ultimate")}>絕本</button>
        <button className="ghost-btn" type="button" aria-controls="workshop-kind-savage" onClick={() => jumpToWorkshopHeading("workshop-kind-savage")}>零式</button>
        <button className="ghost-btn" type="button" aria-controls="workshop-wish-title" onClick={() => jumpToWorkshopHeading("workshop-wish-title")}>許願池</button>
      </nav>

      <section className="log-workshop-section" aria-labelledby="log-section">
        <div className="section-head workshop-section-heading"><div><h2 id="log-section" className="section-title">戰鬥復盤</h2><p className="workshop-section-description">把練習帶回實戰，從自己的紀錄找出值得重看的時刻。</p></div></div>
        <div className="workshop-list"><a className="card workshop-card" href={logAnalysisHref()}>
          <div className="workshop-card-art"><span className="workshop-phase-art" aria-hidden="true">LOG</span><span className="log-card-icon" aria-hidden="true">▤</span></div>
          <div className="workshop-card-copy"><div className="workshop-card-tags"><span className="badge workshop-phase-badge">本機分析 · 不上傳</span></div><h3>戰鬥紀錄分析</h3><p>匯入自己的 ACT 原始紀錄，重看死亡前的技能、HP 與狀態。</p><span className="workshop-card-action">開始分析 <span aria-hidden="true">›</span></span></div>
        </a></div>
      </section>
      <section className="workshop-catalog" id="workshop-3d" aria-labelledby="workshop-3d-title">
        <div className="section-head workshop-section-heading">
          <div><h2 id="workshop-3d-title" className="section-title">3D 模擬器</h2>
            <p className="workshop-section-description">依副本類型與副本選擇走位練習。</p></div>
        </div>
        {workshopCatalogGroups.map(group => (
          <section className="workshop-kind" key={group.id} data-workshop-kind={group.id} aria-labelledby={`workshop-kind-${group.id}`}>
            <h3 className="workshop-kind-title" id={`workshop-kind-${group.id}`} tabIndex={-1}>{group.id === "ultimate" ? "絕本" : "零式"}</h3>
              {group.sections.map(section => (
        <section className="workshop-section" key={section.id} aria-labelledby={`workshop-section-${section.id}`} data-workshop-section={section.id}>
          <div className="section-head workshop-section-heading">
            <div>
              <h4 id={`workshop-section-${section.id}`} className="section-title">{section.title}</h4>
              <p className="workshop-section-description">{section.description}</p>
            </div>
          </div>
          <div className="workshop-list">
            {section.tools.map(tool => (
              <Link className="card workshop-card" key={tool.id} to={`/workshop/${tool.id}`} data-workshop-tool={tool.id}>
                <div className="workshop-card-art"><span className="workshop-phase-art" aria-hidden="true">{tool.phase}</span><WorkshopGlyph /></div>
                <div className="workshop-card-copy">
                  <div className="workshop-card-tags">
                    <span className="badge workshop-phase-badge">{tool.phase} · {tool.strategy}</span>
                  </div>
                  <h5 className="workshop-card-title">{tool.name}</h5>
                  <p>{tool.description}</p>
                  <span className="workshop-card-action">開始練習 <span aria-hidden="true">›</span></span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
          </section>
        ))}
      </section>
      <p className="workshop-note">非官方 AI 輔助製作工具，僅供走位練習；遊戲實際判定請以實戰為準。</p>
      <WorkshopWish />
    </main>
  );
}

function WorkshopFrame({ tool, theme }: { tool: WorkshopTool; theme: ThemeKind }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  // Initial query passes the portal theme when loading. The same-origin game
  // observes the shared theme storage key for changes without losing a run.
  const [initialTheme] = useState(theme);
  const source = assetUrl(tool.asset);
  const iframeSrc = withThemeQuery(source, initialTheme);
  const newTabHref = withThemeQuery(source, theme);
  useGameWorkspace(frameRef, tool.name, iframeSrc);
  const feedbackHref = workshopFeedbackPath(tool.id);
  const [fullscreenNote, setFullscreenNote] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const isP2 = tool.id === "tea-p2-3d";
  const responsiveFullscreen = tool.id !== "tea1211-3d";
  useLayoutEffect(() => {
    const sync = () => setIsFullscreen(document.fullscreenElement === shellRef.current);
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  useLayoutEffect(() => {
    // All workshop trainers are trusted same-origin static documents. Observe
    // the existing lesson visibility only, not the simulation or its inputs.
    // One nearest scroll on lesson-open keeps the whole arena readable through
    // both scroll surfaces; never move an already-visible arena or steal focus.
    if (!responsiveFullscreen) return;
    const frame = frameRef.current;
    if (!frame) return;
    let observer: MutationObserver | undefined;
    let revealFrame = 0;
    const connect = () => {
      observer?.disconnect();
      cancelAnimationFrame(revealFrame);
      const child = frame.contentWindow;
      const card = frame.contentDocument?.querySelector<HTMLElement>(
        "#p1-tutorial,#p2-tutorial-card,#coach,.p4-coach-card,#lessonCard,#mentor2d-card"
      );
      if (!child || !card) return;
      let wasVisible = false;
      const reveal = () => {
        if (card.hidden || !card.isConnected) return;
        const delta = (top: number, bottom: number, low: number, high: number) =>
          top < low ? top - low : bottom > high ? bottom - high : 0;
        let rect = card.getBoundingClientRect();
        const innerMove = delta(rect.top, rect.bottom, 0, child.innerHeight);
        if (Math.abs(innerMove) > 1) child.scrollBy({ top: innerMove, behavior: "instant" });
        rect = card.getBoundingClientRect();
        const fr = frame.getBoundingClientRect();
        const header = document.querySelector<HTMLElement>(".site-header");
        const headerBottom = document.fullscreenElement || !header ? 0 :
          Math.max(0, header.getBoundingClientRect().bottom);
        const outerMove = delta(fr.top + rect.top, fr.top + rect.bottom,
          headerBottom + 4, window.innerHeight - 4);
        if (!document.fullscreenElement && Math.abs(outerMove) > 1) {
          window.scrollBy({ top: outerMove, behavior: "instant" });
        }
      };
      const check = () => {
        const visible = !card.hidden;
        if (visible && !wasVisible) revealFrame = requestAnimationFrame(reveal);
        wasVisible = visible;
      };
      observer = new MutationObserver(check);
      observer.observe(card, { attributes: true, attributeFilter: ["hidden"] });
      check();
    };
    frame.addEventListener("load", connect);
    connect();
    return () => {
      frame.removeEventListener("load", connect);
      observer?.disconnect();
      cancelAnimationFrame(revealFrame);
    };
  }, [responsiveFullscreen]);

  const fullscreen = async () => {
    setFullscreenNote("");
    try {
      const shell = shellRef.current;
      if (!shell) return;
      if (document.fullscreenElement === shell) await document.exitFullscreen();
      else if (document.fullscreenEnabled) await shell.requestFullscreen();
      else throw new Error("Fullscreen unavailable");
      frameRef.current?.focus();
    } catch {
      setFullscreenNote("此瀏覽器不支援全螢幕，請使用新分頁開啟。");
    }
  };

  return (
    <div className="workshop-game-shell" ref={shellRef} data-p2-workshop={isP2 ? "true" : undefined} data-p3-workshop={tool.id === "tea-p3-3d" ? "true" : undefined} data-fru-p1-workshop={tool.id === "fru-p1-3d" ? "true" : undefined} data-touch-workshop={isP2 || tool.id === "tea1211-3d" || /^(fru|uwu|dsr|top|ucob|m(?:[5-9]|1[012])s)-/.test(tool.id) ? "true" : undefined} data-responsive-workshop={responsiveFullscreen ? "true" : undefined}>
      <div className="workshop-game-toolbar">
        <span className="muted">{responsiveFullscreen && isFullscreen ? <>{tool.name} · WASD／觸控走位 · 右鍵轉向 · V 俯視</> : "點一下遊戲畫面即可操控"}</span>
        <div className="card-actions">
          <Link to={tool.guidePath} className="ghost-btn workspace-guide-link">攻略</Link>
          <a className="ghost-btn" href={newTabHref} target="_blank" rel="noopener noreferrer">新分頁</a>
          {feedbackHref && <Link className="ghost-btn workshop-feedback-btn" to={feedbackHref} target="_blank"
            rel="noopener noreferrer" aria-label="回報問題（新分頁）">回報問題</Link>}
          <button className="ghost-btn" type="button" onClick={fullscreen} aria-pressed={isFullscreen}>{isFullscreen ? "退出全螢幕" : "全螢幕"}</button>
        </div>
      </div>
      {fullscreenNote && <p role="status" className="workshop-frame-note">{fullscreenNote}</p>}
      <iframe
        className="workshop-game-frame"
        ref={frameRef}
        src={iframeSrc}
        title={tool.name}
        allowFullScreen
      />
    </div>
  );
}

export function WorkshopTrainerPage({ theme }: { theme: ThemeKind }) {
  const { toolId } = useParams();
  const tool = workshopTools.find(item => item.id === toolId);

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [toolId]);

  if (!tool) {
    return (
      <main className="page workshop-page">
        <Link className="back-link" to="/workshop">返回璃娜的工作坊</Link>
        <h1>找不到這個練習工具</h1>
      </main>
    );
  }

  return (
    <main className="page workshop-trainer">
      <section className="phase-hero workshop-tool-heading workspace-heading">
        <div>
          <span className="eyebrow">工作坊 · {tool.phase} · {tool.version} 測試版</span>
          <h1>{tool.name}</h1>
          <p className="workshop-strategy">{tool.strategy}</p>
          <p className="lede">即時 3D 走位練習 · 鍵鼠／觸控</p>
        </div>
        <Link className="back-link workspace-back" to="/workshop">返回璃娜的工作坊</Link>
      </section>
      <WorkshopFrame key={tool.id} tool={tool} theme={theme} />
      <details className="card workshop-instructions" aria-labelledby="workshop-controls-title">
        <summary id="workshop-controls-title">操作方式與練習範圍</summary>
        <div className="workspace-instruction-body">
        <dl>
          {tool.controls.map((control, index) => (
            <div key={index}>
              <dt>{control.keys ? control.keys.map((key, keyIndex) => <Fragment key={key}>{keyIndex > 0 && " / "}<kbd>{key}</kbd></Fragment>) : control.label}</dt>
              <dd>{control.action}</dd>
            </div>
          ))}
        </dl>
        <p className="workshop-note">{tool.controlNote}{" "}本模擬器為非官方 AI 輔助編輯的練習原型，機制與碰撞屬於近似模擬，不代表遊戲精確判定。</p>
        <Link className="ghost-btn" to={tool.guidePath}>{tool.guideLabel}</Link>
        </div>
      </details>
    </main>
  );
}
