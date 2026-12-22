#!/usr/bin/env node
/**
 * Pre-sync / pre-deploy portal validation.
 *
 *   npm run check
 *
 * Does not modify author guide or simulator sources. Uses the portal's own
 * markdown helpers from src/lib/markdown.ts.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE_BASES = ["/ff14-raid-hub"];
const IMAGE_EXT = /\.(?:png|jpe?g|gif|webp|svg|avif)$/i;

const results = [];

function record(name, ok, details = []) {
  results.push({ name, ok, details });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  for (const detail of details) console.log(`      ${detail}`);
}

function read(relPath) {
  return readFileSync(join(root, relPath), "utf8");
}

async function importMarkdownHelpers() {
  const absPath = join(root, "src/lib/markdown.ts");
  try {
    return await import(pathToFileURL(absPath).href);
  } catch {
    // Node 20 cannot import TypeScript directly.
  }

  const dir = mkdtempSync(join(tmpdir(), "ff14-check-"));
  const tsc = spawnSync(
    "npx",
    [
      "tsc",
      "--ignoreConfig",
      absPath,
      "--outDir",
      dir,
      "--module",
      "nodenext",
      "--target",
      "es2022",
      "--skipLibCheck",
      "--verbatimModuleSyntax",
      "false",
      "--moduleResolution",
      "nodenext",
    ],
    { cwd: root, encoding: "utf8" },
  );
  if (tsc.status !== 0) {
    rmSync(dir, { recursive: true, force: true });
    throw new Error(`Unable to load src/lib/markdown.ts\n${tsc.stdout || ""}${tsc.stderr || ""}`);
  }
  try {
    return await import(`${pathToFileURL(join(dir, "markdown.js")).href}?t=${Date.now()}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function parsePortalRegistry(source) {
  const importMap = new Map();
  for (const match of source.matchAll(/import\s+(\w+)\s+from\s+"([^"]+\.md)\?raw";/g)) {
    importMap.set(match[1], resolve(join(root, "src/data"), match[2]));
  }

  const raids = [];
  let raid = null;
  let phase = null;

  for (const line of source.split(/\n/)) {
    const raidId = /^    id: "([^"]+)",\s*$/.exec(line);
    if (raidId) {
      raid = { id: raidId[1], status: "coming-soon", phases: [] };
      raids.push(raid);
      phase = null;
      continue;
    }

    const phaseId = /^        id: "([^"]+)",\s*$/.exec(line);
    if (phaseId && raid) {
      phase = { id: phaseId[1], status: "coming-soon" };
      raid.phases.push(phase);
      continue;
    }

    const status = /^( +)status: "([^"]+)",\s*$/.exec(line);
    if (status) {
      if (status[1].length === 8 && phase) phase.status = status[2];
      else if (status[1].length === 4 && raid) raid.status = status[2];
      continue;
    }

    if (/^\s+guide:\s*\{/.test(line) && phase) {
      phase.guide = {};
      continue;
    }
    if (/^\s+simulator:\s*\{/.test(line) && phase) {
      phase.simulator = {};
      continue;
    }

    const markdown = /^\s+markdown:\s+(\w+),/.exec(line);
    if (markdown && phase?.guide) {
      phase.guide.markdownPath = importMap.get(markdown[1]);
    }
    const imageBase = /^\s+imageBase:\s+assetUrl\("([^"]+)"\),/.exec(line);
    if (imageBase && phase?.guide) {
      phase.guide.imageBase = imageBase[1];
    }
  }

  return raids;
}

function stripCodeFences(markdown) {
  return markdown.replace(/```[\s\S]*?```/g, (block) => block.replace(/[^\n]/g, " "));
}

function parseMarkdownRefs(markdown) {
  const text = stripCodeFences(markdown);
  const images = [];
  const links = [];

  const mdRef = /(!)?\[([^\]]*)]\(\s*(<[^>]+>|[^)\s]+)(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g;
  for (const match of text.matchAll(mdRef)) {
    const raw = match[3].startsWith("<") ? match[3].slice(1, -1) : match[3];
    const item = { raw, alt: match[2], index: match.index ?? 0 };
    if (match[1]) images.push(item);
    else links.push(item);
  }

  const defs = new Map();
  for (const match of text.matchAll(/^\[([^\]]+)]:\s*(\S+)/gm)) {
    defs.set(match[1].toLowerCase(), match[2].replace(/^<|>$/g, ""));
  }
  for (const match of text.matchAll(/(!)?\[([^\]]*)]\[([^\]]*)]/g)) {
    const raw = defs.get((match[3] || match[2]).toLowerCase());
    if (!raw) continue;
    const item = { raw, alt: match[2], index: match.index ?? 0 };
    if (match[1]) images.push(item);
    else links.push(item);
  }

  for (const match of text.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)) {
    images.push({ raw: match[1], alt: "", index: match.index ?? 0 });
  }
  for (const match of text.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi)) {
    links.push({ raw: match[1], alt: "", index: match.index ?? 0 });
  }

  return { images, links };
}

function lineNumber(markdown, index) {
  return markdown.slice(0, index).split(/\r?\n/).length;
}

function stripQueryHash(value) {
  return value.split("#")[0].split("?")[0];
}

function decodePath(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function stripSiteBase(pathname) {
  let path = pathname.replace(/\\/g, "/");
  if (path.startsWith("./")) path = path.slice(1);
  for (const base of SITE_BASES) {
    if (path === base) return "/";
    if (path.startsWith(`${base}/`)) return path.slice(base.length);
  }
  return path;
}

function isExternal(href) {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href);
}

function collectGuideAnchors(markdown, helpers) {
  const visible = helpers.playerFacingMarkdown(markdown);
  const ids = new Set();
  const seen = new Map();
  for (const line of visible.split(/\r?\n/)) {
    const match = /^(#{1,3})\s+(.+?)\s*$/.exec(line);
    if (!match) continue;
    const level = match[1].length;
    let text = match[2].replace(/[*_`]/g, "").trim();
    if (level === 1) {
      text = helpers.stripHeadingVersionSuffix(text);
      ids.add(helpers.slugifyHeading(text) || "section");
      continue;
    }
    ids.add(helpers.uniqueHeadingId(helpers.headingAnchorBase(text), seen));
  }
  for (const match of visible.matchAll(/\sid=["']([^"']+)["']/gi)) {
    ids.add(match[1]);
  }
  return ids;
}

function collectPortalRoutes(raids) {
  const routes = new Set(["/", "/category/ultimate", "/category/savage"]);
  for (const raid of raids) {
    if (raid.status !== "live") continue;
    routes.add(`/raid/${raid.id}`);
    for (const phase of raid.phases ?? []) {
      if (phase.status !== "live") continue;
      routes.add(`/raid/${raid.id}/${phase.id}`);
      if (phase.guide) routes.add(`/raid/${raid.id}/${phase.id}/guide`);
      if (phase.simulator) routes.add(`/raid/${raid.id}/${phase.id}/sim`);
    }
  }
  return routes;
}

function resolveGuideFile(guide, hrefPath) {
  const cleaned = decodePath(stripQueryHash(hrefPath)).replace(/^\.\//, "");
  if (!cleaned) return guide.markdownPath;
  if (cleaned.startsWith("/")) {
    const stripped = stripSiteBase(cleaned).replace(/^\//, "");
    const candidates = [join(root, stripped), join(root, "public", stripped), join(root, "src", stripped)];
    return candidates.find((candidate) => existsSync(candidate)) ?? join(root, stripped);
  }
  return resolve(dirname(guide.markdownPath), cleaned);
}

function resolveImageCandidates(guide, src) {
  const cleaned = decodePath(stripQueryHash(src)).replace(/^\.\//, "");
  const candidates = [];

  if (cleaned.startsWith("/")) {
    const stripped = stripSiteBase(cleaned).replace(/^\//, "");
    candidates.push(join(root, "public", stripped));
    candidates.push(join(root, "dist", stripped));
    candidates.push(join(root, stripped));
    return candidates;
  }

  candidates.push(resolve(dirname(guide.markdownPath), cleaned));
  if (guide.imageBase) {
    candidates.push(join(root, "public", guide.imageBase, cleaned));
    candidates.push(join(root, "dist", guide.imageBase, cleaned));
  }
  return candidates;
}

function sourceImagePath(guide, src) {
  const cleaned = decodePath(stripQueryHash(src)).replace(/^\.\//, "");
  if (!cleaned.startsWith("/")) {
    return resolve(dirname(guide.markdownPath), cleaned);
  }

  const stripped = stripSiteBase(cleaned).replace(/^\//, "");
  if (guide.imageBase && stripped.startsWith(`${guide.imageBase}/`)) {
    return resolve(dirname(guide.markdownPath), stripped.slice(guide.imageBase.length + 1));
  }
  return null;
}

function publicImagePath(guide, src) {
  const cleaned = decodePath(stripQueryHash(src)).replace(/^\.\//, "");
  if (!cleaned.startsWith("/")) {
    return guide.imageBase ? join(root, "public", guide.imageBase, cleaned) : null;
  }
  const stripped = stripSiteBase(cleaned).replace(/^\//, "");
  return join(root, "public", stripped);
}

function imageResolves(guide, src) {
  if (!src || src.startsWith("data:")) return { ok: true, skipped: true };
  if (isExternal(src)) return { ok: true, skipped: true };

  const sourcePath = sourceImagePath(guide, src);
  const publicPath = publicImagePath(guide, src);
  const sourceOk = !sourcePath || existsSync(sourcePath);
  const publicOk = !publicPath || existsSync(publicPath);
  const fallbackOk = resolveImageCandidates(guide, src).some((candidate) => existsSync(candidate));

  return {
    ok: sourceOk && publicOk && fallbackOk,
    sourcePath,
    publicPath,
  };
}

function parseInternalTarget(href) {
  const trimmed = href.trim();
  if (!trimmed || trimmed.startsWith("mailto:") || trimmed.startsWith("tel:")) {
    return { kind: "skip" };
  }
  if (isExternal(trimmed) && !/github\.io\/ff14-raid-hub/i.test(trimmed)) {
    return { kind: "external" };
  }

  let value = trimmed;
  try {
    if (/^https?:/i.test(value)) {
      const url = new URL(value);
      value = `${url.pathname}${url.search}${url.hash}`;
    }
  } catch {
    return { kind: "invalid" };
  }

  value = stripSiteBase(value);

  if (value.startsWith("#/")) {
    const withoutHash = value.slice(1);
    const [pathAndQuery, nested] = withoutHash.split("#");
    const [pathname, query = ""] = pathAndQuery.split("?");
    const params = new URLSearchParams(query);
    return {
      kind: "route",
      pathname: pathname || "/",
      section: params.get("section") || (nested && !nested.startsWith("/") ? nested : ""),
    };
  }

  if (value.startsWith("#")) {
    return { kind: "section", section: decodePath(value.slice(1)) };
  }

  if (value.startsWith("?")) {
    const params = new URLSearchParams(value.slice(1));
    return { kind: "section", section: params.get("section") || "" };
  }

  const [pathAndQuery, hash = ""] = value.split("#");
  const [pathname, query = ""] = pathAndQuery.split("?");
  const params = new URLSearchParams(query);

  if (pathname.startsWith("/raid") || pathname === "/" || pathname === "") {
    return {
      kind: "route",
      pathname: pathname || "/",
      section: params.get("section") || hash,
    };
  }

  if (IMAGE_EXT.test(stripQueryHash(pathname))) {
    return { kind: "image", src: pathname };
  }

  return {
    kind: "file",
    path: pathname,
    section: params.get("section") || hash,
  };
}

const LEAK_RULES = [
  {
    test: (text) => /^>\s*\*\*版本\*\*/m.test(text) || /^>\s*版本\s*[：:]/m.test(text),
    message: "internal version metadata line",
  },
  {
    test: (text) => /^#{1,6}\s+.*[（(](?:v\d+(?:-[A-Za-z0-9]+)*|concise)[）)]\s*$/imu.test(text),
    message: "internal version suffix in a heading",
  },
  {
    test: (text) =>
      /\bv\d+-(?:styled|polish|audited|concise)\b/i.test(text) ||
      /[（(]v\d+(?:-[A-Za-z0-9]+)*[）)]/.test(text),
    message: "internal version token",
  },
  {
    test: (text) => /統一風格/.test(text),
    message: "internal unified-style label",
  },
  {
    test: (text) => /精簡查核/.test(text),
    message: "author-internal version label",
  },
  {
    test: (text) =>
      /<!--[\s\S]*?-->/.test(text) ||
      /\b(?:TODO|FIXME|XXX|HACK)\b/.test(text) ||
      /(?:作者備註|內部備註|開發備註|DEV NOTE|AUTHOR NOTE)/i.test(text),
    message: "author-internal dev note",
  },
];

