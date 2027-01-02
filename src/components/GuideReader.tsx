import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import type { Root, Element, RootContent, Text } from "hast";
import { Link, useLocation, useNavigate } from "react-router-dom";
import remarkCjkFriendly from "remark-cjk-friendly";
import remarkGfm from "remark-gfm";
import {
  activationLineFor,
  collectHeadingPositions,
  findScrollRoot,
  GUIDE_SCROLL_SPY_OFFSET,
  isScrolledToBottom,
  keepTocItemVisible,
  pickActiveHeadingId,
  syncGuideHeadingIds,
  type ScrollRoot,
} from "../lib/guideScrollSpy";
import {
  canonicalGuideAnchor,
  extractToc,
  flattenText,
  playerFacingMarkdown,
  remarkGuideHeadingIds,
  remarkHtmlIdAnchors,
  resolveAssetUrl,
  slugifyHeading,
  stripHeadingVersionSuffix,
} from "../lib/markdown";
import { prefersReducedMotion } from "../hooks/useMotionPreference";
import { Lightbox, type LightboxImage } from "./Lightbox";

// Table sizing depends on the actual rendered guide, not the viewport alone.
function GuideTable({ children }: { children: ReactNode }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const [overflow, setOverflow] = useState(false);

  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    const table = tableRef.current;
    if (!scroll || !table) return;
    const measure = () => setOverflow(scroll.scrollWidth > scroll.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroll);
    observer.observe(table);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="guide-table">
      {overflow && <div className="guide-table-hint">↔ 左右滑動或使用方向鍵查看更多</div>}
      <div ref={scrollRef} className="table-wrap"
        tabIndex={overflow ? 0 : undefined}
        role={overflow ? "region" : undefined}
        aria-label={overflow ? "可橫向捲動的攻略表格" : undefined}>
        <table ref={tableRef}>{children}</table>
      </div>
    </div>
  );
}

// Present an immediately following short paragraph next to its standalone
// diagram. Preserve DOM reading order, headings, text and all original assets;
// complex or multi-image blocks, tables and code remain full-width.
function pairDiagramWithProse() {
  const isElement = (node: RootContent): node is Element => node.type === "element";
  const paragraph = (node: RootContent | undefined): node is Element => !!node && isElement(node) && node.tagName === "p";
  const substantive = (node: Element) => node.children.filter(child => child.type !== "text" || child.value.trim().length > 0);
  const textLength = (node: RootContent | Element["children"][number]): number =>
    node.type === "text" ? node.value.length : node.type === "element" ? node.children.reduce((total, child) => total + textLength(child), 0) : 0;
  const hasImage = (node: Element["children"][number]): boolean =>
    node.type === "element" && (node.tagName === "img" || node.children.some(hasImage));
  return (tree: Root) => {
    const result: RootContent[] = [];
    for (let i = 0; i < tree.children.length; i++) {
      const current = tree.children[i];
      let next = i + 1;
      while (tree.children[next]?.type === "text" && !(tree.children[next] as {value: string}).value.trim()) next++;
      const prose = tree.children[next];
      if (paragraph(current) && paragraph(prose)) {
        const nodes = substantive(current);
        if (nodes.length === 1 && nodes[0].type === "element" && nodes[0].tagName === "img" &&
            !prose.children.some(hasImage) && textLength(prose) >= 12 && textLength(prose) <= 480) {
          result.push({ type: "element", tagName: "div", properties: { className: ["guide-diagram-pair"] }, children: [current, ...tree.children.slice(i + 1, next).filter((child): child is Text => child.type === "text"), prose] });
          i = next;
          continue;
        }
      }
      result.push(current);
    }
    tree.children = result;
  };
}

type GuideReaderProps = {
  markdown: string;
  imageBase: string;
  feedbackHref?: string;
  onSectionChange?: (id: string) => void;
  phaseIndex?: ReactNode;
  before?: ReactNode;
  after?: ReactNode;
};

const CALLOUT_LABELS: Record<string, string> = {
  TIP: "提示",
  NOTE: "筆記",
  WARNING: "注意",
  IMPORTANT: "重要",
  CAUTION: "小心",
};

const CALLOUT_RE = /^\s*\[!(TIP|NOTE|WARNING|IMPORTANT|CAUTION)\]\s*/i;

