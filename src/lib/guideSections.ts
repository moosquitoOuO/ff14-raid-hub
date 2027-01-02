import { extractToc, playerFacingMarkdown, type TocItem } from "./markdown";

export type GuideSection = TocItem & { content: string };

/** The same heading IDs as the guide reader, including stamped English anchors. */
export function guideSections(markdown: string): GuideSection[] {
  const visible = playerFacingMarkdown(markdown);
  const toc = extractToc(visible);
  const lines = visible.split(/\r?\n/);
  const positions = lines.flatMap((line, i) => /^(#{2,3})\s+(.+?)\s*$/.test(line) ? [i] : []);
  return toc.map((section, i) => ({ ...section, content: lines.slice(positions[i] + 1, positions[i + 1] ?? lines.length).join("\n") }));
}
export const roles = ["MT", "ST", "H1", "H2", "D1", "D2", "D3", "D4"] as const;
export type GuideRole = typeof roles[number] | "H3";
// New Minto H3 composition has three healers and three DPS, not a D4 alias.
export const rolesForGuide=(key:string):readonly GuideRole[]=>key.startsWith("ucob/") ? ["MT","ST","H1","H2","H3","D1","D2","D3"] : roles;

// Exact role tokens and broad, explicitly labelled role groups only; do not
// infer duties from arena geometry or assign generic instructions to a role.
export function roleMatches(text: string, role: GuideRole) {
  if (new RegExp(`(?:^|[^A-Za-z0-9])${role}(?:$|[^A-Za-z0-9])`, "i").test(text)) return true;
  if (/^[MH]|^ST$/.test(role) && /\bTH\b|坦補|坦[／/]補|tank[s]?\s*[+/&]\s*healer[s]?/i.test(text)) return true;
  if (role === "MT" || role === "ST") return /坦克|兩坦|全坦|雙坦|\btanks?\b/i.test(text);
  if (role.startsWith("H")) return /補師|兩補|雙補|治療職|\bhealers?\b/i.test(text);
  return /\bDPS\b|輸出職/i.test(text);
}