export function findPublicLeaks(renderedMarkdown) {
  return LEAK_RULES.filter((rule) => rule.test(renderedMarkdown)).map((rule) => rule.message);
}

function checkLinksAndImages(guides, routes, helpers) {
  const details = [];
  const anchorsByGuide = new Map(
    guides.map((guide) => [guide.markdownPath, collectGuideAnchors(guide.markdown, helpers)]),
  );

  for (const guide of guides) {
    const rel = relative(root, guide.markdownPath);
    const { images, links } = parseMarkdownRefs(guide.markdown);

    for (const image of images) {
      if (!imageResolves(guide, image.raw).ok) {
        details.push(`${rel}:${lineNumber(guide.markdown, image.index)} missing image ${image.raw}`);
      }
    }

    for (const link of links) {
      const target = parseInternalTarget(link.raw);
      const loc = `${rel}:${lineNumber(guide.markdown, link.index)}`;

      if (target.kind === "skip" || target.kind === "external") continue;
      if (target.kind === "invalid") {
        details.push(`${loc} invalid link ${link.raw}`);
        continue;
      }
      if (target.kind === "image") {
        if (!imageResolves(guide, target.src).ok) details.push(`${loc} missing image link ${link.raw}`);
        continue;
      }
      if (target.kind === "section") {
        if (!target.section) {
          details.push(`${loc} empty section link ${link.raw}`);
          continue;
        }
        if (!anchorsByGuide.get(guide.markdownPath)?.has(target.section)) {
          details.push(`${loc} unknown section #${target.section}`);
        }
        continue;
      }
      if (target.kind === "route") {
        const pathname = target.pathname.replace(/\/$/, "") || "/";
        if (!routes.has(pathname)) {
          details.push(`${loc} unknown route ${link.raw}`);
          continue;
        }
        if (target.section) {
          const routeGuide = guides.find((item) => pathname === item.route);
          if (!routeGuide) {
            details.push(`${loc} section ${target.section} on non-guide route ${pathname}`);
          } else if (!anchorsByGuide.get(routeGuide.markdownPath)?.has(target.section)) {
            details.push(`${loc} unknown section ${target.section} on ${pathname}`);
          }
        }
        continue;
      }
      if (target.kind === "file") {
        const abs = resolveGuideFile(guide, target.path);
        if (!existsSync(abs)) {
          details.push(`${loc} missing file ${link.raw}`);
          continue;
        }
        if (target.section && extname(abs) === ".md") {
          const other = guides.find((item) => item.markdownPath === abs);
          const anchors = other
            ? anchorsByGuide.get(other.markdownPath)
            : collectGuideAnchors(readFileSync(abs, "utf8"), helpers);
          if (!anchors?.has(target.section)) {
            details.push(`${loc} unknown section #${target.section} in ${target.path}`);
          }
        }
      }
    }
  }

  return details;
}

