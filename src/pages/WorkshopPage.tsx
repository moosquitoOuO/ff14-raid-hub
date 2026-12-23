import { Fragment, useLayoutEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { WorkshopGlyph } from "../components/WorkshopGlyph";
import { workshopSections, workshopTools, type WorkshopTool } from "../data/workshop";
import { withThemeQuery, type ThemeKind } from "../hooks/useTheme";
import { assetUrl } from "../lib/assetUrl";

export function WorkshopPage() {
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  return (
    <main className="page workshop-page">
      <Link className="back-link" to="/">返回首頁</Link>
      <section className="hero-panel workshop-intro">
        <div className="workshop-intro-copy">
          <span className="eyebrow">RINA'S WORKSHOP</span>
          <h1>璃娜的工作坊</h1>
          <p className="lede">獨立於絕本和零式的練習工具與小實驗，直接在瀏覽器體驗。</p>
        </div>
        <div className="workshop-intro-mark"><WorkshopGlyph /></div>
      </section>

      {workshopSections.map(section => (
        <section className="workshop-section" key={section.id} aria-labelledby={`workshop-section-${section.id}`} data-workshop-section={section.id}>
          <div className="section-head workshop-section-heading">
            <div>
              <p className="section-kicker">{section.englishTitle}</p>
              <h2 id={`workshop-section-${section.id}`} className="section-title">{section.title}</h2>
              <p className="workshop-section-description">{section.description}</p>
            </div>
          </div>
          <div className="workshop-list">
            {section.tools.map(tool => (
              <Link className="card workshop-card" key={tool.id} to={`/workshop/${tool.id}`} data-workshop-tool={tool.id}>
                <div className="workshop-card-art"><WorkshopGlyph /><span className="workshop-phase-art" aria-hidden="true">{tool.phase}</span></div>
                <div className="workshop-card-copy">
                  <div className="workshop-card-tags">
                    <span className="badge workshop-phase-badge">{tool.phase} · {tool.strategy}</span>
                    <span className="badge">3D 練習</span>
                    <span className="workshop-version">{tool.version} · 測試版</span>
                  </div>
                  <h3>{tool.name}</h3>
                  <p>{tool.description}</p>
                  <span className="solid-btn workshop-card-action">開始練習</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
      <p className="workshop-note">非官方 AI 輔助製作工具，僅供走位練習；遊戲實際判定請以實戰為準。</p>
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
  const [fullscreenNote, setFullscreenNote] = useState("");
  const [p2Fullscreen, setP2Fullscreen] = useState(false);
  const isP2 = tool.id === "tea-p2-3d";
  useLayoutEffect(() => {
    if (!isP2) return;
    const sync = () => setP2Fullscreen(document.fullscreenElement === shellRef.current);
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, [isP2]);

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
    <div className="workshop-game-shell" ref={shellRef} data-p2-workshop={isP2 ? "true" : undefined}>
      <div className="workshop-game-toolbar">
        <span className="muted">{isP2 && p2Fullscreen ? "絕亞 P2 3D 模擬器 · WASD／觸控走位 · 右鍵轉向 · V 俯視" : "點一下遊戲畫面即可操控"}</span>
        <div className="card-actions">
          <a className="ghost-btn" href={newTabHref} target="_blank" rel="noopener noreferrer">新分頁</a>
          <button className="ghost-btn" type="button" onClick={fullscreen} aria-pressed={isP2 ? p2Fullscreen : undefined}>{isP2 && p2Fullscreen ? "退出全螢幕" : "全螢幕"}</button>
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
      <Link className="back-link" to="/workshop">返回璃娜的工作坊</Link>
      <section className="phase-hero workshop-tool-heading">
        <div>
          <span className="eyebrow">工作坊 · {tool.phase} · {tool.version} 測試版</span>
          <h1>{tool.name}</h1>
          <p className="workshop-strategy">{tool.strategy}</p>
          <p className="lede">即時 3D 走位練習，需支援 WebGL 的瀏覽器，建議使用電腦、鍵盤與滑鼠；手機可用畫面上的觸控按鍵。</p>
        </div>
      </section>
      <WorkshopFrame key={tool.id} tool={tool} theme={theme} />
      <section className="card workshop-instructions" aria-labelledby="workshop-controls-title">
        <h2 id="workshop-controls-title">操作方式</h2>
        <dl>
          {tool.controls.map((control, index) => (
            <div key={index}>
              <dt>{control.keys ? control.keys.map((key, keyIndex) => <Fragment key={key}>{keyIndex > 0 && " / "}<kbd>{key}</kbd></Fragment>) : control.label}</dt>
              <dd>{control.action}</dd>
            </div>
          ))}
        </dl>
        <p className="workshop-note">{tool.controlNote}本模擬器為非官方 AI 輔助編輯的練習原型，機制與碰撞屬於近似模擬，不代表遊戲精確判定。</p>
        <Link className="ghost-btn" to={tool.guidePath}>{tool.guideLabel}</Link>
      </section>
    </main>
  );
}
