# Local combat log review (MVP)

Entry: Lina's Workshop → Combat review → Combat log analysis. Direct hash route
`#/workshop/log-analysis` reloads into the same portal document with
`?local-log=1`, which isolates the tool from the existing production-only analytics
beacon. The existing analytics rules are unchanged for other portal documents. Private log documents also omit external font CSS and preconnect links, and use only installed system fonts to avoid glyph-range requests.

## Data handling

Raw ACT FFXIV Network_*.log or identically formatted .txt only. Use ACT Plugins →
FFXIV Settings → Log file location; default folder documented at
[OverlayPlugin FAQ](https://github.com/OverlayPlugin/docs/blob/main/faq/README.md).
Only process log files you have permission to review. This tool never uploads or
stores file content, filenames, player IDs/names, or derived events. There is no
remote API, network client, scraping, tracker integration, or automatic feedback.
Data is held in React memory; clearing, leaving the route or reloading discards
it. Page transition listeners also purge data on pagehide and a persisted
pageshow (browser back/forward cache). Existing theme preference remains the portal's own local storage setting.

20 MiB byte limit, 300,000 scanned physical lines (including blanks), 32,768-character maximum processed line (longer rows counted as skipped), 100,000 parsed events, 1,000 segments, 2,000 distinct actors
per zone. Segment actor maps contain only self and actors referenced by events, rather than copying the entire zone registry per segment. The index-based scanner does not allocate a full-file row array. Browser parsing yields every 2,048 rows and stops after cancellation (clear/navigation/replacement). Malformed and out-of-order recognized records are counted, ignored;
unsupported (including chat, position, and raw packet dump) types are skipped.
File names never enter the rendered UI.

## Evidence rules

[Canonical cactbot LogGuide](https://github.com/OverlayPlugin/cactbot/blob/main/docs/LogGuide.md)
documented layouts: 01 zone, 02 primary player, 03 actor/job metadata, 20 cast,
21/22 locked action snapshots, 25 death, 26/30 status gained/lost, 37 effect
resolution, 260 in-game combat state. Player identity is actor ID, not display
name. Job role is a convenience only when a recognized 03 job ID exists. 260
in-game combat transitions define boundaries; lacking observed previous
out-of-combat state or end boundary is explicitly partial, and zone-only windows
are not represented as actual fights. Out-of-combat observations are retained in
explicitly labelled partial segments; the first actual combat segment is selected
by default. Only actor IDs starting with 10 (8 hex digits total) are considered
players. No clear/wipe identification is inferred.

The 21/22 sequence field at zero-based index 44 is joined to line 37 sequence
index 4 using both sequence and target IDs, only on one unambiguous candidate
within 30 seconds of preceding snapshot in the same segment. Only the latest
snapshot and previous timestamp are retained per key (constant-time ambiguity
check, no growing candidate array; identical packet fields are treated as
duplicate observations for matching). Invalid rows do not advance the clock. Calendar dates, leap days, time
components and civil UTC offsets (through ±14:00) are validated before Date.parse. Timestamp precision is milliseconds; sub-millisecond values are truncated and equal-millisecond observations retain raw line order. Older unsupported
layout/flags get no guessed damage decoding. 37 HP/maxHP and shield percentage
are validated decimal fields; absent or invalid values are not invented. No
derived damage, DPS, rankings, exact positions, blame or missing mitigation.
Status events plus observed shield percentage support manual review only. Death
source (25) is the packet's source, not necessarily the root cause. Only
repeated recorded source actor IDs within the segment are grouped. Death
context is the last 15 relevant observations within 10 seconds, not a full
causal reconstruction.

Direct FFLogs URL/JSON import is unsupported. [FFLogs API documentation](https://www.fflogs.com/api/docs)
requires registered OAuth client; PKCE for browser clients and API quotas apply.
No registration, credentials, backend, or paid API setup was performed.

## Tests

Run `node --test scripts/log-analysis/parser.test.mjs` on Node supporting TS
type stripping, `npm run build:all`, and
`CHROME_PATH=/path/to/chromium PREVIEW_URL=http://127.0.0.1:4173 node scripts/log-analysis/check-browser.mjs`
against the built TC/EN portal. The fixture is synthetic, fabricated names and
actions, not a real private log. Test scope includes per-target sequence match,
cross-segment/ambiguous avoidance, malformed and size-limit handling, actual
browser upload, actor/fight selection, responsive dark/light, escaped malicious
text, clear and reload, and request/storage inspection.
