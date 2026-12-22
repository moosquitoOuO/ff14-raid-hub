import { useState } from "react";
import { Link } from "react-router-dom";
import { savageSeries, type RaidCategory } from "../data/raidCategories";
import { livePhases, type RaidDefinition } from "../data/raids";
import { RaidCrest } from "./RaidCrest";

type Props = { category: RaidCategory; raids: RaidDefinition[] };
type Slide = { id: string; code: string; name: string; englishName: string; summary: string; crest: string; to: string; details: string; cta: string };

export function RaidCarousel({ category, raids }: Props) {
  const slides: Slide[] = category === "ultimate" ? raids.map(raid => ({
    id: raid.id, code: raid.shortName, name: raid.name, englishName: raid.englishName, summary: raid.summary,
    crest: raid.id, to: `/raid/${raid.id}`, details: `${livePhases(raid).length} 個階段 · ${livePhases(raid).filter(phase => phase.simulator).length} 段可練`, cta: "進入副本",
  })) : savageSeries.flatMap(series => {
    const floors = raids.filter(raid => raid.savageSeries === series.id);
    const phases = floors.flatMap(livePhases);
    return floors.length ? [{
      id: series.id, code: series.code, name: series.name, englishName: series.englishName, summary: series.summary,
      crest: series.crest, to: `/category/savage/${series.id}`, details: `${floors.length} 層副本 · ${phases.length} 個階段`, cta: "查看系列",
    }] : [];
  });
  // Keep unclassified future content accessible rather than silently dropping it.
  if (category === "savage") {
    const unmatched = raids.filter(raid => !savageSeries.some(series => series.id === raid.savageSeries));
    if (unmatched.length) slides.push({id:"other",code:"SAVAGE",name:"其他零式",englishName:"Other Savage encounters",summary:"已收錄的其他零式副本。",crest:"arcadion",to:"/category/savage/other",details:`${unmatched.length} 層副本`,cta:"查看系列"});
  }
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
            <Link className="raid-card" data-raid={slide.crest} to={slide.to}>
              <div className="raid-card-art">
                <span className="raid-short-code">{slide.code}</span>
                <RaidCrest raidId={slide.crest} />
              </div>
              <div className="raid-card-copy">
                <h3>{slide.name}</h3>
                <p className="raid-english muted">{slide.englishName}</p>
                <p className="raid-summary">{slide.summary}</p>
                <div className="raid-card-bottom">
                  <span className="phase-count">{slide.details}</span>
                  <span className="raid-card-cta">{slide.cta}</span>
                </div>
              </div>
            </Link>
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
