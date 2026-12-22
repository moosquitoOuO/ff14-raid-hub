import { useLayoutEffect } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { raidCategories } from "../data/raidCategories";
import { RaidCrest } from "../components/RaidCrest";
import { RaidCarousel } from "../components/RaidCarousel";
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

  return (
    <main className="page home-page">
      {category && <Link className="back-link" to="/">返回副本總覽</Link>}
      <section className="hero-panel home-hero">
        <RaidCrest raidId="hub" />
        <span className="eyebrow">{siteConfig.raidGroupName}</span>
        <h1>{category ? `${category.name}攻略與模擬器` : siteConfig.siteTitle}</h1>
        <p className="lede">{category ? category.id === "ultimate" ? "絕本的分階段圖文攻略與走位模擬。" : "依重量級整理零式各層圖文攻略與走位模擬。" : siteConfig.tagline}</p>
        <div className="hero-facts">
          <span><strong>{raids.filter(raid => !category || raid.category === category.id).length}</strong> 個副本</span>
          <span><strong>{raids.filter(raid => !category || raid.category === category.id).reduce((total, raid) => total + livePhases(raid).length, 0)}</strong> 個階段</span>
          <span>繁中圖解 · 實戰走位</span>
        </div>
        <p className="hero-disclaimer">{siteConfig.disclaimerShort}</p>
      </section>

      {visibleCategories.map(({ id, name }) => (
        <section className="raid-category" data-category={id} key={id} aria-labelledby={`category-${id}`}>
          <div className="section-head">
            <div><p className="section-kicker">{id === "ultimate" ? "ULTIMATE" : "SAVAGE"}</p><h2 id={`category-${id}`} className="section-title">{name}攻略</h2></div>
            {!category && <Link className="ghost-btn" to={`/category/${id}`}>查看{name}</Link>}
          </div>
          <RaidCarousel
            key={`${categoryId ?? "home"}-${id}`}
            category={id}
            raids={raids.filter(raid => raid.category === id)}
          />
        </section>
      ))}
    </main>
  );
}
