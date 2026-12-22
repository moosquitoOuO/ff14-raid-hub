import { Link, Navigate, useParams } from "react-router-dom";
import { useLayoutEffect } from "react";
import { RaidCrest } from "../components/RaidCrest";
import { savageSeries, savageTiers } from "../data/raidCategories";
import { liveRaids, livePhases } from "../data/raids";

export function SavageSeriesPage() {
  const { seriesId } = useParams();
  const series = savageSeries.find(item => item.id === seriesId);
  const floors = liveRaids().filter(raid => raid.category === "savage" && (series ? raid.savageSeries === series.id : seriesId === "other" && !savageSeries.some(item => item.id === raid.savageSeries)));
  useLayoutEffect(() => { window.scrollTo({top:0,behavior:"auto"}); }, [seriesId]);
  if (!floors.length) return <Navigate to="/category/savage" replace />;
  const title = series?.name ?? "其他零式";
  const phases = floors.flatMap(livePhases);
  const groups = savageTiers.map(tier => ({...tier, floors: floors.filter(raid => raid.savageTier === tier.id)}));
  const otherFloors = floors.filter(raid => !raid.savageTier);

  return (
    <main className="page raid-overview series-page">
      <Link className="back-link" to="/category/savage">返回零式系列</Link>
      <section className="hero-panel raid-hero" data-raid={series?.crest ?? "arcadion"}>
        <RaidCrest raidId={series?.crest ?? "arcadion"} />
        <span className="eyebrow">SAVAGE SERIES</span>
        <h1>{title}</h1>
        <p className="lede">{series?.englishName ?? "Other Savage encounters"}</p>
        <div className="hero-facts"><span><strong>{floors.length}</strong> 層副本</span><span><strong>{phases.length}</strong> 個階段</span></div>
      </section>
      <section aria-labelledby="floor-heading">
        <div className="section-head"><div><p className="section-kicker">ENCOUNTERS</p><h2 className="section-title" id="floor-heading">各層攻略</h2></div></div>
        <div className="series-tier-status" aria-label="重量級收錄狀態">
          {groups.map(group => <span key={group.id} className={group.floors.length ? "series-tier-live" : ""}>{group.name}<small>{group.floors.length ? `${group.floors.length} 層` : "未收錄"}</small></span>)}
        </div>
        {[...groups, {id:"other",name:"其他",floors:otherFloors}].filter(group=>group.floors.length).map(group=>(
        <section className="series-tier-group" key={group.id} aria-labelledby={`tier-${group.id}`}>
          <h3 id={`tier-${group.id}`}>{group.name}</h3>
          <div className="series-floors">
          {group.floors.map(raid => <Link key={raid.id} className="raid-card series-floor" data-raid={raid.id} to={`/raid/${raid.id}`}>
            <div className="raid-card-art"><span className="raid-short-code">{raid.shortName}</span><RaidCrest raidId={raid.id}/></div>
            <div className="raid-card-copy"><h3>{raid.name}</h3><p className="raid-english muted">{raid.englishName}</p><p className="raid-summary">{raid.summary}</p><div className="raid-card-bottom"><span className="phase-count">{livePhases(raid).length} 個階段 · {livePhases(raid).filter(phase=>phase.simulator).length} 段可練</span><span className="raid-card-cta">進入副本</span></div></div>
          </Link>)}
          </div>
        </section>
        ))}
      </section>
    </main>
  );
}
