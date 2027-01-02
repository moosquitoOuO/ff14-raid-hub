import { livePhases, liveRaids } from "../data/raids";
import { workshopTools } from "../data/workshop";
import { guideSections } from "./guideSections";

export type SearchEntry = { path: string; title: string; detail: string; kind: "guide" | "2d" | "3d" | "raid"; terms: string; section?: string };
let cache: SearchEntry[] | undefined;
export function normalizeSearch(text: string) {
  return text.normalize("NFKC").toLowerCase().replace(/[\s・·_/\-]+/g, "");
}
export function buildSearchIndex() {
  if (cache) return cache;
  const entries: SearchEntry[] = [];
  for (const raid of liveRaids()) {
    const raidTerms = [raid.shortName, raid.name, raid.englishName, raid.summary].join(" ");
    entries.push({ path: `/raid/${raid.id}`, title: raid.name, detail: raid.shortName, kind: "raid", terms: raidTerms });
    for (const phase of livePhases(raid)) {
      const base = `/raid/${raid.id}/${phase.id}`;
      const aliases = raid.id === "fru" && phase.id === "p1" ? "火雷圈 fire lightning halo" : "";
      const common = [raidTerms, phase.code, phase.name, phase.subtitle, phase.summary, aliases].join(" ");
      const title = `${raid.shortName} ${phase.code} · ${phase.name}`;
      if (phase.guide) {
        entries.push({ path: base + "/guide", title, detail: phase.guide.title, kind: "guide", terms: common });
        for (const section of guideSections(phase.guide.markdown)) {
          // Search real heading names or text with a genuine, stable section link.
          const search = new URLSearchParams({ section: section.id });
          entries.push({ path: base + "/guide?" + search, title: section.text, detail: title, kind: "guide", section: section.id, terms: common + " " + section.content, ...(raid.id === "fru" && phase.id === "p1" && /光輪召喚|halo/i.test(section.text) ? { detail: title + " · 火雷圈" } : {}) });
        }
      }
      if (phase.simulator) entries.push({ path: base + "/sim", title, detail: phase.simulator.title, kind: "2d", terms: common + " " + phase.simulator.title });
    }
  }
  for (const tool of workshopTools) {
    entries.push({path: "/workshop/" + tool.id, title: tool.name, detail: tool.strategy, kind: "3d", terms: [tool.phase, tool.strategy, tool.description, tool.id, tool.guideLabel, tool.guidePath === "/raid/fru/p1/guide" ? "火雷圈 fire lightning halo" : ""].join(" ")});
  }
  cache = entries;
  return entries;
}

export function queryEntries(query: string, entries = buildSearchIndex()) {
  const raw = query.trim();
  const tokens = raw.split(/\s+/).map(normalizeSearch).filter(Boolean);
  if (!tokens.length) return [];
  return entries.flatMap(entry => {
    const title = normalizeSearch(entry.title);
    const detail = normalizeSearch(entry.detail);
    const terms = normalizeSearch(entry.terms);
    const score = tokens.reduce((total, term) => {
      const points = title === term ? 120 : title.includes(term) ? 80 : detail.includes(term) ? 45 : terms.includes(term) ? 10 : -10000;
      return total + points;
    }, 0);
    return score < 0 ? [] : [{ entry, score: score + (entry.section ? 0 : 3) }];
  }).sort((a,b) => b.score - a.score).slice(0, 18).map(({entry})=>entry);
}
