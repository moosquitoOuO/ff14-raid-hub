export type WorkshopControl = {
  keys?: readonly string[];
  label?: string;
  action: string;
};

export type WorkshopTool = {
  id: string;
  name: string;
  phase: string;
  strategy: string;
  version: string;
  description: string;
  asset: string;
  guidePath: string;
  guideLabel: string;
  controls: readonly WorkshopControl[];
  controlNote: string;
};

export type WorkshopSection = {
  id: string;
  title: string;
  englishTitle: string;
  description: string;
  tools: readonly WorkshopTool[];
};

// Workshop groups are independent of the raid registry. Each tool preserves a
// stable direct route, so grouping the catalog never breaks existing bookmarks.
export const workshopSections: readonly WorkshopSection[] = [
  {
    id: "tea",
    title: "絕亞歷山大",
    englishTitle: "THE EPIC OF ALEXANDER",
    description: "依機制階段選擇 3D 走位練習工具。",
    tools: [
      {
        id: "tea1211-3d",
        name: "絕亞 1211 3D 模擬器",
        phase: "P1.5",
        strategy: "1211 骰子",
        version: "v0.1",
        description: "以第三人稱或戰術俯視進行麻將骰號練習，熟悉爆炸順序、走位與面向。直接在瀏覽器遊玩，不需安裝。",
        asset: "workshop/tea1211-3d/index.html",
        guidePath: "/raid/tea/p15/guide",
        guideLabel: "查看 1211 圖文攻略",
        controls: [
          { keys: ["WASD"], action: "走位" },
          { label: "左鍵拖曳・右鍵按住", action: "左鍵只轉鏡頭；右鍵鎖定並轉角色面向，鬆開解鎖；滾輪縮放" },
          { keys: ["J", "L"], action: "角色轉向" },
          { keys: ["V"], action: "切換第三人稱／戰術俯視" },
          { keys: ["Q", "E"], action: "防擊退／疾跑" },
          { keys: ["Space", "R"], action: "開始、暫停／重試" },
        ],
        controlNote: "支援相機相對／固定場地方向走位切換。手機可使用畫面方向按鍵及拖曳鏡頭。",
      },
      {
        id: "tea-p2-3d",
        name: "絕亞 P2 3D 模擬器",
        phase: "P2",
        strategy: "雙體 · sep改・D找TH",
        version: "v0.1",
        description: "預設完整 13 段隨機挑戰，以 sep改・D找TH 處理雙體的傳毒、場地定位及判定時間。另有全程逐步教學及分段練習，不需安裝。",
        asset: "workshop/tea-p2-3d/index.html",
        guidePath: "/raid/tea/p2/guide",
        guideLabel: "查看 P2 sep改・D找TH 圖文攻略",
        controls: [
          { keys: ["WASD", "方向鍵"], action: "依鏡頭走位；按住右鍵 W／S 前後、A／D 側移；V 俯視固定北向" },
          { label: "左鍵點擊場地", action: "移動至指定位置" },
          { label: "左鍵拖曳・右鍵按住", action: "左鍵只轉鏡頭；右鍵鎖定並轉角色面向，鬆開解鎖；滾輪縮放" },
          { keys: ["V"], action: "切換第三人稱／戰術俯視" },
          { keys: ["Enter", "Space"], action: "開始練習" },
          { keys: ["P", "R"], action: "暫停或繼續／重試" },
        ],
        controlNote: "預設全程挑戰（無提示），從開場到第 13 段連續演算。選擇「全程教學（暫停提示）」會在重要判定前自動暫停，依你的職能及當次隨機機制說明做法和原因；閱讀後按「繼續演練」恢復正常倒數，仍須親自完成走位及特殊動作。另可選擇分段練習。手機可使用畫面上的觸控操作。",
      },
    ],
  },
];

export const workshopTools = workshopSections.flatMap(section => section.tools);
