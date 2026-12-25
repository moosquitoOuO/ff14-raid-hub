# Website changelog maintenance

The public homepage shows the newest three entries by default and an expandable archive.
The canonical source is `src/data/changelog.json`. The original archive was backfilled from
all 65 first-parent commits on main through `60a3ecb` (including the repository's initial
commit); dates are each recorded Git version date, not promises of exact deployment times.
Technical-only historical maintenance is explicitly labelled.

## Every new release

1. Before committing a player-visible feature, correction, guide/translation, simulator, design or feedback-service change, **prepend** one or more entries to the JSON array in the same PR/commit as the change. A release with several related changes may summarize them in one entry.
2. Use a stable unique English slug for `id`, the version date (`YYYY-MM-DD`, same date convention as the existing Git history), and category `feature`, `fix`, `interface` or `maintenance`.
3. Write a short Traditional Chinese description in `tc` and the equivalent player-facing English in `en`, using official English game terms when applicable. Describe what actually changed rather than promising untested behavior. Do not include private submissions, personal identifiers, credentials, private beta links, internal working paths or unpublished information.
4. Keep the archive newest-first. Existing entries should remain in place; factual corrections may edit an existing entry without deleting it. The `source` field is reserved for the original 65 historical commits; omit it on all new entries (avoids a self-referencing commit hash).
5. Run `npm run check:changelog`, portal checks, required mechanic checks, and the strict bilingual build before merging. The automated changelog check verifies both languages, dates, categories, historical backfill, and, on PR/push, requires at least one newly added entry when a player-facing path changes.

Example:

```json
{
  "id": "tea-p2-visibility-fix",
  "date": "2026-12-24",
  "category": "fix",
  "tc": "絕亞 P2 實戰模式只顯示飛輪本體。",
  "en": "TEA P2 challenge mode shows only the chakrams."
}
```

The changelog guard covers source, public site assets, English locale data, feedback service,
entry HTML and runtime/build configuration. Documentation, test-only changes and purely internal
workflow changes need not create a player-facing entry, though meaningful maintenance can be
recorded. Fixing a typo in the changelog itself does not require an additional entry. For emergency
repairs, include the entry with the fix; do not delay it to a separate later PR.

## 維護流程

每次新增功能、修正攻略／模擬器或改善網站介面時，在同一份改動的
`src/data/changelog.json` 最前面新增繁中與英文紀錄，內容只寫玩家需要知道、
已實際完成的更新。勿加入私人回報原文、個資或測試入口。請勿刪除舊紀錄。