function checkPublicLeaks(guides, helpers) {
  const details = [];
  if (!read("src/components/GuideReader.tsx").includes("playerFacingMarkdown")) {
    details.push("GuideReader.tsx no longer uses playerFacingMarkdown()");
  }
  if (!read("src/components/GuideReader.tsx").includes("remarkHtmlIdAnchors")) {
    details.push("GuideReader.tsx no longer uses remarkHtmlIdAnchors()");
  }

  for (const guide of guides) {
    const rendered = helpers.playerFacingMarkdown(guide.markdown);
    for (const leak of findPublicLeaks(rendered)) {
      details.push(`${relative(root, guide.markdownPath)} leaks ${leak}`);
    }
    if (guide.markdown.includes("當前版本") && !rendered.includes("當前版本")) {
      details.push(`${relative(root, guide.markdownPath)} dropped legitimate player-facing 「當前版本」 text`);
    }
  }
  return details;
}

function runSelfTest(helpers) {
  const details = [];
  const fakeGuide = {
    markdownPath: join(root, "src/content/raids/tea/p2-sep/guide/tea-p2-sep-guide.md"),
    imageBase: "guides/tea/p2-sep",
  };

  if (imageResolves(fakeGuide, "images/does-not-exist.png").ok) {
    details.push("self-test: missing image was not detected");
  }
  if (imageResolves(fakeGuide, "/ff14-raid-hub/guides/tea/p2-sep/images/does-not-exist.png").ok) {
    details.push("self-test: missing /ff14-raid-hub/ image was not detected");
  }
  if (!imageResolves(fakeGuide, "images/fig01_opening.png").ok) {
    details.push("self-test: real P2 image failed to resolve");
  }
  if (!imageResolves(fakeGuide, "/ff14-raid-hub/guides/tea/p2-sep/images/fig01_opening.png").ok) {
    details.push("self-test: /ff14-raid-hub/ image path failed to resolve");
  }

  const p2Markdown = read("src/content/raids/tea/p2-sep/guide/tea-p2-sep-guide.md");
  const anchors = collectGuideAnchors(p2Markdown, helpers);
  if (!anchors.has("stage-1")) details.push("self-test: expected stage-1 heading anchor");
  if (!anchors.has("fig-10")) details.push("self-test: expected fig-10 html anchor");
  if (anchors.has("stage-99")) details.push("self-test: missing heading was treated as present");
  for (const [heading, previous] of [
    ["阿卡狄亞夜狂熱：鋼鐵、月環與重播扇形", "登天夜狂熱-鋼鐵-月環與重播扇形"],
    ["第二組青蛙：畫線與引導疊在一起", "第二組青蛙-划線與引導疊在一起"],
    ["2．兩輪水扇與第一次苦痛之手", "2-兩輪水扇與第一次痛苦之手"],
    ["1. 場標與職能", "1-場地標點與職能"],
    ["雙牙暴風擊：為什麼要兩島同時引導？", "雙牙暴風擊-為甚麼要兩島同時引導"],
    ["光牙召喚＋回天動地：先讀本島，再讀隔壁", "光牙招來-回天動地-先讀本島-再讀隔壁"],
    ["傳送與大地槌", "傳送與爆震"],
    ["幻狼召喚：一、二刀的安全角，換到三、四刀的安全角", "幻狼招來-一-二刀的安全角-換到三-四刀的安全角"],
    ["光狼召喚｜MMW", "光狼招來-mmw"],
    ["光狼陣與三輪乙太", "光狼陣與三輪以太"],
    ["大地之喚：石柱與十字光牙", "大地的呼喚-石柱與十字光牙"],
    ["色彩暴亂：看高舉的手", "色彩狂熱-看高舉的手"],
  ]) {
    if (helpers.extractToc("## " + heading)[0]?.id !== previous ||
        !collectGuideAnchors("## " + heading, helpers).has(previous) ||
        helpers.canonicalGuideAnchor(helpers.slugifyHeading(heading)) !== previous) {
      details.push("self-test: legacy section ID changed: " + previous);
    }
  }

  const rawLeak = [
    "# 標題（v6-polish）",
    "> **版本**：v6-polish（2026-12-19）",
    "作者備註：先不要公開",
    "當前版本滿血可安全吃下正常水雷分攤",
  ].join("\n");
  if (findPublicLeaks(rawLeak).length < 3) {
    details.push("self-test: leak detector missed internal metadata");
  }
  if (!findPublicLeaks("作者備註：先不要公開").includes("author-internal dev note")) {
    details.push("self-test: leak detector missed author-internal dev note");
  }

  const filtered = helpers.playerFacingMarkdown(
    ["# 標題（v6-polish）", "> **版本**：v6-polish（2026-12-19）", "當前版本滿血可安全吃下正常水雷分攤"].join(
      "\n",
    ),
  );
  const filteredLeaks = findPublicLeaks(filtered);
  if (filteredLeaks.length) {
    details.push(`self-test: filtered markdown still leaked (${filteredLeaks.join(", ")})`);
  }
  const chained = "# 絕亞歷山大 P2 圖文攻略（v8-chakram-fix）";
  if (!findPublicLeaks(chained).length || helpers.playerFacingMarkdown(chained).includes("v8-chakram-fix")) {
    details.push("self-test: chained P2 build label was not detected and filtered");
  }
  const v7Filtered = helpers.playerFacingMarkdown("# 絕亞歷山大（TEA）P2「sep改」圖文攻略（v7-final）\n");
  if (v7Filtered.includes("v7-final") || findPublicLeaks(v7Filtered).length) {
    details.push("self-test: v7-final heading suffix was not filtered");
  }
  if (helpers.stripHeadingVersionSuffix("絕亞歷山大（TEA）P2「sep改」圖文攻略（v7-final）").includes("v7-final")) {
    details.push("self-test: stripHeadingVersionSuffix left v7-final on the P2 title");
  }
  if (!filtered.includes("當前版本滿血")) {
    details.push("self-test: legitimate 「當前版本」 text was treated as a leak");
  }
  if (findPublicLeaks("當前版本滿血可安全吃下正常水雷分攤").length) {
    details.push("self-test: false positive on 當前版本滿血");
  }

  const brokenLinkGuide = {
    ...fakeGuide,
    markdown: `${p2Markdown}\n\n[壞連結](#stage-99)\n`,
    route: "/raid/tea/p2/guide",
  };
  const broken = checkLinksAndImages([brokenLinkGuide], new Set(["/raid/tea/p2/guide"]), helpers);
  if (!broken.some((item) => item.includes("stage-99"))) {
    details.push("self-test: broken internal link was not detected");
  }

  return details;
}

