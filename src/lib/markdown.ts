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

export function headingAnchorBase(text: string): string {
  const cleaned = text.replace(/[*_`]/g, "").trim();
  const stage = /^階段\s*(\d+)/.exec(cleaned);
  if (stage) return `stage-${stage[1]}`;
  return slugifyHeading(cleaned) || "section";
}

export function uniqueHeadingId(base: string, seen: Map<string, number>): string {
  const count = seen.get(base) ?? 0;
  seen.set(base, count + 1);
  return count === 0 ? base : `${base}-${count + 1}`;
}

export function extractToc(markdown: string): TocItem[] {
  const items: TocItem[] = [];
  const seen = new Map<string, number>();
  for (const line of markdown.split(/\r?\n/)) {
    const match = /^(#{2,3})\s+(.+?)\s*$/.exec(line);
    if (!match) continue;
    const level = match[1].length as 2 | 3;
    const text = match[2].replace(/[*_`]/g, "").trim();
    items.push({
      id: uniqueHeadingId(headingAnchorBase(text), seen),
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
const H1_VERSION_SUFFIX = /\s*[（(](?:v\d+(?:-[A-Za-z0-9]+)?|concise)[）)]\s*$/iu;

function htmlishToMarkdown(fragment: string): string {
  return fragment
    .replace(/<strong>([\s\S]*?)<\/strong>/gi, "**$1**")
    .replace(/<p>([\s\S]*?)<\/p>/gi, "$1\n\n")
    .replace(/<\/?ul>/gi, "\n")
    .replace(/<li>([\s\S]*?)<\/li>/gi, "- $1\n")
    .replace(/<\/?div[^>]*>/gi, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function unwrapGuideHtmlBlocks(markdown: string): string {
  return markdown.replace(
    /<div\s+class="(?:phase|figgrid)"(?:\s+markdown="1")?\s*>\s*([\s\S]*?)\s*<\/div>/gi,
    (_, inner: string) => `\n\n${htmlishToMarkdown(inner)}\n\n`,
  );
}

export function stripHeadingVersionSuffix(text: string): string {
  return text.replace(H1_VERSION_SUFFIX, "").trim();
}

export function playerFacingMarkdown(markdown: string): string {
  const visible = markdown
    .split(/\r?\n/)
    .filter((line) => !INTERNAL_VERSION_LINE.test(line))
    .map((line) => {
      if (/^#\s+/.test(line)) return stripHeadingVersionSuffix(line);
      return line
        .replace(/（v\d+(?:-[A-Za-z0-9]+)?）/g, "")
        .replace(/\(v\d+(?:-[A-Za-z0-9]+)?\)/g, "")
        .replace(/\bv\d+-(?:styled|polish|audited|concise)\b/gi, "")
        .replace(/統一風格版?/g, "");
    })
    .join("\n");
  return unwrapGuideHtmlBlocks(visible);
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
