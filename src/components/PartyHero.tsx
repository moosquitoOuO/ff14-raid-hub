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
  const [reducedMotion, setReducedMotion] = useState(getReducedMotion);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(() => typeof document !== "undefined" && document.hidden);
  const count = galleryPhotos.length;
  const next = (current + 1) % count;
  const photos = count > 1 ? [galleryPhotos[current], galleryPhotos[next]] : galleryPhotos.slice(0, 1);
  const paused = reducedMotion || hovered || focused || hidden;

  useEffect(() => {
    const mq = window.matchMedia(reducedMotionQuery);
    const motion = () => setReducedMotion(mq.matches);
    const visibility = () => setHidden(document.hidden);
    mq.addEventListener("change", motion);
    document.addEventListener("visibilitychange", visibility);
    return () => { mq.removeEventListener("change", motion); document.removeEventListener("visibilitychange", visibility); };
  }, []);

  useEffect(() => {
    if (count < 2 || paused || fading || !ready.has(galleryPhotos[current].id) || !ready.has(galleryPhotos[next].id)) return;
    const timer = window.setTimeout(() => setFading(true), DWELL_MS - FADE_MS);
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
    <section className="hero-panel home-hero party-hero" style={{ "--party-color": accent } as CSSProperties}
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
      <div className="party-ambient" aria-hidden="true">
        {photos.map((photo, i) => <div key={photo.id} className="party-ambient-shot" data-visible={(i === 0) !== fading}
          style={{ backgroundImage: `url("${assetUrl(galleryAsset(photo, "display"))}")` }} />)}
        <div className="party-wash" />
      </div>
      <div className="party-copy">{children}</div>
      <Link to="/gallery" className="party-album-link" aria-label="查看固團相簿" title="查看固團相簿" />
      <div className="party-carousel" role="region" aria-label="固定團照片輪播"
        data-current={galleryPhotos[current].id} data-paused={paused} data-fading={fading}>
          {photos.map((photo, i) => (
            <div className="party-slide" key={photo.id} data-visible={(i === 0) !== fading} aria-hidden="true">
              <img src={assetUrl(galleryAsset(photo, "display"))} alt="" width={photo.width} height={photo.height}
                loading="eager" decoding="async" onLoad={() => markReady(photo.id)} />
            </div>
          ))}

      </div>
      <div className="party-editorial-caption" aria-hidden="true">
        <div className="party-photo-caption"><strong>冒險留影</strong><span>{String(current + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}</span></div>
        <div className="party-progress">{galleryPhotos.map((photo, index) => <span key={photo.id} data-active={index === current} />)}</div>
      </div>
    </section>
  );
}
