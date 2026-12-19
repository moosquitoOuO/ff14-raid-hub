export type EditorCredit = {
  name: string;
  role: string;
  note?: string;
};

export type StaticMember = {
  name: string;
  role?: string;
};

export const siteConfig = {
  raidGroupName: "早八健康步道",
  siteTitle: "FF14 高難度副本攻略與模擬器整合站",
  siteTitleShort: "高難度副本整合站",
  tagline: "絕本／零式圖文攻略與互動模擬器，給固定團反覆練習用。",
  locale: "zh-Hant",
  defaultTheme: "dark" as const,
  editors: [
    { name: "霜璃娜", role: "編輯" },
  ] satisfies EditorCredit[],
  staticMembers: [
    { name: "早八健康步道", role: "固定團" },
  ] satisfies StaticMember[],
};

export const siteFullTitle = `${siteConfig.raidGroupName}｜${siteConfig.siteTitle}`;
