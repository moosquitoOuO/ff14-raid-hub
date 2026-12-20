export type EditorCredit = {
  name: string;
  role: string;
};

export const siteConfig = {
  raidGroupName: "早八健康步道",
  siteTitle: "FF14 高難度副本攻略與模擬器",
  tagline: "絕本與零式的圖文攻略、互動模擬器。",
  locale: "zh-Hant",
  defaultTheme: "dark" as const,
  editors: [{ name: "霜璃娜", role: "編輯" }] satisfies EditorCredit[],
};

export const siteFullTitle = `${siteConfig.raidGroupName}｜${siteConfig.siteTitle}`;
export const siteCreditLine = `${siteConfig.raidGroupName} · 編輯：${siteConfig.editors.map((editor) => editor.name).join("、")}`;
