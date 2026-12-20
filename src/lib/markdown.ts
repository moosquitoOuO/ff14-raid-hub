export type TocItem = {
  id: string;
  text: string;
  level: 2 | 3;
};

export function slugifyHeading(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

export function extractToc(markdown: string): TocItem[] {
  const items: TocItem[] = [];
  const seen = new Map<string, number>();
  for (const line of markdown.split(/\r?\n/)) {
    const match = /^(#{2,3})\s+(.+?)\s*$/.exec(line);
    if (!match) continue;
    const level = match[1].length as 2 | 3;
    const text = match[2].replace(/[*_`]/g, "").trim();
    const base = slugifyHeading(text) || "section";
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    items.push({
      id: count === 0 ? base : `${base}-${count + 1}`,
      text,
      level,
    });
  }
  return items;
}

export function resolveAssetUrl(src: string | undefined, imageBase: string): string {
  if (!src) return "";
  if (/^(https?:)?\/\//.test(src) || src.startsWith("/") || src.startsWith("data:")) {
    return src;
  }
  const cleaned = src.replace(/^\.\//, "");
  return `${imageBase.replace(/\/$/, "")}/${cleaned}`;
}

const INTERNAL_VERSION_LINE = /^>\s*\*\*版本\*\*/;

export function playerFacingMarkdown(markdown: string): string {
  return markdown
    .split(/\r?\n/)
    .filter((line) => !INTERNAL_VERSION_LINE.test(line))
    .map((line) =>
      line
        .replace(/（v\d+(?:-[A-Za-z]+)?）/g, "")
        .replace(/\bv\d+-styled\b/gi, "")
        .replace(/統一風格版?/g, ""),
    )
    .join("\n");
}

export function flattenText(node: unknown): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join("");
  if (typeof node === "object" && "props" in node) {
    const props = (node as { props?: { children?: unknown } }).props;
    return flattenText(props?.children);
  }
  return "";
}
