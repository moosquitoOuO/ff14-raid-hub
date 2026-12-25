import { useState } from "react";
import entries from "../data/changelog.json";

const categories: Record<string, string> = {
  feature: "新增",
  fix: "修正",
  interface: "介面",
  maintenance: "維護",
};

const RECENT_LIMIT = 3;

export function HomeChangelog() {
  const [expanded, setExpanded] = useState(false);
  const english = document.documentElement.lang === "en";
  const renderEntry = (entry: (typeof entries)[number]) => (
    <li key={entry.id}>
      <time dateTime={entry.date}>{entry.date}</time>
      <span className="home-changelog-category">{categories[entry.category]}</span>
      <span className="home-changelog-note">{english ? entry.en : entry.tc}</span>
    </li>
  );

  return (
    <section className="home-changelog" aria-labelledby="home-changelog-title">
      <div className="home-changelog-head">
        <div>
          <p className="section-kicker">CHANGELOG</p>
          <h2 id="home-changelog-title" className="section-title">更新紀錄</h2>
        </div>
        <span className="home-changelog-subtitle">依版本紀錄日期排列</span>
      </div>
      <ol className="home-changelog-list">
        {entries.slice(0, RECENT_LIMIT).map(renderEntry)}
      </ol>
      <button
        className="home-changelog-toggle"
        type="button"
        onClick={() => setExpanded(previous => !previous)}
        aria-expanded={expanded}
        aria-controls="home-changelog-archive"
      >
        {expanded ? "收合更新紀錄" : "查看完整更新紀錄"}
        <span aria-hidden="true" className="home-changelog-chevron" />
      </button>
      <ol id="home-changelog-archive" className="home-changelog-list" start={RECENT_LIMIT + 1} hidden={!expanded}>
        {entries.slice(RECENT_LIMIT).map(renderEntry)}
      </ol>
    </section>
  );
}
