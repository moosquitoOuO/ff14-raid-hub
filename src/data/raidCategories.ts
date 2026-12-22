export const raidCategories = [
  { id: "ultimate", name: "絕本" },
  { id: "savage", name: "零式" },
] as const;

export type RaidCategory = typeof raidCategories[number]["id"];
