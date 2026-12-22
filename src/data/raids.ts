import m5sGuide1 from "../content/raids/m5s/guide/p1.md?raw";
import m5sGuide2 from "../content/raids/m5s/guide/p2.md?raw";
import m5sGuide3 from "../content/raids/m5s/guide/p3.md?raw";
import uwuGuide1 from "../content/raids/uwu/p1-garuda/guide/uwu-p1-garuda-guide.md?raw";
import uwuGuide2 from "../content/raids/uwu/p2-ifrit/guide/uwu-p2-ifrit-guide.md?raw";
import uwuGuide3 from "../content/raids/uwu/p3-titan/guide/uwu-p3-guide.md?raw";
import uwuGuide4 from "../content/raids/uwu/p4-ultima-early/guide/uwu-p4-ultima-early-guide.md?raw";
import uwuGuide5 from "../content/raids/uwu/p5-ultima-late/guide/ultima-late.md?raw";
import p3GuideMarkdown from "../content/raids/tea/p3-inception/guide/tea-p3-guide.md?raw";
import p1GuideMarkdown from "../content/raids/tea/p1-living-liquid/guide/p1-guide.md?raw";
import p15GuideMarkdown from "../content/raids/tea/p15-1211/guide/tea-p15-1211-guide.md?raw";
import p2GuideMarkdown from "../content/raids/tea/p2-sep/guide/tea-p2-sep-guide.md?raw";
import p4GuideMarkdown from "../content/raids/tea/p4-perfect/guide/notes.md?raw";
import { assetUrl } from "../lib/assetUrl";
import type { RaidCategory } from "./raidCategories";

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
  category: RaidCategory;
  status: ContentStatus;
  summary: string;
  phases: PhaseDefinition[];
};

