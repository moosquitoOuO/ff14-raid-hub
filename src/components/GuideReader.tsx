import { Children, cloneElement, isValidElement, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkCjkFriendly from "remark-cjk-friendly";
import remarkGfm from "remark-gfm";
import {
  extractToc,
  flattenText,
  headingAnchorBase,
  playerFacingMarkdown,
  resolveAssetUrl,
  slugifyHeading,
  stripHeadingVersionSuffix,
  uniqueHeadingId,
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

function headingIdFactory() {
  const seen = new Map<string, number>();
  return (text: string) => uniqueHeadingId(headingAnchorBase(text), seen);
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

  useEffect(() => {
    const headings = articleRef.current?.querySelectorAll("h2[id], h3[id]");
    if (!headings || headings.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-20% 0px -70% 0px", threshold: [0, 1] },
    );
    headings.forEach((heading) => observer.observe(heading));
    return () => observer.disconnect();
  }, [visibleMarkdown]);

  const nextHeadingId = headingIdFactory();

  const renderHeading = (level: 1 | 2 | 3, children: ReactNode) => {
    const visibleChildren = level === 1 ? stripHeadingVersionSuffixFromNode(children) : children;
    const text = flattenText(visibleChildren);
    const id = level === 1 ? slugifyHeading(text) : nextHeadingId(text);
    const Tag = `h${level}` as const;
    return <Tag id={id}>{visibleChildren}</Tag>;
  };

  const jumpTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    setActiveId(id);
    setTocOpen(false);
  };

  return (
    <div className="guide-layout">
      <button type="button" className="ghost-btn toc-toggle" onClick={() => setTocOpen((open) => !open)}>
        {tocOpen ? "收合目錄導覽" : "展開目錄導覽"}
      </button>
      <nav className={`toc${tocOpen ? " open" : ""}`} aria-label="目錄導覽">
        <h2>目錄導覽</h2>
        {toc.map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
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
          remarkPlugins={[remarkGfm, remarkCjkFriendly]}
          components={{
            h1: ({ children }) => renderHeading(1, children),
            h2: ({ children }) => renderHeading(2, children),
            h3: ({ children }) => renderHeading(3, children),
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
                    href={href}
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
