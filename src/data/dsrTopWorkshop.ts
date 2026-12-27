import { raids } from "./raids";
import type { WorkshopControl, WorkshopSection } from "./workshop";

const controls: readonly WorkshopControl[] = [
  { keys: ["WASD", "方向鍵"], action: "依鏡頭走位；按住右鍵 W／S 前後、A／D 側移；V 俯視固定北向" },
  { label: "左鍵點擊場地", action: "移動至指定位置" },
  { label: "左鍵拖曳・右鍵按住", action: "左鍵只轉鏡頭；右鍵鎖定並轉角色面向，鬆開解鎖；滾輪縮放" },
  { keys: ["V"], action: "切換第三人稱／戰術俯視" },
  { keys: ["I", "J", "K", "L"], action: "原地向北／西／南／東轉向" },
  { keys: ["Q"], action: "使用當前機制指定技能" },
  { keys: ["P", "R"], action: "暫停或繼續／重試" },
];

export const dsrTopWorkshopSections: readonly WorkshopSection[] = ["dsr", "top"].map(id => {
  const raid = raids.find(r => r.id === id);
  if (!raid) throw new Error("Workshop raid not registered: " + id);
  const dsr = id === "dsr";
  return {
    id,
    title: raid.name,
    englishTitle: raid.englishName.toUpperCase(),
    description: raid.summary,
    tools: raid.phases.filter(p => p.status === "live" && p.simulator && p.guide).map(p => ({
      id: `${id}-${p.id}-3d`,
      name: `${raid.name} ${p.code} ${p.name} 3D`,
      phase: p.code,
      strategy: dsr ? "TUUF・繁中 PF" : "莫古力",
      version: "v0.1",
      description: p.summary,
      asset: `workshop/${id}-${p.id}-3d/index.html`,
      guidePath: `/raid/${id}/${p.id}/guide`,
      guideLabel: p.guide!.title,
      controls,
      controlNote: "沿用既有 2D 規則和隨機種子，保留攻略中標示的近似。挑戰不顯示教學提示；教學可暫停、分頁解說。支援手機觸控，並不模擬完整副本傷害、輸出或治療。",
    })),
  };
});
