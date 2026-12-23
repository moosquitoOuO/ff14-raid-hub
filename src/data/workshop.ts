export type WorkshopTool = {
  id: string;
  name: string;
  version: string;
  description: string;
  asset: string;
};

// Independent of the Ultimate and Savage registry. A future workshop tool
// can add another entry without changing either raid category.
export const workshopTools: readonly WorkshopTool[] = [
  {
    id: "tea1211-3d",
    name: "絕亞 1211 3D 模擬器",
    version: "v0.1",
    description: "以第三人稱或戰術俯視進行麻將骰號練習，熟悉爆炸順序、走位與面向。直接在瀏覽器遊玩，不需安裝。",
    asset: "workshop/tea1211-3d/index.html",
  },
];
