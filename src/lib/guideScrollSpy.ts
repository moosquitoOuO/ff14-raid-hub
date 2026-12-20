export const GUIDE_SCROLL_SPY_OFFSET = 120;

export type ScrollRoot = HTMLElement | Window;

export type HeadingPosition = {
  id: string;
  top: number;
};

export function findScrollRoot(start: HTMLElement | null): ScrollRoot {
  let node: HTMLElement | null = start;
  while (node && node !== document.body && node !== document.documentElement) {
    const overflowY = window.getComputedStyle(node).overflowY;
    const canScroll =
      (overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") &&
      node.scrollHeight - node.clientHeight > 1;
    if (canScroll) return node;
    node = node.parentElement;
  }
  return window;
}

export function readScrollMetrics(root: ScrollRoot): {
  scrollTop: number;
  clientHeight: number;
  scrollHeight: number;
  viewportTop: number;
} {
  if (root === window) {
    const doc = document.documentElement;
    return {
      scrollTop: window.scrollY,
      clientHeight: window.innerHeight,
      scrollHeight: Math.max(doc.scrollHeight, document.body.scrollHeight),
      viewportTop: 0,
    };
  }

  const element = root as HTMLElement;
  return {
    scrollTop: element.scrollTop,
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    viewportTop: element.getBoundingClientRect().top,
  };
}

export function isScrolledToBottom(root: ScrollRoot, slack = 4): boolean {
  const metrics = readScrollMetrics(root);
  return metrics.scrollTop + metrics.clientHeight >= metrics.scrollHeight - slack;
}

export function pickActiveHeadingId(
  headings: HeadingPosition[],
  activationLine: number,
  atBottom: boolean,
): string {
  if (headings.length === 0) return "";
  if (atBottom) return headings[headings.length - 1]?.id ?? "";

  let current = headings[0]?.id ?? "";
  for (const heading of headings) {
    if (!heading.id) continue;
    if (heading.top <= activationLine) current = heading.id;
    else break;
  }
  return current;
}

export function collectHeadingPositions(article: HTMLElement): HeadingPosition[] {
  return [...article.querySelectorAll<HTMLElement>("h2[id], h3[id]")].map((heading) => ({
    id: heading.id,
    top: heading.getBoundingClientRect().top,
  }));
}

export function syncGuideHeadingIds(article: HTMLElement, ids: string[]): void {
  const headings = article.querySelectorAll<HTMLElement>("h2, h3");
  headings.forEach((heading, index) => {
    const id = ids[index];
    if (id) heading.id = id;
  });
}

export function keepTocItemVisible(toc: HTMLElement, item: HTMLElement, padding = 10): void {
  const tocRect = toc.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  if (itemRect.top < tocRect.top + padding) {
    toc.scrollTop -= tocRect.top + padding - itemRect.top;
  } else if (itemRect.bottom > tocRect.bottom - padding) {
    toc.scrollTop += itemRect.bottom - (tocRect.bottom - padding);
  }
}

export function activationLineFor(root: ScrollRoot, offset = GUIDE_SCROLL_SPY_OFFSET): number {
  return readScrollMetrics(root).viewportTop + offset;
}
