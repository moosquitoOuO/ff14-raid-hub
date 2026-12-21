import p3GuideMarkdown from "../content/raids/tea/p3-inception/guide/tea-p3-guide.md?raw";
import p1GuideMarkdown from "../content/raids/tea/p1-living-liquid/guide/p1-guide.md?raw";
import p15GuideMarkdown from "../content/raids/tea/p15-1211/guide/tea-p15-1211-guide.md?raw";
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
    summary: "P1 活水、P1.5 骰子、P2 sep改、P3 斷絕與 P4 完美亞歷山大的圖文攻略和跑位練習。",
    phases: [
      {
        id: "p1",
        order: 1,
        code: "P1",
        name: "活水（小怪無視）",
        subtitle: "Living Liquid",
        summary: "看風圈定南北，分工誘導與處理雙拍。含相對方位跑位練習。",
        status: "live",
        guide: {
          title: "P1 活水・小怪無視",
          markdown: p1GuideMarkdown,
          imageBase: assetUrl("guides/tea/p1-living-liquid"),
          diagramCount: 2,
        },
        simulator: {
          title: "P1 活水・小怪無視跑位練習",
          src: assetUrl("sims/tea/p1-living-liquid/index.html"),
          kind: "iframe-html",
        },
      },
      {
        id: "p15",
        order: 2,
        code: "P1.5",
        name: "骰子階段（1211式）",
        subtitle: "限制解除 / Limit Cut",
        summary: "四種起點、1～8 號站位的 1211 式圖文攻略與練習。",
        status: "live",
        guide: {
          title: "P1.5 骰子階段 1211式圖文攻略",
          markdown: p15GuideMarkdown,
          imageBase: assetUrl("guides/tea/p15-1211"),
          diagramCount: 4,
        },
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
        name: "雙體（sep改・D找TH）",
        subtitle: "殘暴正義號＋巡航驅逐者",
        summary: "13 階段圖文攻略與模擬器，預設台服野團常見的 D找TH。",
        status: "live",
        guide: {
          title: "P2 sep改・D找TH 圖文攻略",
          markdown: p2GuideMarkdown,
          imageBase: assetUrl("guides/tea/p2-sep"),
          diagramCount: 9,
        },
        simulator: {
          title: "P2 sep改・D找TH 互動式模擬器",
          src: assetUrl("sims/tea/p2-sep/index.html"),
          kind: "iframe-html",
        },
      },
      {
        id: "p3",
        order: 4,
        code: "P3",
        name: "本體（斷絕 3、4 固定）",
        subtitle: "Prime / Inception / Wormhole",
        summary: "ぬけまる式時停、時空潛行與斷絕 3、4 固定的圖解和跑位練習。",
        status: "live",
        guide: {
          title: "P3 時空潛行・斷絕 3、4 固定",
          markdown: p3GuideMarkdown,
          imageBase: assetUrl("guides/tea/p3-inception"),
          diagramCount: 2,
        },
        simulator: {
          title: "P3 ぬけまる式・斷絕 3、4 固定跑位練習",
          src: assetUrl("sims/tea/p3-inception/index.html"),
          kind: "iframe-html",
        },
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
          diagramCount: 31,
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
