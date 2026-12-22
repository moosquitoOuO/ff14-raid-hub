import { Link } from "react-router-dom";
import { savageSeries, type RaidCategory } from "../data/raidCategories";
import { livePhases, type RaidDefinition } from "../data/raids";
import { RaidCrest } from "./RaidCrest";

export type RaidCardProps = { category: RaidCategory; raids: RaidDefinition[] };
export type RaidCardEntry = { id: string; code: string; name: string; englishName: string; summary: string; crest: string; to: string; details: string; cta: string };

export function categoryCardEntries({ category, raids }: RaidCardProps): RaidCardEntry[] {
  const slides: RaidCardEntry[] = category === "ultimate" ? raids.map(raidCardEntry) : savageSeries.flatMap(series => {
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
  return slides;
}

export function raidCardEntry(raid: RaidDefinition): RaidCardEntry {
  return {
    id: raid.id, code: raid.shortName, name: raid.name, englishName: raid.englishName, summary: raid.summary,
    crest: raid.id, to: `/raid/${raid.id}`, details: `${livePhases(raid).length} 個階段 · ${livePhases(raid).filter(phase => phase.simulator).length} 段可練`, cta: "進入副本",
  };
}

export function RaidCard({ slide, className, showDetails = true, summary = slide.summary }: { slide: RaidCardEntry; className?: string; showDetails?: boolean; summary?: string }) {
  return (
    <Link className={className ? `raid-card ${className}` : "raid-card"} data-raid={slide.crest} to={slide.to}>
      <div className="raid-card-art">
        <span className="raid-short-code">{slide.code}</span>
        <RaidCrest raidId={slide.crest} />
      </div>
      <div className="raid-card-copy">
        <h3>{slide.name}</h3>
        <p className="raid-english muted">{slide.englishName}</p>
        <p className="raid-summary">{summary}</p>
        <div className="raid-card-bottom">
          {showDetails && <span className="phase-count">{slide.details}</span>}
          <span className="raid-card-cta">{slide.cta}</span>
        </div>
      </div>
    </Link>
  );
}

export function RaidCardList({ entries, className, cardClassName }: { entries: RaidCardEntry[]; className?: string; cardClassName?: string }) {
  if (!entries.length) return <p className="muted">目前尚未收錄此分類的副本。</p>;
  return (
    <ul className={className ? `raid-list ${className}` : "raid-list"} role="list">
      {entries.map(entry => <li key={entry.id}><RaidCard slide={entry} className={cardClassName} /></li>)}
    </ul>
  );
}
