import p2GuideMarkdown from "../content/raids/tea/p2-sep/guide/tea-p2-sep-guide.md?raw";
import p4GuideMarkdown from "../content/raids/tea/p4-perfect/guide/notes.md?raw";
import { assetUrl } from "../lib/assetUrl";

export type ContentStatus = "live" | "coming-soon";

export type GuideContent = {
  title: string;
  markdown: string;
  imageBase: string;
  diagramCount: number;
};

export type SimulatorContent = {
  title: string;
  src: string;
  kind: "iframe-html";
};

export type PhaseDefinition = {
  id: string;
  order: number;
  code: string;
  name: string;
  subtitle: string;
  summary: string;
  status: ContentStatus;
  guide?: GuideContent;
  simulator?: SimulatorContent;
  guideSlotReady?: boolean;
  simulatorSlotReady?: boolean;
};

export type RaidDefinition = {
  id: string;
  shortName: string;
  name: string;
  englishName: string;
  category: "ultimate" | "savage";
  status: ContentStatus;
  summary: string;
  phases: PhaseDefinition[];
};

export const raids: RaidDefinition[] = [
  {
    id: "tea",
    shortName: "TEA",
    name: "絕亞歷山大討滅戰",
    englishName: "The Epic of Alexander",
    category: "ultimate",
    status: "live",
    summary: "P1.5 骰子、P2 sep改與 P4 完美亞歷山大的攻略與模擬器。",
    phases: [
      {
        id: "p1",
        order: 1,
        code: "P1",
        name: "活水",
        subtitle: "Living Liquid",
        summary: "開場活水分裂與洗手流程。",
        status: "coming-soon",
        guideSlotReady: true,
        simulatorSlotReady: true,
      },
      {
        id: "p15",
        order: 2,
        code: "P1.5",
        name: "骰子階段（1211式）",
        subtitle: "限制解除 / Limit Cut",
        summary: "限制解除 1～8 號的 1211 式站位練習。",
        status: "live",
        guideSlotReady: true,
        simulator: {
          title: "P1.5 骰子階段 1211式模擬器",
          src: assetUrl("sims/tea/p15-1211/tea-1211-simulator.html"),
          kind: "iframe-html",
        },
      },
      {
        id: "p2",
        order: 3,
        code: "P2",
        name: "雙體（sep改）",
        subtitle: "殘暴正義號＋巡航驅逐者",
        summary: "13 階段圖文攻略與 sep改互動模擬器。",
        status: "live",
        guide: {
          title: "P2 sep改完整圖文攻略",
          markdown: p2GuideMarkdown,
          imageBase: assetUrl("guides/tea/p2-sep"),
          diagramCount: 10,
        },
        simulator: {
          title: "P2 sep改互動式模擬器",
          src: assetUrl("sims/tea/p2-sep/index.html"),
          kind: "iframe-html",
        },
      },
      {
        id: "p3",
        order: 4,
        code: "P3",
        name: "時空潛行",
        subtitle: "Prime / Inception / Wormhole",
        summary: "本體、未來與蟲洞三線並行。",
        status: "coming-soon",
        guideSlotReady: true,
        simulatorSlotReady: true,
      },
      {
        id: "p4",
        order: 5,
        code: "P4",
        name: "完美亞歷山大",
        subtitle: "Perfect Alexander",
        summary: "機制圖文攻略與互動模擬器，涵蓋終審判決、未來觀測、地火與時間牢獄。",
        status: "live",
        guide: {
          title: "P4 完美亞歷山大機制圖文教學攻略",
          markdown: p4GuideMarkdown,
          imageBase: assetUrl("guides/tea/p4-perfect"),
          diagramCount: 37,
        },
        simulator: {
          title: "P4 完美亞歷山大互動模擬器",
          src: assetUrl("sims/tea/p4-perfect/ff14-tea-p4-simulator.html"),
          kind: "iframe-html",
        },
      },
    ],
  },
  {
    id: "dsr",
    shortName: "DSR",
    name: "絕龍詩戰爭",
    englishName: "Dragonsong's Reprise",
    category: "ultimate",
    status: "coming-soon",
    summary: "絕龍詩戰爭。",
    phases: [],
  },
  {
    id: "top",
    shortName: "TOP",
    name: "絕歐米茄驗證戰",
    englishName: "The Omega Protocol",
    category: "ultimate",
    status: "coming-soon",
    summary: "絕歐米茄驗證戰。",
    phases: [],
  },
  {
    id: "fru",
    shortName: "FRU",
    name: "絕伊甸希望樂園",
    englishName: "Futures Rewritten",
    category: "ultimate",
    status: "coming-soon",
    summary: "絕伊甸希望樂園。",
    phases: [],
  },
];

export function liveRaids(): RaidDefinition[] {
  return raids.filter((raid) => raid.status === "live");
}

export function livePhases(raid: RaidDefinition): PhaseDefinition[] {
  return raid.phases.filter((phase) => phase.status === "live");
}

export function getRaid(raidId: string): RaidDefinition | undefined {
  return liveRaids().find((raid) => raid.id === raidId);
}

export function getPhase(raidId: string, phaseId: string): PhaseDefinition | undefined {
  const raid = getRaid(raidId);
  return raid ? livePhases(raid).find((phase) => phase.id === phaseId) : undefined;
}
