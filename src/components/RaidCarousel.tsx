import { useState } from "react";
import { categoryCardEntries, RaidCard, type RaidCardProps } from "./RaidCards";

export function RaidCarousel({ category, raids }: RaidCardProps) {
  const slides = categoryCardEntries({ category, raids });
  const [index, setIndex] = useState(0);
  const selected = slides.length ? Math.min(index, slides.length - 1) : 0;
  const slide = slides[selected];
  const label = category === "ultimate" ? "絕本副本輪播" : "零式系列輪播";
  const move = (offset: number) => {
    if (slides.length > 1) setIndex(current => (Math.min(current, slides.length - 1) + offset + slides.length) % slides.length);
  };

  return (
    <div className="raid-carousel" role="region" aria-roledescription="輪播" aria-label={label}
      onKeyDown={event => {
        if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && slides.length > 1) {
          event.preventDefault(); move(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}>
      {slide ? (
        <>
          <div className="carousel-slide" role="group" aria-roledescription="投影片" aria-label={`${selected + 1} / ${slides.length}`}>
            <RaidCard slide={slide} showDetails={false} summary={category === "ultimate" ? "圖文攻略與即時走位練習。" : "依重量級整理的零式攻略與走位練習。"} />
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
            <span className="carousel-position" aria-live="polite" aria-atomic="true">{selected + 1} / {slides.length}<span className="sr-only"> · {slide.code}</span></span>
            {slides.length > 1 && <div className="carousel-dots" role="group" aria-label="選擇項目">
              {slides.map((item, position) => <button type="button" key={item.id}
                aria-label={`顯示 ${item.code}：${item.name}`} aria-current={position === selected ? "true" : undefined}
                onClick={() => setIndex(position)}><span aria-hidden="true"/></button>)}
            </div>}
          </div>
        </>
      ) : <p className="muted">目前尚未收錄此分類的副本。</p>}
    </div>
  );
}