// M5S keeps its standalone illustrated figures in the phase Markdown.
const m5sDiagramCount = (markdown: string) =>
  (markdown.match(/^\s{0,3}!\[/gm) ?? []).length;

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
    id: "uwu",
    shortName: "UWU",
    name: "絕究極神兵",
    englishName: "The Weapon’s Refrain (Ultimate)",
    category: "ultimate",
    status: "live",
    summary: "全程新 Minto：火神逆 Z、泰坦三連石牢自殺、爆擊 3111、亂擊坦 LB。風神只有攻略，其餘可單人即時走位，機制自動結算。",
    phases: [
      {
        id: "p1",
        order: 1,
        code: "P1",
        name: "風神・迦樓羅",
        subtitle: "Garuda",
        summary: "低氣壓、分身線與覺醒。此階段只提供圖文攻略。",
        status: "live",
        guide: {
          title: "風神・迦樓羅圖文攻略",
          markdown: uwuGuide1,
          imageBase: assetUrl("guides/uwu/p1-garuda"),
          diagramCount: 3,
        },
      },
      {
        id: "p2",
        order: 2,
        code: "P2",
        name: "火神・伊弗利特（逆 Z）",
        subtitle: "Ifrit",
        summary: "讀火圈、逆 Z 四楔、灼熱分工與四連突進。",
        status: "live",
        guide: {
          title: "火神・伊弗利特（逆 Z）圖文攻略",
          markdown: uwuGuide2,
          imageBase: assetUrl("guides/uwu/p2-ifrit"),
          diagramCount: 4,
        },
        simulator: {
          title: "火神・伊弗利特（逆 Z）｜即時走位模擬器",
          src: assetUrl("sims/uwu/p2-ifrit/index.html"),
          kind: "iframe-html",
        },
      },
      {
        id: "p3",
        order: 3,
        code: "P3",
        name: "泰坦（三連石牢自殺式）",
        subtitle: "Titan",
        summary: "第二輪重量、復活分工、石牢固定順位與轉場。",
        status: "live",
        guide: {
          title: "泰坦（三連石牢自殺式）圖文攻略",
          markdown: uwuGuide3,
          imageBase: assetUrl("guides/uwu/p3-titan"),
          diagramCount: 4,
        },
        simulator: {
          title: "泰坦（三連石牢自殺式）｜即時走位模擬器",
          src: assetUrl("sims/uwu/p3-titan/index.html"),
          kind: "iframe-html",
        },
      },
      {
        id: "p4a",
        order: 4,
        code: "P4A",
        name: "究極神兵・開場與追擊",
        subtitle: "Ultima Weapon / Predation",
        summary: "轉場後的爆雷、追擊與爆擊前跑位。",
        status: "live",
        guide: {
          title: "究極神兵・開場與追擊圖文攻略",
          markdown: uwuGuide4,
          imageBase: assetUrl("guides/uwu/p4-ultima-early"),
          diagramCount: 3,
        },
        simulator: {
          title: "究極神兵・開場與追擊｜即時走位模擬器",
          src: assetUrl("sims/uwu/p4-ultima-early/index.html"),
          kind: "iframe-html",
        },
      },
      {
        id: "p4b",
        order: 5,
        code: "P4B",
        name: "究極神兵・爆擊至收尾",
        subtitle: "Annihilation / Suppression",
        summary: "綠球 3111、亂擊坦 LB、紫球與三蠻神收尾。",
        status: "live",
        guide: {
          title: "究極神兵・爆擊至收尾圖文攻略",
          markdown: uwuGuide5,
          imageBase: assetUrl("guides/uwu/p5-ultima-late"),
          diagramCount: 3,
        },
        simulator: {
          title: "究極神兵・爆擊至收尾｜即時走位模擬器",
          src: assetUrl("sims/uwu/p5-ultima-late/index.html"),
          kind: "iframe-html",
        },
      },
    ],
  },
  {
    id: "m5s",
    shortName: "M5S",
    name: "阿卡狄亞零式登天鬥技場 次重量級1",
    englishName: "AAC Cruiserweight M1 (Savage)",
    category: "savage",
    status: "live",
    summary: "MMW 打法的圖文攻略與即時跑位模擬器。",
    phases: [
      {
        id: "p1",
        order: 1,
        code: "P1",
        name: "登天夜狂熱",
        subtitle: "Opening",
        summary: "從開場開始，練習判讀、站位及隊伍分工。",
        status: "live",
        guide: {
          title: "M5S P1・MMW 攻略",
          markdown: m5sGuide1,
          imageBase: assetUrl("guides/m5s"),
          diagramCount: m5sDiagramCount(m5sGuide1),
        },
        simulator: {
          title: "M5S P1・MMW 即時跑位模擬器",
          src: assetUrl("sims/m5s/index.html?phase=p1"),
          kind: "iframe-html",
        },
      },
      {
        id: "p2",
        order: 2,
        code: "P2",
        name: "返場夜狂熱",
        subtitle: "Mid-fight",
        summary: "分段複習舞池機制，並實際跑位驗證。",
        status: "live",
        guide: {
          title: "M5S P2・MMW 攻略",
          markdown: m5sGuide2,
          imageBase: assetUrl("guides/m5s"),
          diagramCount: m5sDiagramCount(m5sGuide2),
        },
        simulator: {
          title: "M5S P2・MMW 即時跑位模擬器",
          src: assetUrl("sims/m5s/index.html?phase=p2"),
          kind: "iframe-html",
        },
      },
      {
        id: "p3",
        order: 3,
        code: "P3",
        name: "高能夜狂熱",
        subtitle: "Finale",
        summary: "練習後半組合與收尾判定。",
        status: "live",
        guide: {
          title: "M5S P3・MMW 攻略",
          markdown: m5sGuide3,
          imageBase: assetUrl("guides/m5s"),
          diagramCount: m5sDiagramCount(m5sGuide3),
        },
        simulator: {
          title: "M5S P3・MMW 即時跑位模擬器",
          src: assetUrl("sims/m5s/index.html?phase=p3"),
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
