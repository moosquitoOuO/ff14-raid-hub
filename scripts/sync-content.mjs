import { cpSync, mkdirSync, existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function copyDir(from, to) {
  if (!existsSync(from)) {
    throw new Error(`Missing content directory: ${from}`);
  }
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

function copyFile(from, to) {
  if (!existsSync(from)) {
    throw new Error(`Missing content file: ${from}`);
  }
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to);
}

// Serve simulator builds without rewriting their internals.
copyFile(
  join(root, "src/content/raids/tea/p1-living-liquid/simulator/index.html"),
  join(root, "public/sims/tea/p1-living-liquid/index.html"),
);
copyDir(
  join(root, "src/content/raids/tea/p1-living-liquid/guide/images"),
  join(root, "public/guides/tea/p1-living-liquid/images"),
);
copyFile(
  join(root, "src/content/raids/tea/p15-1211/simulator/tea-1211-simulator.html"),
  join(root, "public/sims/tea/p15-1211/tea-1211-simulator.html"),
);
copyDir(
  join(root, "src/content/raids/tea/p2-sep/simulator"),
  join(root, "public/sims/tea/p2-sep"),
);
copyFile(
  join(root, "src/content/raids/tea/p4-perfect/simulator/ff14-tea-p4-simulator.html"),
  join(root, "public/sims/tea/p4-perfect/ff14-tea-p4-simulator.html"),
);

copyDir(
  join(root, "src/content/raids/tea/p3-inception/simulator"),
  join(root, "public/sims/tea/p3-inception"),
);
copyDir(
  join(root, "src/content/raids/tea/p3-inception/guide/images"),
  join(root, "public/guides/tea/p3-inception/images"),
);

// Serve guide diagrams at the same relative paths the markdown expects.
copyDir(
  join(root, "src/content/raids/tea/p15-1211/guide/images"),
  join(root, "public/guides/tea/p15-1211/images"),
);
copyDir(
  join(root, "src/content/raids/tea/p2-sep/guide/images"),
  join(root, "public/guides/tea/p2-sep/images"),
);
for (const name of readdirSync(join(root, "src/content/raids/tea/p4-perfect/guide"))) {
  const from = join(root, "src/content/raids/tea/p4-perfect/guide", name);
  if (statSync(from).isFile() && /\.(png|svg)$/i.test(name)) {
    copyFile(from, join(root, "public/guides/tea/p4-perfect", name));
  }
}

// UWU Garuda is deliberately guide-only.
for (const [phase, hasSimulator] of [
  ["p1-garuda", false],
  ["p2-ifrit", true],
  ["p3-titan", true],
  ["p4-ultima-early", true],
  ["p5-ultima-late", true],
]) {
  const guide = join(root, "src/content/raids/uwu", phase, "guide");
  const destination = join(root, "public/guides/uwu", phase);
  if (existsSync(join(guide, "images"))) copyDir(join(guide, "images"), join(destination, "images"));
  for (const name of readdirSync(guide)) {
    const from = join(guide, name);
    if (statSync(from).isFile() && /\.(png|svg|webp)$/i.test(name)) {
      copyFile(from, join(destination, name));
    }
  }
  if (hasSimulator) {
    const host = join(root, "public/sims/uwu", phase);
    copyDir(join(root, "src/content/raids/uwu/realtime"), host);
    copyDir(join(root, "src/content/raids/uwu", phase, "simulator"), host);
  }
}

// Each Savage raid shares a simulator host; its phase query selects the starting section.
for (const raid of ["m5s", "m6s", "m7s", "m8s"]) {
  copyDir(join(root, "src/content/raids", raid, "realtime"), join(root, "public/sims", raid));
  copyDir(join(root, "src/content/raids", raid, "guide/images"), join(root, "public/guides", raid, "images"));
}

// Heavyweight drills use one authored engine with per-raid entry hosts.
for (const raid of ["m9s", "m10s", "m11s", "m12s"]) {
  copyDir(join(root, "src/content/raids/m9s/realtime"), join(root, "public/sims", raid));
  copyDir(join(root, "src/content/raids", raid, "guide/images"), join(root, "public/guides", raid, "images"));
}

// DSR shares one real-time engine with phase query routes.
copyDir(join(root, "src/content/raids/dsr/realtime"), join(root, "public/sims/dsr"));
copyDir(join(root, "src/content/raids/dsr/guide/images"), join(root, "public/guides/dsr/images"));

// FRU shares the real-time Hino engine and original SVG diagrams.
copyDir(join(root, "src/content/raids/fru/realtime"), join(root, "public/sims/fru"));
copyDir(join(root, "src/content/raids/fru/guide/images"), join(root, "public/guides/fru/images"));

// TOP 莫古力 uses one real-time host and original phase illustrations.
copyDir(join(root, "src/content/raids/top/realtime"), join(root, "public/sims/top"));
copyDir(join(root, "src/content/raids/top/guide/images"), join(root, "public/guides/top/images"));

copyDir(join(root, "src/content/raids/ucob/realtime"), join(root, "public/sims/ucob"));
copyDir(join(root, "src/content/raids/ucob/guide/images"), join(root, "public/guides/ucob/images"));

console.log("Synced simulator hosts and guide diagrams into public/.");
