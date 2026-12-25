import { useLayoutEffect } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { raidCategories } from "../data/raidCategories";
import { PartyHero } from "../components/PartyHero";
import { HomeChangelog } from "../components/HomeChangelog";
import { RaidCrest } from "../components/RaidCrest";
import { RaidCarousel } from "../components/RaidCarousel";
import { WorkshopGlyph } from "../components/WorkshopGlyph";
import { categoryCardEntries, RaidCardList } from "../components/RaidCards";
import { liveRaids, livePhases } from "../data/raids";
import { siteConfig } from "../data/siteConfig";

export function HomePage() {
  const { categoryId } = useParams();
  const category = raidCategories.find(({ id }) => id === categoryId);
  const visibleCategories = category ? [category] : raidCategories;
  const raids = liveRaids();

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [categoryId]);

  if (categoryId && !category) return <Navigate to="/" replace />;

  const heroContent = <>
        {category && <RaidCrest raidId="hub" />}
        <span className="eyebrow">{siteConfig.raidGroupName}</span>
        <h1>{category ? `${category.name}攻略與模擬器` : <>FF14 高難度副本<br className="party-title-break" />攻略與模擬器</>}</h1>
        <p className="lede">{category ? category.id === "ultimate" ? "絕本的分階段圖文攻略與走位模擬。" : "依重量級整理零式各層圖文攻略與走位模擬。" : siteConfig.tagline}</p>
        {category && <div className="hero-facts">
          <span><strong>{raids.filter(raid => !category || raid.category === category.id).length}</strong> 個副本</span>
          <span><strong>{raids.filter(raid => !category || raid.category === category.id).reduce((total, raid) => total + livePhases(raid).length, 0)}</strong> 個階段</span>
          <span>繁中圖解 · 實戰走位</span>
        </div>}
        <p className="hero-disclaimer">{siteConfig.disclaimerShort}</p>
      </>;

  return (
    <main className={`page home-page${category ? "" : " cinematic-home"}`}>
      {category && <Link className="back-link" to="/">返回副本總覽</Link>}
      {category ? <section className="hero-panel home-hero">{heroContent}</section> : <PartyHero>
        <p className="cinematic-eyebrow">FINAL FANTASY XIV · 繁中服</p>
        <h1>{siteConfig.raidGroupName}</h1>
        <p className="cinematic-lead">固團攻略與模擬器</p>
        <p className="cinematic-desc">{siteConfig.tagline}</p>
      </PartyHero>}

      {!category && <div className="cinematic-archive"><div><p className="cinematic-eyebrow">DUTY ARCHIVE</p><h2>高難度副本</h2></div><p>圖文攻略 · 即時走位練習</p></div>}
      <div className={category ? undefined : "cinematic-categories"}>
      {visibleCategories.map(({ id, name }) => (
        <section className="raid-category" data-category={id} key={id} aria-labelledby={`category-${id}`}>
          <div className="section-head">
            <div><p className="section-kicker">{id === "ultimate" ? "ULTIMATE" : "SAVAGE"}</p><h2 id={`category-${id}`} className="section-title">{name}{document.documentElement.lang === "en" ? " Guides" : "攻略"}</h2></div>
            {!category && <Link className="ghost-btn" to={`/category/${id}`}>{document.documentElement.lang === "en" ? "View " : "查看"}{name}</Link>}
          </div>
          {category ? (
            <RaidCardList entries={categoryCardEntries({ category: id, raids: raids.filter(raid => raid.category === id) })} />
          ) : (
            <RaidCarousel key={id} category={id} raids={raids.filter(raid => raid.category === id)} />
          )}
        </section>
      ))}
      </div>
      {!category && (
        <Link className="home-workshop-entry" to="/workshop">
          <span className="home-workshop-mark"><WorkshopGlyph /></span>
          <span className="home-workshop-copy">
            <span className="section-kicker">WORKSHOP</span>
            <strong>璃娜的工作坊</strong>
            <span>獨立練習工具與 3D 模擬體驗</span>
          </span>
          <span className="home-workshop-link">進入工作坊</span>
        </Link>
      )}
      {!category && <HomeChangelog />}
    </main>
  );
}
