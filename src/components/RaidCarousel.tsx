import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { categoryCardEntries, RaidCard, type RaidCardProps } from "./RaidCards";

const AUTO_ADVANCE_MS = 6800;
const SLIDE_MS = 560;
type SlideMotion = { from: number; direction: 1 | -1 };
type CarouselState = { index: number; motion: SlideMotion | null };

function useReducedMotion() {
  const query = "(prefers-reduced-motion: reduce)";
  const [reduced, setReduced] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setReduced(media.matches);
    media.addEventListener("change", update);
    update();
    return () => media.removeEventListener("change", update);
  }, []);
  return reduced;
}

export function RaidCarousel({ category, raids }: RaidCardProps) {
  const slides = categoryCardEntries({ category, raids });
  const [state, setState] = useState<CarouselState>({ index: 0, motion: null });
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [touching, setTouching] = useState(false);
  const [hidden, setHidden] = useState(() => typeof document !== "undefined" && document.hidden);
  const reduced = useReducedMotion();
  const carousel = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ x: number; y: number; id: number } | null>(null);
  const suppressClick = useRef(0);
  const refocusCard = useRef(false);
  const selected = slides.length ? Math.min(state.index, slides.length - 1) : 0;
  const slide = slides[selected];
  const outgoing = state.motion ? slides[state.motion.from] : null;
  const summary = category === "ultimate" ? "圖文攻略與即時走位練習。" : "依重量級整理的零式攻略與走位練習。";
  const label = category === "ultimate" ? "絕本副本輪播" : "零式系列輪播";
  const paused = reduced || hovered || focused || touching || hidden;

  const finish = () => setState(current => current.motion ? { index: current.index, motion: null } : current);
  useEffect(() => {
    const update = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  useEffect(() => {
    if (!state.motion) return;
    if (reduced) { finish(); return; }
    // A fallback also completes the slide if a background tab doesn't dispatch animationend.
    const timer = window.setTimeout(finish, SLIDE_MS + 70);
    return () => window.clearTimeout(timer);
  }, [state.motion, reduced]);
  useEffect(() => {
    if (paused || state.motion || slides.length < 2) return;
    const timer = window.setTimeout(() => {
      setState(current => {
        if (current.motion) return current;
        const from = Math.min(current.index, slides.length - 1);
        return { index: (from + 1) % slides.length, motion: { from, direction: 1 } };
      });
    }, AUTO_ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [paused, state.index, state.motion, slides.length]);
  useLayoutEffect(() => {
    if (refocusCard.current) {
      refocusCard.current = false;
      carousel.current?.querySelector<HTMLAnchorElement>(".carousel-panel--active .raid-card")?.focus({ preventScroll: true });
    }
  }, [state.index]);

  const move = (offset: 1 | -1, position?: number) => {
    if (slides.length < 2 || state.motion) return;
    const from = selected;
    const target = position ?? (from + offset + slides.length) % slides.length;
    if (target === from) return;
    // Keep keyboard focus on the active card when the focused card is replaced.
    refocusCard.current = !!document.activeElement?.closest(".carousel-panel--active") && carousel.current?.contains(document.activeElement) === true;
    const direction = position === undefined ? offset
      : (target - from + slides.length) % slides.length <= (from - target + slides.length) % slides.length ? 1 : -1;
    setState(current => current.motion ? current : { index: target, motion: reduced ? null : { from, direction } });
  };

  return (
    <div className="raid-carousel" ref={carousel} role="region" aria-roledescription="輪播" aria-label={label}
      data-current={slide?.id} data-sliding={state.motion ? "true" : "false"}
      data-direction={state.motion?.direction === -1 ? "previous" : "next"}
      data-paused={paused ? "true" : "false"}
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
      onKeyDown={event => {
        if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && slides.length > 1) {
          event.preventDefault(); move(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}>
      {slide ? (
        <>
          <div className="carousel-slide"
            onPointerDown={event => {
              if (event.pointerType !== "touch" || slides.length < 2 || (event.target as Element).closest("button")) return;
              touchStart.current = { x: event.clientX, y: event.clientY, id: event.pointerId }; setTouching(true);
            }}
            onPointerUp={event => {
              const start = touchStart.current;
              if (!start || start.id !== event.pointerId) return;
              touchStart.current = null; setTouching(false);
              const dx = event.clientX - start.x, dy = event.clientY - start.y;
              if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.35) {
                suppressClick.current = Date.now() + 450; move(dx < 0 ? 1 : -1);
              }
            }}
            onPointerCancel={() => { touchStart.current = null; setTouching(false); }}
            onClickCapture={event => { if (Date.now() < suppressClick.current) { event.preventDefault(); event.stopPropagation(); } }}>
            <div className="carousel-viewport" style={{ "--carousel-slide-ms": `${SLIDE_MS}ms` } as React.CSSProperties}>
              {outgoing && state.motion && <div key={outgoing.id} className="carousel-panel carousel-panel--outgoing" aria-hidden="true" inert>
                <RaidCard slide={outgoing} showDetails={false} summary={summary} />
              </div>}
              <div key={slide.id} className="carousel-panel carousel-panel--active" role="group" aria-roledescription="投影片" aria-label={`${selected + 1} / ${slides.length}`}
                onAnimationEnd={event => { if (event.target === event.currentTarget && state.motion) finish(); }}>
                <RaidCard slide={slide} showDetails={false} summary={summary} />
              </div>
            </div>
            {slides.length > 1 && (
              <>
                <button className="carousel-edge carousel-edge--prev" type="button" onClick={() => move(-1)} aria-label="上一個項目">
                  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m15 5-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </button>
                <button className="carousel-edge carousel-edge--next" type="button" onClick={() => move(1)} aria-label="下一個項目">
                  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </button>
              </>
            )}
          </div>
          <div className="carousel-controls">
            <span className="carousel-position" aria-live={paused ? "polite" : "off"} aria-atomic="true">{selected + 1} / {slides.length}<span className="sr-only"> · {slide.code}</span></span>
            {slides.length > 1 && <div className="carousel-dots" role="group" aria-label="選擇項目">
              {slides.map((item, position) => <button type="button" key={item.id}
                aria-label={`顯示 ${item.code}：${item.name}`} aria-current={position === selected ? "true" : undefined}
                onClick={() => move(1, position)}><span aria-hidden="true"/></button>)}
            </div>}
          </div>
        </>
      ) : <p className="muted">目前尚未收錄此分類的副本。</p>}
    </div>
  );
}
