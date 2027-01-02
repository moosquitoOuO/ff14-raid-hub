import { useLayoutEffect } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { raidCategories } from "../data/raidCategories";
import { RecentPracticeCard } from "../components/RecentPractice";
import { PartyHero } from "../components/PartyHero";
import { HomeChangelog } from "../components/HomeChangelog";
import { RaidCarousel } from "../components/RaidCarousel";
import { assetUrl } from "../lib/assetUrl";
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
    <main className={`page home-page${category ? " editorial-category" : " cinematic-home"}`}>
      {category && <Link className="back-link" to="/">返回副本總覽</Link>}
      {category ? <section className="hero-panel home-hero">{heroContent}</section> : <PartyHero>
        <p className="cinematic-eyebrow">FINAL FANTASY XIV · 繁中服</p>
        <h1>{document.documentElement.lang === "en" ? siteConfig.raidGroupName : <>早八<br />健康步道</>}</h1>
        <p className="cinematic-lead">攻略與走位練習</p>
        <p className="cinematic-desc">{siteConfig.tagline}</p>
      </PartyHero>}

      {!category && <RecentPracticeCard />}
      {!category && <div className="cinematic-archive"><h2>副本攻略</h2><p>圖文攻略 · 即時走位練習</p></div>}
      <div className={category ? undefined : "cinematic-categories"}>
      {visibleCategories.map(({ id, name }) => (
        <section className="raid-category" data-category={id} key={id} aria-labelledby={`category-${id}`}>
          <div className="section-head">
            <div><h2 id={`category-${id}`} className="section-title">{name}</h2></div>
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
      {!category && <div className="editorial-home-bottom">
        <Link className="home-workshop-entry" to="/workshop">
          <span className="home-workshop-copy">
            <strong>璃娜的工作坊</strong>
            <span>獨立練習工具與 3D 模擬體驗</span>
            <span className="home-workshop-link">進入工作坊</span>
          </span>
          <img className="home-workshop-portrait" src={assetUrl("workshop/shared/lina-encourage.webp")} alt="" width="480" height="536" loading="lazy" />
        </Link>
        <HomeChangelog />
      </div>}
    </main>
  );
}
