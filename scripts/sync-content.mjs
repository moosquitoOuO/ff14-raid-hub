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

console.log("Synced simulator hosts and guide diagrams into public/.");
