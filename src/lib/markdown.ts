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

// Keep the original public section IDs even after TC terminology edits.
// The corrected spelling can also be supplied as a section query.
const LEGACY_GUIDE_ANCHORS: Record<string, string> = {
  "六-繁中-pf-預設-冰火二固定": "六-繁中-pf-範例-冰火二固定",
  "阿卡狄亞夜狂熱-鋼鐵-月環與重播扇形": "登天夜狂熱-鋼鐵-月環與重播扇形",
  "第二組青蛙-畫線與引導疊在一起": "第二組青蛙-划線與引導疊在一起",
  "2-兩輪水扇與第一次苦痛之手": "2-兩輪水扇與第一次痛苦之手",
  "1-場標與職能": "1-場地標點與職能",
  "雙牙暴風擊-為什麼要兩島同時引導": "雙牙暴風擊-為甚麼要兩島同時引導",
  "光牙召喚-回天動地-先讀本島-再讀隔壁": "光牙招來-回天動地-先讀本島-再讀隔壁",
  "傳送與大地槌": "傳送與爆震",
  "幻狼召喚-一-二刀的安全角-換到三-四刀的安全角": "幻狼招來-一-二刀的安全角-換到三-四刀的安全角",
  "光狼召喚-mmw": "光狼招來-mmw",
  "光狼陣與三輪乙太": "光狼陣與三輪以太",
  "大地之喚-石柱與十字光牙": "大地的呼喚-石柱與十字光牙",
  "色彩暴亂-看高舉的手": "色彩狂熱-看高舉的手",
};

export function canonicalGuideAnchor(id: string): string {
  return Object.hasOwn(LEGACY_GUIDE_ANCHORS, id) ? LEGACY_GUIDE_ANCHORS[id] : id;
}

export function headingAnchorBase(text: string): string {
  const cleaned = text.replace(/[*_`]/g, "").trim();
  const stage = /^階段\s*(\d+)/.exec(cleaned);
  if (stage) return `stage-${stage[1]}`;
  return canonicalGuideAnchor(slugifyHeading(cleaned)) || "section";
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
    const stamp = /\s*<!--guide-id: ([^>]+)-->\s*$/.exec(match[2]);
    const text = match[2].replace(/\s*<!--guide-id: [^>]+-->\s*$/, "").replace(/[*_`]/g, "").trim();
    items.push({
      id: stamp?.[1] ?? uniqueHeadingId(headingAnchorBase(text), seen),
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

const INTERNAL_VERSION_LINE = /^>\s*\*\*(?:版本|Version)\*\*/i;
const H1_VERSION_SUFFIX = /\s*[（(](?:v\d+(?:-[A-Za-z0-9]+)*|concise)[）)]\s*$/iu;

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
        .replace(/（v\d+(?:-[A-Za-z0-9]+)*）/g, "")
        .replace(/\(v\d+(?:-[A-Za-z0-9]+)*\)/g, "")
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

type MdNode = {
  type: string;
  depth?: number;
  value?: string;
  children?: MdNode[];
  data?: Record<string, unknown>;
};

const HTML_ID_FULL_RE = /^<a\s+id\s*=\s*(?:"([^"]+)"|'([^']+)')\s*(?:\/>|>\s*<\/a>)\s*$/i;
const HTML_ID_OPEN_RE = /^<a\s+id\s*=\s*(?:"([^"]+)"|'([^']+)')\s*>$/i;
const HTML_CLOSE_A_RE = /^<\/a\s*>$/i;

function htmlAnchorId(value: string): string {
  const trimmed = value.trim();
  const match = HTML_ID_FULL_RE.exec(trimmed) || HTML_ID_OPEN_RE.exec(trimmed);
  return match?.[1] || match?.[2] || "";
}

function makeGuideAnchor(id: string): MdNode {
  return {
    type: "emphasis",
    children: [],
    data: {
      hName: "span",
      hProperties: { id, className: ["guide-anchor"] },
    },
  };
}

function rewriteHtmlIdAnchors(node: MdNode): void {
  if (!node.children) return;
  const next: MdNode[] = [];
  for (let index = 0; index < node.children.length; index += 1) {
    const child = node.children[index];
    if (child.type === "html" && typeof child.value === "string") {
      // Convert only an exact, attribute-free line break into a Markdown node.
      // No raw HTML is enabled, and code spans/blocks remain literal.
      if (/^<br\s*\/?\s*>$/i.test(child.value.trim())) {
        next.push({ type: "break" });
        continue;
      }
      const id = htmlAnchorId(child.value);
      if (id) {
        next.push(makeGuideAnchor(id));
        const following = node.children[index + 1];
        if (
          HTML_ID_OPEN_RE.test(child.value.trim()) &&
          following?.type === "html" &&
          typeof following.value === "string" &&
          HTML_CLOSE_A_RE.test(following.value.trim())
        ) {
          index += 1;
        }
        continue;
      }
    }
    rewriteHtmlIdAnchors(child);
    next.push(child);
  }
  node.children = next;
}

/** Turn trusted author `<a id="fig-*"></a>` markers into real in-page jump targets. */
export function remarkHtmlIdAnchors() {
  return (tree: MdNode) => {
    rewriteHtmlIdAnchors(tree);
  };
}

function stampGuideHeadingIds(node: MdNode, ids: string[], cursor: { index: number }): void {
  if (node.type === "heading" && (node.depth === 2 || node.depth === 3)) {
    const id = ids[cursor.index];
    cursor.index += 1;
    if (id) {
      node.data = {
        ...(node.data ?? {}),
        hProperties: {
          ...((node.data?.hProperties as Record<string, unknown> | undefined) ?? {}),
          id,
        },
      };
    }
  }
  for (const child of node.children ?? []) stampGuideHeadingIds(child, ids, cursor);
}

/** Stamp TOC heading ids onto h2/h3 so React re-renders cannot drop or renumber them. */
export function remarkGuideHeadingIds(ids: string[]) {
  return () => (tree: MdNode) => {
    stampGuideHeadingIds(tree, ids, { index: 0 });
  };
}
