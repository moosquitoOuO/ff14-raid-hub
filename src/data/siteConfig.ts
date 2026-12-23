export type EditorCredit = {
  name: string;
  role: string;
};

export const siteConfig = {
  raidGroupName: "早八健康步道",
  siteTitle: "FF14 高難度副本攻略與模擬器",
  tagline: "絕本與零式的圖文攻略及即時走位練習。",
  disclaimer: "本網站是「早八健康步道」固定團自用的攻略彙整與練習站，由 AI 協助編輯，僅供參考，可能存在錯誤或遺漏。請自行核對遊戲內機制及原攻略；本站及編輯者不對因參考本站所造成的後果負責。",
  disclaimerShort: "固定團自用攻略・AI 協助編輯・僅供參考，錯漏及使用後果恕不負責。",
  locale: "zh-Hant",
  defaultTheme: "dark" as const,
  editors: [{ name: "霜璃娜", role: "編輯" }, { name: "愛莉", role: "編輯" }] satisfies EditorCredit[],
  reviewers: [{ name: "Jack傑哥", role: "攻略校對與模擬實測" }] satisfies EditorCredit[],
};

export const siteFullTitle = `${siteConfig.raidGroupName}｜${siteConfig.siteTitle}`;
export const siteCreditLine = `${siteConfig.raidGroupName} · 編輯：${siteConfig.editors.map((editor) => editor.name).join("、")}`;

export const siteReviewCreditLine = `攻略校對與模擬實測：${siteConfig.reviewers.map((reviewer) => reviewer.name).join("、")}`;
