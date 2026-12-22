import { useLayoutEffect } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { raidCategories } from "../data/raidCategories";
import { liveRaids } from "../data/raids";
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
    <main className="page">
      {category && <Link className="back-link" to="/">返回副本總覽</Link>}
      <section className="hero-panel">
        <span className="eyebrow">{siteConfig.raidGroupName}</span>
        <h1>{category ? `${category.name}攻略與模擬器` : siteConfig.siteTitle}</h1>
        <p className="lede">{siteConfig.tagline}</p>
      </section>

      {visibleCategories.map(({ id, name }) => (
        <section className="raid-category" key={id} aria-labelledby={`category-${id}`}>
          <div className="section-head">
            <h2 id={`category-${id}`} className="section-title">{name}</h2>
            {!category && <Link className="ghost-btn" to={`/category/${id}`}>查看{name}</Link>}
          </div>
          <div className="raid-grid">
            {raids.filter((raid) => raid.category === id).map((raid) => (
              <Link key={raid.id} className="raid-card" to={`/raid/${raid.id}`}>
                <h3>{raid.name}（{raid.shortName}）</h3>
                <p className="muted">{raid.englishName}</p>
                <p>{raid.summary}</p>
                <div className="card-actions">
                  <span className="solid-btn">進入副本</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
