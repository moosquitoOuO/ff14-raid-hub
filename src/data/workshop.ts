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

// UWU uses a shared 3D renderer; phase-specific duty actions are listed separately.
const uwuCommonControls: readonly WorkshopControl[] = [
  { keys: ["WASD", "方向鍵"], action: "依鏡頭走位；按住右鍵 W／S 前後、A／D 側移；V 俯視固定北向" },
  { label: "左鍵點擊場地", action: "移動至指定位置" },
  { label: "左鍵拖曳・右鍵按住", action: "左鍵只轉鏡頭；右鍵鎖定並轉角色面向，鬆開解鎖；滾輪縮放" },
  { keys: ["V"], action: "切換第三人稱／戰術俯視" },
  { keys: ["Shift"], action: "疾跑" },
  { keys: ["P", "R"], action: "暫停或繼續／重試" },
];
const uwuControlNote = "選擇挑戰或教學模式，可透過種子重現機制。手機可使用畫面上的觸控操作。";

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
        id: "tea-p1-3d",
        name: "絕亞 P1 3D 模擬器",
        phase: "P1",
        strategy: "活水・小怪無視",
        version: "v0.1",
        description: "活水階段的完整練習：水柱定向、誘導、雙拍與減傷。支援隨機種子及教學提示。",
        asset: "workshop/tea-p1-3d/index.html",
        guidePath: "/raid/tea/p1/guide",
        guideLabel: "查看 P1 活水圖文攻略",
        controls: [
          { keys: ["WASD"], action: "依鏡頭方向走位" },
          { label: "左鍵拖曳・右鍵按住", action: "左鍵只轉鏡頭；右鍵鎖定並轉角色面向，鬆開解鎖；滾輪縮放" },
          { keys: ["V"], action: "切換第三人稱／戰術俯視" },
          { keys: ["Q", "E", "X"], action: "職能技能／減傷或治療／爆發" },
          { keys: ["P", "R"], action: "暫停或繼續／重試" },
        ],
        controlNote: "選擇挑戰或教學模式，可透過種子重現機制。手機可使用畫面上的觸控操作。",
      },
      {
        id: "tea1211-3d",
        name: "絕亞 1211 3D 模擬器",
        phase: "P1.5",
        strategy: "1211 骰子",
        version: "v0.1",
        description: "麻將骰號練習，熟悉四種起點的爆炸順序、走位與面向。",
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
        description: "完整 13 段隨機挑戰，練習傳毒、場地定位及判定時間，亦有全程教學及分段練習。",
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
      {
        id: "tea-p3-3d",
        name: "絕亞 P3 3D 模擬器",
        phase: "P3",
        strategy: "ぬけまる式・斷絕 34 固定",
        version: "v0.1",
        description: "時間停止、時空潛行、次元斷絕與三體轉場；支援隨機骰號及教學提示。",
        asset: "workshop/tea-p3-3d/index.html",
        guidePath: "/raid/tea/p3/guide",
        guideLabel: "查看 P3 時停・斷絕圖文攻略",
        controls: [
          { keys: ["WASD", "方向鍵"], action: "依鏡頭方向走位" },
          { label: "左鍵點擊場地", action: "移動至指定位置" },
          { label: "左鍵拖曳・右鍵按住", action: "左鍵只轉鏡頭；右鍵鎖定並轉角色面向，鬆開解鎖；滾輪縮放" },
          { keys: ["V"], action: "切換第三人稱／戰術俯視" },
          { keys: ["J", "L"], action: "角色轉向" },
          { keys: ["Q", "E", "F"], action: "防擊退／疾跑／坦克 LB3" },
          { keys: ["R"], action: "重試" },
        ],
        controlNote: "選擇挑戰或教學模式，可透過種子重現機制。手機可使用畫面上的觸控操作。",
      },
      {
        id: "tea-p4-3d",
        name: "絕亞 P4 3D 模擬器",
        phase: "P4",
        strategy: "完美亞歷山大・魚子醬",
        version: "v0.1",
        description: "完整五段走位演練：終審判決、未來觀測 α／β、兩輪神聖大審判與時間牢獄。提供隨機種子、全程教學及分段練習。",
        asset: "workshop/tea-p4-3d/index.html",
        guidePath: "/raid/tea/p4/guide",
        guideLabel: "查看 P4 魚子醬圖文攻略",
        controls: [
          { keys: ["WASD", "方向鍵"], action: "依鏡頭方向走位" },
          { label: "左鍵點擊場地", action: "移動至指定位置" },
          { label: "左鍵拖曳・右鍵按住", action: "左鍵只轉鏡頭；右鍵鎖定並轉角色面向，鬆開解鎖；滾輪縮放" },
          { keys: ["V"], action: "切換第三人稱／戰術俯視" },
          { keys: ["E", "Esc"], action: "收刀" },
          { keys: ["Shift", "Space"], action: "疾跑／跳躍" },
          { keys: ["R"], action: "重試" },
        ],
        controlNote: "選擇挑戰或教學模式，可透過種子重現機制。手機可使用畫面上的觸控操作。",
      },
    ],
  },
  {
    id: "uwu",
    title: "絕 究極武器破壞作戰",
    englishTitle: "THE WEAPON'S REFRAIN",
    description: "以新 Minto 為基礎，練習火神、泰坦及究極武器前後半。",
    tools: [
      {
        id: "uwu-p2-3d",
        name: "絕神兵 P2 火神 3D 模擬器",
        phase: "P2",
        strategy: "新 Minto・火神逆 Z",
        version: "v0.1",
        description: "練習地火養柱、逆 Z 拆柱、熱風分工、隨機方向的覺醒四連衝與收尾。",
        asset: "workshop/uwu-p2-3d/index.html",
        guidePath: "/raid/uwu/p2/guide",
        guideLabel: "查看火神逆 Z 圖文攻略",
        controls: [
          ...uwuCommonControls,
          { keys: ["1", "2", "3"], action: "攻擊／防護／職能技能" },
        ],
        controlNote: uwuControlNote,
      },
      {
        id: "uwu-p3-3d",
        name: "絕神兵 P3 泰坦 3D 模擬器",
        phase: "P3",
        strategy: "新 Minto・自殺三連石牢",
        version: "v0.1",
        description: "讀落石缺口接擊退、斜引衝拳與三桶連爆，練習復活、覺醒雙衝拳及後半外圈跑法。",
        asset: "workshop/uwu-p3-3d/index.html",
        guidePath: "/raid/uwu/p3/guide",
        guideLabel: "查看泰坦三連石牢圖文攻略",
        controls: [
          ...uwuCommonControls,
          { keys: ["1", "2", "3"], action: "攻擊石牢／減傷／復活或治療" },
          { keys: ["E"], action: "接受復活" },
        ],
        controlNote: uwuControlNote,
      },
      {
        id: "uwu-p4-3d",
        name: "絕神兵 P4A 3D 模擬器",
        phase: "P4A",
        strategy: "新 Minto・追擊十字無視",
        version: "v0.1",
        description: "四連極限爆發、神兵開場、追擊十字無視與一運後到二運前走位。",
        asset: "workshop/uwu-p4-3d/index.html",
        guidePath: "/raid/uwu/p4a/guide",
        guideLabel: "查看究極武器開場與追擊圖文攻略",
        controls: [
          ...uwuCommonControls,
          { keys: ["1", "2", "3"], action: "攻擊裝置／防護／坦克仇恨或治療" },
          { keys: ["E"], action: "使用分配的 LB3" },
        ],
        controlNote: uwuControlNote,
      },
      {
        id: "uwu-p5-3d",
        name: "絕神兵 P4B 3D 模擬器",
        phase: "P4B",
        strategy: "新 Minto・綠球 3111／亂擊雙坦 LB3",
        version: "v0.1",
        description: "練習爆擊、亂擊、紫球與三蠻神收尾，含八職能、隨機點名及分段教學。",
        asset: "workshop/uwu-p5-3d/index.html",
        guidePath: "/raid/uwu/p4b/guide",
        guideLabel: "查看究極武器爆擊至收尾圖文攻略",
        controls: [
          ...uwuCommonControls,
          { keys: ["1", "2", "3"], action: "攻擊或破石牢／防護／職能技能或坦克 LB" },
        ],
        controlNote: uwuControlNote,
      },
    ],
  },
];

export const workshopTools = workshopSections.flatMap(section => section.tools);
