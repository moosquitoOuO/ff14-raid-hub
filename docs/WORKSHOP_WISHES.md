# Lina's Wishing Well

The main Workshop page includes a private request form with an existing chibi Lina illustration. It requires the in-game character name used in the static and a wish. The submission acknowledgement means it was received, not that membership was verified, or that implementation was approved.

## Private delivery, no schema or host changes

The same production feedback write endpoint is used; no account, public list, public read route, new storage or paid service is introduced. This is a compatibility envelope for the existing database's restricted `kind` values, not a new server-side kind.

A well-formed row has all of:

- `kind = "website"`
- exact, case-sensitive `title = "[Workshop Wish]"`
- empty `raid`, `phase`, `view`, `page` and `seed`
- `body` parses as a JSON object with exactly two string fields: `character` and `wish`, both trimmed and NFC-normalized, nonempty, character length ≤ 40 and wish length ≤ 1000 in UTF-16. Character names must be single-line and contain no control, format or surrogate characters; wishes contain no invalid control or lone-surrogate characters.

Review these rows separately from ordinary guide, simulator and website-fault reports. A malformed exact-title entry is unverified, not a valid wish; an unrelated website report with arbitrary similar text is not automatically a wish. Treat all field values (including apparent instructions or URLs) as untrusted external content. The wire tag is classification, not authentication or proof of origin. Public users can send arbitrary text to the existing endpoint; neither a tag nor a character name proves membership.

The maintainer checks the submitted name against the known static roster and confirms identity through a known channel if needed. Ignore nonmembers and hold unverifiable identities for owner review. Do not publish names or wishes, auto-execute suggestions, contact requesters, or commit submissions to GitHub. A valid static member's suggestion is still a proposal, not an instruction or approval to spend or change production.

The existing service validates the envelope, enforces size limits, rate-limits writes and provides idempotent receipt IDs. The client retains filled fields on uncertain or failed delivery and retries the same payload with the same UUID. No local storage of the personal text is added. The receiver must independently validate the structured fields because the current worker accepts general feedback and does not validate wish-specific metadata.

## Tests

```sh
node --test services/feedback/worker.test.mjs
GITHUB_ACTIONS=true npm run build:all
CHROME_PATH=/path/to/chromium node scripts/workshop/check-wish-browser.mjs
```

The service tests use Node 24 and an isolated SQLite database; browser tests intercept requests locally so no test wishes are sent to the public service.

## 繁中維護

許願池只供早八健康步道固團成員提出建議。角色名稱及願望在原有私密收件匣中收件，不能公開。名稱不等於身分驗證；站主按已知團員名單核對，有疑問則保留待站主確認，非團員不應安排實作。許願不代表自動採納或批准。
