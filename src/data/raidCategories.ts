export const raidCategories = [
  { id: "ultimate", name: "絕本" },
  { id: "savage", name: "零式" },
] as const;

export type RaidCategory = typeof raidCategories[number]["id"];

// Series and tiers are separate metadata: future series appear automatically
// when their first live fight is registered.
export const savageSeries = [
  { id: "arcadion", name: "阿卡狄亞零式登天鬥技場", englishName: "The Arcadion (Savage)", code: "AAC", summary: "各重量級的零式副本與分階段練習，依層數整理。", crest: "arcadion" },
] as const;
export type SavageSeriesId = typeof savageSeries[number]["id"];

export const savageTiers = [
  { id: "light-heavyweight", name: "輕量級" },
  { id: "cruiserweight", name: "次重量級" },
  { id: "heavyweight", name: "重量級" },
] as const;
export type SavageTier = typeof savageTiers[number]["id"];