function runBuild() {
  const build = spawnSync("npm", ["run", "build"], {
    cwd: root,
    encoding: "utf8",
    stdio: "pipe",
    env: process.env,
  });
  if (build.status === 0) return [];
  const output = `${build.stdout || ""}${build.stderr || ""}`.trim();
  return [`npm run build exited ${build.status ?? "null"}`, output.split(/\r?\n/).slice(-20).join("\n")].filter(
    Boolean,
  );
}

async function loadPortal() {
  const helpers = await importMarkdownHelpers();
  const raids = parsePortalRegistry(read("src/data/raids.ts"));
  const guides = [];

  for (const raid of raids) {
    for (const phase of raid.phases ?? []) {
      if (!phase.guide) continue;
      const markdownPath = phase.guide.markdownPath;
      if (!markdownPath || !existsSync(markdownPath)) {
        throw new Error(`Guide markdown for ${raid.id}/${phase.id} is missing`);
      }
      guides.push({
        raidId: raid.id,
        phaseId: phase.id,
        route: `/raid/${raid.id}/${phase.id}/guide`,
        imageBase: String(phase.guide.imageBase || "").replace(/^\.\//, ""),
        markdownPath,
        markdown: readFileSync(markdownPath, "utf8"),
      });
    }
  }

  if (guides.length === 0) {
    throw new Error("No guide Markdown files found in src/data/raids.ts");
  }

  return { helpers, raids, guides, routes: collectPortalRoutes(raids) };
}

async function main() {
  console.log("FF14 raid hub pre-deploy check\n");

  const { helpers, guides, routes } = await loadPortal();

  const sync = spawnSync("npm", ["run", "sync-content"], {
    cwd: root,
    encoding: "utf8",
    stdio: "pipe",
  });
  if (sync.status !== 0) {
    record("Content sync", false, [
      `npm run sync-content exited ${sync.status ?? "null"}`,
      `${sync.stdout || ""}${sync.stderr || ""}`.trim(),
    ]);
  }

  const selfTestDetails = runSelfTest(helpers);
  record("Detector self-test", selfTestDetails.length === 0, selfTestDetails);

  const linkDetails =
    sync.status === 0
      ? checkLinksAndImages(guides, routes, helpers)
      : ["skipped because content sync failed"];
  record("Markdown images and internal links", linkDetails.length === 0, linkDetails);

  const leakDetails = checkPublicLeaks(guides, helpers);
  record("Public page internal version / dev-note leaks", leakDetails.length === 0, leakDetails);

  console.log("\nRunning production build...");
  const buildDetails = runBuild();
  record("Production build", buildDetails.length === 0, buildDetails);

  const failed = results.filter((item) => !item.ok);
  console.log("\nSummary");
  for (const item of results) {
    console.log(`  ${item.ok ? "PASS" : "FAIL"}  ${item.name}`);
  }

  if (failed.length) {
    console.error(`\n${failed.length} check(s) failed.`);
    process.exit(1);
  }
  console.log("\nAll checks passed. Portal is ready to deploy.");
}

const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isDirectRun) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
