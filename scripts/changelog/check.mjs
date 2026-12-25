import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const changelogPath = "src/data/changelog.json";
const historicalHead = "60a3ecbf67593470517b60ff33e6c9ada8179603";
const kinds = new Set(["feature", "fix", "interface", "maintenance"]);
const han = /\p{Script=Han}/u;
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 4 * 1024 * 1024 });

export function validateEntries(entries) {
  assert.ok(Array.isArray(entries) && entries.length > 0, "Changelog must be a nonempty array");
  const ids = new Set();
  let previousDate = "9999-12-31";
  for (const entry of entries) {
    assert.ok(entry && typeof entry === "object", "Invalid changelog entry");
    const { id, date, category, tc, en, source } = entry;
    assert.ok(typeof id === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id), "Invalid changelog ID");
    assert.ok(!ids.has(id), "Duplicate changelog ID: " + id);
    ids.add(id);
    assert.ok(typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(date).toISOString().slice(0, 10) === date, "Invalid date: " + id);
    assert.ok(date <= previousDate, "Entries must be newest-first: " + id);
    previousDate = date;
    assert.ok(kinds.has(category), "Invalid category: " + id);
    assert.ok(typeof tc === "string" && tc.trim() && han.test(tc), "Missing Traditional Chinese entry: " + id);
    assert.ok(typeof en === "string" && en.trim() && !han.test(en), "Missing English entry: " + id);
    assert.ok(source === undefined || (typeof source === "string" && /^[a-f0-9]{40}$/.test(source)), "Invalid source SHA: " + id);
  }
}

export function validateHistorical(entries, historical) {
  const actual = entries.filter(e => e.source !== undefined).map(e => e.source + "|" + e.date);
  assert.deepEqual(actual, historical, "Historical entries must preserve every first-parent commit and recorded date");
}

export function isPlayerFacing(filename) {
  if (filename === changelogPath) return false;
  // Tests and documentation do not affect the deployed site.
  if (/\.test\.[cm]?[jt]sx?$/.test(filename) || /(?:^|\/)README\.md$/i.test(filename) || /^services\/feedback\/.*\.md$/i.test(filename)) return false;
  return /^(?:src\/|public\/|locales\/en\/|services\/feedback\/|scripts\/(?:i18n\/stage\.mjs|i18n\/build-all\.mjs|i18n\/dictionaries\.mjs|i18n\/paths\.mjs|i18n\/tokens\.mjs|sync-content\.mjs)|index\.html$|package(?:-lock)?\.json$|vite\.config\.ts$|tsconfig\.json$)/.test(filename);
}

export function validateRelease(previous, current, filenames) {
  const currentIds = new Set(current.map(entry => entry.id));
  const previousIds = new Set(previous.map(entry => entry.id));
  assert.deepEqual(current.filter(entry => previousIds.has(entry.id)).map(entry => entry.id), previous.map(entry => entry.id), "Do not remove or reorder earlier changelog entries");
  if (filenames.some(isPlayerFacing)) {
    assert.ok(current.some(entry => !previousIds.has(entry.id)) && current.length > previous.length, "Player-facing changes need a new bilingual entry in " + changelogPath);
    assert.ok(!previousIds.has(current[0].id), "Prepend the new release entry to the changelog");
  }
  return currentIds.size - previousIds.size;
}

function main() {
  const entries = JSON.parse(readFileSync(path.join(root, changelogPath), "utf8"));
  validateEntries(entries);
  // Full history is required in CI and in normal local checkouts.
  const historical = git("log", "--first-parent", "--format=%H|%cs", historicalHead).trim().split("\n");
  assert.equal(historical.length, 65, "Historical archive requires the full 65-commit first-parent history");
  validateHistorical(entries, historical);
  const index = process.argv.indexOf("--base");
  if (index !== -1) {
    const base = process.argv[index+1];
    assert.ok(/^[a-f0-9]{40}$/.test(base ?? ""), "Supply the actual full base commit SHA");
    // The first changelog release had no predecessor file. All later bases must have it.
    const beforeFiles = git("ls-tree", "-r", "--name-only", base, changelogPath).trim();
    const previous = beforeFiles ? JSON.parse(git("show", base + ":" + changelogPath)) : [];
    const files = git("diff", "--name-only", "--no-renames", base, "HEAD").trim().split("\n").filter(Boolean);
    console.log("Release comparison: " + validateRelease(previous, entries, files) + " new entries");
  }
  console.log("Changelog validated: " + entries.length + " bilingual entries; 65 historical commits.");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main();
