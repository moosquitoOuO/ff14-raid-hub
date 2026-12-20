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
import ReactMarkdown from "react-markdown";
import { useLocation, useNavigate } from "react-router-dom";
import remarkCjkFriendly from "remark-cjk-friendly";
import remarkGfm from "remark-gfm";
import {
  activationLineFor,
  collectHeadingPositions,
  findScrollRoot,
  isScrolledToBottom,
  keepTocItemVisible,
  pickActiveHeadingId,
  syncGuideHeadingIds,
  type ScrollRoot,
} from "../lib/guideScrollSpy";
import {
  extractToc,
  flattenText,
  playerFacingMarkdown,
  remarkGuideHeadingIds,
  remarkHtmlIdAnchors,
  resolveAssetUrl,
  slugifyHeading,
  stripHeadingVersionSuffix,
} from "../lib/markdown";
import { Lightbox, type LightboxImage } from "./Lightbox";

type GuideReaderProps = {
  markdown: string;
  imageBase: string;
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
  if (fromSearch) return decodeURIComponent(fromSearch);
  const nested = /#(?:\/[^#]*)?#([^?]+)$/.exec(hash);
  if (nested?.[1] && !nested[1].startsWith("/")) return decodeURIComponent(nested[1]);
  return "";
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

export function GuideReader({ markdown, imageBase }: GuideReaderProps) {
  const visibleMarkdown = useMemo(() => playerFacingMarkdown(markdown), [markdown]);
  const toc = useMemo(() => extractToc(visibleMarkdown), [visibleMarkdown]);
  const [activeId, setActiveId] = useState(toc[0]?.id ?? "");
  const [tocOpen, setTocOpen] = useState(false);
  const [lightbox, setLightbox] = useState<LightboxImage | null>(null);
  const articleRef = useRef<HTMLElement>(null);
  const tocRef = useRef<HTMLElement>(null);
  const spyLockRef = useRef(false);
  const spyUnlockTimerRef = useRef(0);
  const scrollRootRef = useRef<ScrollRoot>(window);
  const location = useLocation();
  const navigate = useNavigate();
  const tocIds = useMemo(() => toc.map((item) => item.id), [toc]);
  const headingIdPlugin = useMemo(() => remarkGuideHeadingIds(tocIds), [tocIds]);
  const syncActiveHeadingRef = useRef<() => void>(() => {});

  const unlockSpy = () => {
    spyLockRef.current = false;
    window.clearTimeout(spyUnlockTimerRef.current);
  };

  const lockSpyUntilScrollSettles = () => {
    spyLockRef.current = true;
    window.clearTimeout(spyUnlockTimerRef.current);
    spyUnlockTimerRef.current = window.setTimeout(() => {
      spyLockRef.current = false;
      syncActiveHeadingRef.current();
    }, 1800);
  };

  const syncActiveHeading = () => {
    const article = articleRef.current;
    if (!article || spyLockRef.current) return;
    const root = scrollRootRef.current;
    const nextId = pickActiveHeadingId(
      collectHeadingPositions(article),
      activationLineFor(root),
      isScrolledToBottom(root),
    );
    if (nextId) setActiveId((current) => (current === nextId ? current : nextId));
  };
  syncActiveHeadingRef.current = syncActiveHeading;

  useLayoutEffect(() => {
    const article = articleRef.current;
    if (!article) return;
    syncGuideHeadingIds(article, tocIds);
  });

  useEffect(() => {
    setActiveId(tocIds[0] ?? "");
    const section = readGuideSection(location.search, window.location.hash);
    if (!section) window.scrollTo(0, 0);
  }, [visibleMarkdown]);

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
        spyUnlockTimerRef.current = window.setTimeout(() => {
          spyLockRef.current = false;
          syncActiveHeadingRef.current();
        }, 140);
        return;
      }
      scheduleSync();
    };

    const unlockAndSync = () => {
      unlockSpy();
      scheduleSync();
    };

    syncGuideHeadingIds(article, tocIds);
    scheduleSync();

    const scrollTarget: HTMLElement | Window = root === window ? window : root;
    scrollTarget.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", scheduleSync);
    window.addEventListener("wheel", unlockAndSync, { passive: true });
    window.addEventListener("touchmove", unlockAndSync, { passive: true });
    window.addEventListener("keydown", unlockAndSync);

    const images = [...article.querySelectorAll("img")];
    images.forEach((image) => {
      if (!image.complete) image.addEventListener("load", scheduleSync);
      image.addEventListener("error", scheduleSync);
    });

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      scrollTarget.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", scheduleSync);
      window.removeEventListener("wheel", unlockAndSync);
      window.removeEventListener("touchmove", unlockAndSync);
      window.removeEventListener("keydown", unlockAndSync);
      images.forEach((image) => {
        image.removeEventListener("load", scheduleSync);
        image.removeEventListener("error", scheduleSync);
      });
    };
  }, [tocIds, visibleMarkdown]);

  useEffect(() => {
    const tocNav = tocRef.current;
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
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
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
    if (!section) return;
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

  return (
    <div className="guide-layout">
      <button type="button" className="ghost-btn toc-toggle" onClick={() => setTocOpen((open) => !open)}>
        {tocOpen ? "收合目錄導覽" : "展開目錄導覽"}
      </button>
      <nav ref={tocRef} className={`toc${tocOpen ? " open" : ""}`} aria-label="目錄導覽">
        <h2>目錄導覽</h2>
        {toc.map((item) => (
          <a
            key={item.id}
            data-toc-id={item.id}
            href={guideSectionHref(location.pathname, location.search, item.id)}
            className={`level-${item.level}${activeId === item.id ? " active" : ""}`}
            onClick={(event) => {
              event.preventDefault();
              jumpTo(item.id);
            }}
          >
            {item.text}
          </a>
        ))}
      </nav>
      <article className="guide-body" ref={articleRef}>
        <ReactMarkdown
          remarkPlugins={[remarkGfm, remarkCjkFriendly, remarkHtmlIdAnchors, headingIdPlugin]}
          components={{
            h1: ({ children }) => renderHeading(1, children),
            h2: ({ id, children }) => renderHeading(2, children, typeof id === "string" ? id : undefined),
            h3: ({ id, children }) => renderHeading(3, children, typeof id === "string" ? id : undefined),
            table: ({ children }) => (
              <div className="table-wrap">
                <table>{children}</table>
              </div>
            ),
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
                  <img
                    src={resolved}
                    alt={caption}
                    loading="eager"
                    onClick={() => setLightbox({ src: resolved, alt: caption })}
                  />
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
          }}
        >
          {visibleMarkdown}
        </ReactMarkdown>
      </article>
      <Lightbox image={lightbox} onClose={() => setLightbox(null)} />
    </div>
  );
}
