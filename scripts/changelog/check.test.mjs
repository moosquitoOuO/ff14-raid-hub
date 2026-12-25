import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { validateEntries, validateHistorical, validateRelease, isPlayerFacing, root, changelogPath } from "./check.mjs";
import path from "node:path";

const entries = JSON.parse(readFileSync(path.join(root, changelogPath), "utf8"));
const entry = id => ({ id, date: "2026-12-24", category: "fix", tc: "更新", en: "Update" });
const a = entry("before"), b = entry("after");

test("valid bilingual records pass", () => assert.doesNotThrow(() => validateEntries(entries)));
test("empty or duplicate IDs are rejected", () => {
  assert.throws(() => validateEntries([]));
  assert.throws(() => validateEntries([a,a]), /Duplicate/);
});
test("invalid dates and unsorted records are rejected", () => {
  assert.throws(() => validateEntries([{...a,date:"2026-02-30"}]));
  assert.throws(() => validateEntries([{...a,date:"2026-12-23"}, b]), /newest-first/);
});
test("invalid categories and missing translations are rejected", () => {
  assert.throws(() => validateEntries([{...a,category:"invalid"}]));
  assert.throws(() => validateEntries([{...a,tc:"Update"}]));
  assert.throws(() => validateEntries([{...a,en:"更新"}]));
  assert.throws(() => validateEntries([{...a,en:" "}]));
});
test("historical commit dates and order cannot be omitted", () => {
  const sha = "abcdef0123456789abcdef0123456789abcdef01";
  const history = [{...a,source:sha}];
  assert.doesNotThrow(() => validateHistorical(history,[sha+"|"+a.date]));
  assert.throws(() => validateHistorical([], [sha+"|"+a.date]));
  assert.throws(() => validateHistorical(history, [sha+"|2026-12-23"]));
});
test("player-facing paths include guide, simulator, locale, service and build config", () => {
  for (const p of ["src/content/raids/tea/p1/guide/p1.md","public/workshop/x.js","locales/en/markdown/src/content/guide.md","services/feedback/worker.mjs","src/styles/global.css","index.html","scripts/sync-content.mjs","scripts/i18n/stage.mjs","package.json","package-lock.json","vite.config.ts"]) assert.equal(isPlayerFacing(p),true,p);
  for (const p of ["README.md","docs/QA.md","scripts/foo.test.mjs","services/feedback/worker.test.mjs","public/workshop/README.md",changelogPath,".github/workflows/deploy.yml"]) assert.equal(isPlayerFacing(p),false,p);
});
test("actual player-facing change cannot omit the new entry or merely edit old text", () => {
  const files = ["src/pages/HomePage.tsx"];
  assert.throws(() => validateRelease([a],[a],files),/need a new/);
  assert.throws(() => validateRelease([a],[{...a,en:"Reworded"}],files),/need a new/);
  assert.throws(() => validateRelease([a],[a,b],files),/Prepend/);
  assert.equal(validateRelease([a],[b,a],files),1);
});
test("docs-only / changelog correction allowed, removing or reordering prior entries blocked", () => {
  assert.equal(validateRelease([a],[a],["README.md"]),0);
  assert.equal(validateRelease([a],[{...a,en:"Clarified"}],[changelogPath]),0);
  assert.throws(() => validateRelease([a,b],[b],["README.md"]),/Do not remove/);
  assert.throws(() => validateRelease([a,b],[b,a],["README.md"]),/Do not remove/);
});
