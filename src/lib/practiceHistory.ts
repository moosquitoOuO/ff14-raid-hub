const storageKey = "ff14-raid-portal-last-practice-v2";
const allowedRoute = /^(?:\/raid\/[a-z0-9-]+\/[a-z0-9-]+\/sim|\/workshop\/[a-z0-9-]+-3d)$/i;

export type PracticeConfig = { role?: string; roleLabel?: string; mode?: string; modeLabel?: string };
export type RecentPractice = PracticeConfig & { path: string; title: string; at: number };

export function readRecentPractice(): RecentPractice | null {
  try {
    const value = JSON.parse(window.localStorage.getItem(storageKey) ?? "null") as RecentPractice | null;
    if (value && typeof value.path === "string" && allowedRoute.test(value.path) && typeof value.title === "string" && Number.isFinite(value.at)) return value;
  } catch { /* ignore unavailable or invalid local data */ }
  return null;
}
export function storeRecentPractice(path: string, title: string, settings: PracticeConfig) {
  if (!allowedRoute.test(path)) return;
  try {
    const value: RecentPractice = { path, title, at: Date.now(), ...settings };
    window.localStorage.setItem(storageKey, JSON.stringify(value));
  } catch { /* ignore unavailable local storage */ }
}

export function resumeHref(recent: RecentPractice) {
  return recent.path + "?resume=1";
}