function readGuideSection(search: string, hash: string): string {
  const fromSearch = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search).get("section");
  if (fromSearch) return canonicalGuideAnchor(fromSearch);
  const nested = /#(?:\/[^#]*)?#([^?]+)$/.exec(hash);
  if (!nested?.[1] || nested[1].startsWith("/")) return "";
  try { return canonicalGuideAnchor(decodeURIComponent(nested[1])); } catch { return ""; }
}

function guideSectionHref(pathname: string, search: string, id: string): string {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  params.set("section", id);
  return `#${pathname}?${params.toString()}`;
}

function stripHeadingVersionSuffixFromNode(node: ReactNode): ReactNode {
  if (typeof node === "string") return stripHeadingVersionSuffix(node);
  if (Array.isArray(node)) {
    if (node.length === 0) return node;
    const last = node[node.length - 1];
    return [...node.slice(0, -1), stripHeadingVersionSuffixFromNode(last)];
  }
  return node;
}

function stripCalloutMarker(node: ReactNode, state = { stripped: false }): ReactNode {
  if (state.stripped) return node;
  if (typeof node === "string") {
    if (!CALLOUT_RE.test(node) && !/\[!(TIP|NOTE|WARNING|IMPORTANT|CAUTION)\]/i.test(node)) {
      return node;
    }
    state.stripped = true;
    return node.replace(CALLOUT_RE, "").replace(/\[!(TIP|NOTE|WARNING|IMPORTANT|CAUTION)\]\s*/i, "");
  }
  if (Array.isArray(node)) {
    return node.map((child, index) => <span key={index}>{stripCalloutMarker(child, state)}</span>);
  }
  if (isValidElement<{ children?: ReactNode }>(node) && node.props.children != null) {
    return cloneElement(node, undefined, stripCalloutMarker(node.props.children, state));
  }
  return node;
}

