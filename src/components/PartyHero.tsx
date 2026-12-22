import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { galleryAsset, galleryPhotos } from "../data/gallery";
import { assetUrl } from "../lib/assetUrl";

const DWELL_MS = 4600;
const FADE_MS = 1150;
const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
const getReducedMotion = () => typeof window !== "undefined" && window.matchMedia(reducedMotionQuery).matches;

export function PartyHero({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState(0);
  const [fading, setFading] = useState(false);
  const [ready, setReady] = useState<Set<string>>(() => new Set());
  const [manualPause, setManualPause] = useState(getReducedMotion);
  const [reducedMotion, setReducedMotion] = useState(getReducedMotion);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(() => typeof document !== "undefined" && document.hidden);
  const count = galleryPhotos.length;
  const next = (current + 1) % count;
  const photos = count > 1 ? [galleryPhotos[current], galleryPhotos[next]] : galleryPhotos.slice(0, 1);
  const paused = manualPause || hovered || focused || hidden;

  useEffect(() => {
    const mq = window.matchMedia(reducedMotionQuery);
    const motion = () => { setReducedMotion(mq.matches); if (mq.matches) setManualPause(true); };
    const visibility = () => setHidden(document.hidden);
    mq.addEventListener("change", motion);
    document.addEventListener("visibilitychange", visibility);
    return () => { mq.removeEventListener("change", motion); document.removeEventListener("visibilitychange", visibility); };
  }, []);

  useEffect(() => {
    if (count < 2 || paused || fading || !ready.has(galleryPhotos[current].id) || !ready.has(galleryPhotos[next].id)) return;
    const timer = window.setTimeout(() => {
      if (reducedMotion) setCurrent(next);
      else setFading(true);
    }, DWELL_MS - (reducedMotion ? 0 : FADE_MS));
    return () => window.clearTimeout(timer);
  }, [count, current, fading, next, paused, ready, reducedMotion]);

  useEffect(() => {
    if (!fading) return;
    const timer = window.setTimeout(() => { setCurrent(next); setFading(false); }, FADE_MS);
    return () => window.clearTimeout(timer);
  }, [fading, next]);

  if (!count) return <section className="hero-panel home-hero">{children}</section>;

  function markReady(id: string) {
    setReady(previous => previous.has(id) ? previous : new Set([...previous, id]));
  }

  const accent = galleryPhotos[fading ? next : current].color.join(",");
  return (
    <section className="hero-panel home-hero party-hero" style={{ "--party-color": accent } as CSSProperties}>
      <div className="party-ambient" aria-hidden="true">
        {photos.map((photo, i) => <div key={photo.id} className="party-ambient-shot" data-visible={(i === 0) !== fading}
          style={{ backgroundImage: `url("${assetUrl(galleryAsset(photo, "display"))}")` }} />)}
        <div className="party-wash" />
      </div>
      <div className="party-copy">{children}</div>
      <div className="party-carousel" role="region" aria-label="固定團照片輪播"
        data-current={galleryPhotos[current].id} data-paused={paused} data-fading={fading}
        onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
        onFocusCapture={() => setFocused(true)}
        onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
        <Link to="/gallery" className="party-album-link" aria-label="查看固團相簿">
          {photos.map((photo, i) => (
            <div className="party-slide" key={photo.id} data-visible={(i === 0) !== fading} aria-hidden="true">
              <img src={assetUrl(galleryAsset(photo, "display"))} alt="" width={photo.width} height={photo.height}
                loading="eager" decoding="async" onLoad={() => markReady(photo.id)} />
            </div>
          ))}
          <span className="party-album-cta"><svg viewBox="0 0 24 24" strokeWidth="1.6" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>查看固團相簿 <span aria-hidden="true">↗</span></span>
        </Link>
        {count > 1 && <button type="button" className="party-toggle" onClick={() => setManualPause(value => !value)}
          aria-label={manualPause ? "播放照片輪播" : "暫停照片輪播"} title={manualPause ? "播放照片輪播" : "暫停照片輪播"}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{manualPause ? <path d="m8 5 12 7-12 7Z"/> : <path d="M8 5h3v14H8zm6 0h3v14h-3z"/>}</svg>
        </button>}
      </div>
    </section>
  );
}