export function GuideReader({ markdown, imageBase, feedbackHref, onSectionChange, phaseIndex, before, after }: GuideReaderProps) {
  const visibleMarkdown = useMemo(() => playerFacingMarkdown(markdown), [markdown]);
  const toc = useMemo(() => extractToc(visibleMarkdown), [visibleMarkdown]);
  // Stable source heading IDs are metadata, never displayed as literal Markdown HTML.
  const renderedMarkdown = useMemo(() => visibleMarkdown.replace(/\s*<!--guide-id: [^>]+-->(?=\r?$)/gm, ""), [visibleMarkdown]);
  const location = useLocation();
  const [activeId, setActiveId] = useState(() => {
    const section = readGuideSection(location.search, window.location.hash);
    return toc.find((item) => item.id === section)?.id ?? toc[0]?.id ?? "";
  });
  const [tocOpen, setTocOpen] = useState(false);
  const [lightbox, setLightbox] = useState<LightboxImage | null>(null);
  const articleRef = useRef<HTMLElement>(null);
  const tocRef = useRef<HTMLElement>(null);
  const tocToggleRef = useRef<HTMLButtonElement>(null);
  const tocListRef = useRef<HTMLDivElement>(null);
  const spyLockRef = useRef(false);
  const spyUnlockTimerRef = useRef(0);
  const scrollRootRef = useRef<ScrollRoot>(window);
  const navigate = useNavigate();
  const tocIds = useMemo(() => toc.map((item) => item.id), [toc]);
  const headingIdPlugin = useMemo(() => remarkGuideHeadingIds(tocIds), [tocIds]);
  const unlockSpy = () => {
    spyLockRef.current = false;
    window.clearTimeout(spyUnlockTimerRef.current);
  };

  const lockSpyUntilScrollSettles = () => {
    spyLockRef.current = true;
    window.clearTimeout(spyUnlockTimerRef.current);
    // Keep the explicitly selected section through the programmatic scroll;
    // a later manual scroll can change it, including when the jump was clamped at the end.
    spyUnlockTimerRef.current = window.setTimeout(unlockSpy, 1800);
  };

  const syncActiveHeading = () => {
    const article = articleRef.current;
    if (!article || spyLockRef.current) return;
    const root = scrollRootRef.current;
    const heading = article.querySelector("h2, h3");
    const anchorOffset = heading ? Number.parseFloat(getComputedStyle(heading).scrollMarginTop) || 0 : 0;
    const nextId = pickActiveHeadingId(
      collectHeadingPositions(article),
      // A completed jump leaves the section below the header, at its scroll margin.
      // The activation line must include that section on both desktop and mobile.
      activationLineFor(root, Math.max(GUIDE_SCROLL_SPY_OFFSET, anchorOffset + 12)),
      isScrolledToBottom(root),
    );
    if (nextId) setActiveId((current) => (current === nextId ? current : nextId));
  };
  useLayoutEffect(() => {
    const article = articleRef.current;
    if (!article) return;
    syncGuideHeadingIds(article, tocIds);
  });

  useEffect(() => {
    const section = readGuideSection(location.search, window.location.hash);
    const recognized = tocIds.includes(section);
    setActiveId(recognized ? section : tocIds[0] ?? "");
    if (!recognized) window.scrollTo(0, 0);
  }, [visibleMarkdown]);

  useEffect(() => { onSectionChange?.(activeId); }, [activeId, onSectionChange]);

  useEffect(() => {
    if (!tocOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.key !== "Escape" ||
        !window.matchMedia("(max-width: 900px)").matches || document.querySelector("dialog.lightbox[open]")) return;
      setTocOpen(false);
      tocToggleRef.current?.focus({ preventScroll: true });
    };
    const dismissOutside = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && !tocRef.current?.contains(target) && !tocToggleRef.current?.contains(target)) {
        setTocOpen(false);
      }
    };
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", dismissOutside);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("pointerdown", dismissOutside);
    };
  }, [tocOpen]);

  useEffect(() => {
    const article = articleRef.current;
    if (!article) return;

    const root = findScrollRoot(article);
    scrollRootRef.current = root;
    let frame = 0;
    const scheduleSync = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        syncActiveHeading();
      });
    };

    const onScroll = () => {
      if (spyLockRef.current) {
        window.clearTimeout(spyUnlockTimerRef.current);
        spyUnlockTimerRef.current = window.setTimeout(unlockSpy, 140);
        return;
      }
      scheduleSync();
    };

    const onScrollKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof HTMLElement && event.target.closest("a,button,input,select,textarea,[contenteditable],dialog")) return;
      if ([" ", "PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown"].includes(event.key)) unlockSpy();
    };

    syncGuideHeadingIds(article, tocIds);
    scheduleSync();

    const scrollTarget: HTMLElement | Window = root === window ? window : root;
    scrollTarget.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", scheduleSync);
    window.addEventListener("wheel", unlockSpy, { passive: true });
    window.addEventListener("touchmove", unlockSpy, { passive: true });
    window.addEventListener("keydown", onScrollKey);

    const images = [...article.querySelectorAll("img")];
    images.forEach((image) => {
      if (!image.complete) image.addEventListener("load", scheduleSync);
      image.addEventListener("error", scheduleSync);
    });

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      scrollTarget.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", scheduleSync);
      window.removeEventListener("wheel", unlockSpy);
      window.removeEventListener("touchmove", unlockSpy);
      window.removeEventListener("keydown", onScrollKey);
      unlockSpy();
      images.forEach((image) => {
        image.removeEventListener("load", scheduleSync);
        image.removeEventListener("error", scheduleSync);
      });
    };
  }, [tocIds, visibleMarkdown]);

  useEffect(() => {
    const tocNav = tocListRef.current;
    if (!tocNav || !activeId) return;
    const activeItem = tocNav.querySelector<HTMLElement>(`[data-toc-id="${CSS.escape(activeId)}"]`);
    if (activeItem) keepTocItemVisible(tocNav, activeItem);
  }, [activeId, tocOpen]);

  const renderHeading = (level: 1 | 2 | 3, children: ReactNode, id?: string) => {
    const visibleChildren = level === 1 ? stripHeadingVersionSuffixFromNode(children) : children;
    const text = flattenText(visibleChildren);
    const Tag = `h${level}` as const;
    const headingId = level === 1 ? slugifyHeading(text) : id;
    return <Tag id={headingId}>{visibleChildren}</Tag>;
  };

  const jumpTo = (id: string, updateUrl = true) => {
    const article = articleRef.current;
    if (article) syncGuideHeadingIds(article, tocIds);
    const target = document.getElementById(id);
    lockSpyUntilScrollSettles();
    if (target && updateUrl) {
      window.requestAnimationFrame(() => {
        const heading = articleRef.current?.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
        if (!heading) return;
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      });
    }
    const motion = updateUrl && !prefersReducedMotion();
    target?.scrollIntoView({ behavior: motion ? "smooth" : "auto", block: "start" });
    setActiveId(id);
    setTocOpen(false);
    if (updateUrl && id) {
      const params = new URLSearchParams(location.search);
      params.set("section", id);
      navigate({ pathname: location.pathname, search: `?${params.toString()}` }, { replace: true });
    }
  };

  useEffect(() => {
    const section = readGuideSection(location.search, window.location.hash);
    if (!tocIds.includes(section)) return;
    let tries = 0;
    let frame = 0;
    const tick = () => {
      if (document.getElementById(section) || tries > 30) {
        jumpTo(section, false);
        return;
      }
      tries += 1;
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [location.pathname, location.search, visibleMarkdown]);

  const markdownComponents = useMemo<Components>(() => ({
    h1: ({ children }) => renderHeading(1, children),
    h2: ({ id, children }) => renderHeading(2, children, typeof id === "string" ? id : undefined),
    h3: ({ id, children }) => renderHeading(3, children, typeof id === "string" ? id : undefined),
    p: ({ node, children }) => node?.children.some((child) => child.type === "element" && child.tagName === "img")
      ? <div>{children}</div> : <p>{children}</p>,
    table: ({ children }) => <GuideTable>{children}</GuideTable>,
    a: ({ href, children }) => {
      if (href?.startsWith("#")) {
        const id = decodeURIComponent(href.slice(1));
        return (
          <a
            href={guideSectionHref(location.pathname, location.search, id)}
            onClick={(event) => {
              event.preventDefault();
              jumpTo(id);
            }}
          >
            {children}
          </a>
        );
      }
      return <a href={href}>{children}</a>;
    },
    img: ({ src, alt }) => {
      const resolved = resolveAssetUrl(typeof src === "string" ? src : "", imageBase);
      const caption = alt || "站位圖";
      return (
        <figure className="diagram-figure">
          <button type="button" className="diagram-open" aria-label={`放大：${caption}`}
            onClick={() => setLightbox({ src: resolved, alt: caption })}>
            <img src={resolved} alt={caption} loading="eager" />
          </button>
          <figcaption>{caption}</figcaption>
        </figure>
      );
    },
    blockquote: ({ children }) => {
      const text = flattenText(children).trim();
      const match = CALLOUT_RE.exec(text);
      if (!match) return <blockquote>{children}</blockquote>;
      const kind = match[1].toUpperCase();
      return (
        <aside className={`callout callout-${kind.toLowerCase()}`}>
          <span className="callout-label">{CALLOUT_LABELS[kind] ?? kind}</span>
          <div>{Children.map(children, (child) => stripCalloutMarker(child))}</div>
        </aside>
      );
    },
  }), [imageBase, location.pathname, location.search]);

  return (
    <div className="guide-layout">
      {(toc.length > 0 || phaseIndex) && (
        <button ref={tocToggleRef} type="button" className="ghost-btn toc-toggle"
          aria-controls="guide-toc" aria-expanded={tocOpen} onClick={() => setTocOpen((open) => !open)}>
          {tocOpen ? "收合目錄" : "目錄"}
        </button>
      )}
      <nav ref={tocRef} id="guide-toc" className={`toc${tocOpen ? " open" : ""}`} aria-label="目錄導覽">
        {phaseIndex && <div className="guide-phase-index">{phaseIndex}</div>}
        <div className="toc-heading">
          <h2>目錄導覽</h2>
          {feedbackHref && <Link className="toc-feedback" to={feedbackHref}>回報這節</Link>}
        </div>
        <div className="toc-list" ref={tocListRef}>
        {toc.map((item) => (
          <a
            key={item.id}
            data-toc-id={item.id}
            href={guideSectionHref(location.pathname, location.search, item.id)}
            className={`level-${item.level}${activeId === item.id ? " active" : ""}`}
            aria-current={activeId === item.id ? "location" : undefined}
            onClick={(event) => {
              event.preventDefault();
              jumpTo(item.id);
            }}
          >
            {item.text}
          </a>
        ))}
        </div>
      </nav>
      <div className="guide-main">
      {before}
      <article className="guide-body" ref={articleRef}>
        <ReactMarkdown
          rehypePlugins={[pairDiagramWithProse]}
          remarkPlugins={[remarkGfm, remarkCjkFriendly, remarkHtmlIdAnchors, headingIdPlugin]}
          components={markdownComponents}
        >
          {renderedMarkdown}
        </ReactMarkdown>
      </article>
      {after}
      </div>
      <Lightbox image={lightbox} onClose={() => setLightbox(null)} />
    </div>
  );
}
