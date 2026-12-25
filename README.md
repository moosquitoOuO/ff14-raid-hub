# Early Eight Trail | FFXIV Raid Guides & Simulators

A Final Fantasy XIV high-end duty guide and practice hub built for the **早八健康步道** static. The site brings together Traditional Chinese and English illustrated strategies, interactive positioning practice and browser-based 3D trainers.

**Live site:** [繁體中文](https://moosquitoouo.github.io/ff14-raid-hub/) · [English](https://moosquitoouo.github.io/ff14-raid-hub/en/)

## What you can practice

| Duty | Strategy and coverage |
| --- | --- |
| The Epic of Alexander (TEA) | P1 Living Liquid (ignore adds); P1.5 1211 Limit Cut; P2 SEP variant (DPS seek tanks/healers); P3 Nukemaru (Wormhole, fixed Limit Cut 3/4); P4 Caviar. Five stages with illustrated guides and positional practice. |
| The Weapon's Refrain (UWU) | New Minto: reverse-Z Ifrit, Titan triple-gaol suicide, ignore the cross in Ultimate Predation, 3111 Annihilation and tank LB for Suppression. Garuda has guide coverage; Ifrit onward has real-time solo practice. |
| Dragonsong's Reprise (DSR) | TUUF (Elemental), with the Traditional Chinese party finder reference variants: fixed fire/ice 2, 332 / 116 / 116. Eight stages of illustrated guides and real-time positional practice. |
| Futures Rewritten (FRU) | Hino strategy: Lily Doll P1–P3 and Nukemaru P4–P5, including the P2.5 crystal stage and the strategy variants listed in the source notes. See [FRU sources and scope](src/content/raids/fru/README.md). |
| The Omega Protocol (TOP) | Moogle strategy, six stages of illustrated guides and real-time checkpoints. See [TOP sources and scope](src/content/raids/top/README.md). |
| AAC Cruiserweight (Savage), M5S–M8S | MMW illustrated guides and role-based positioning practice. |

The Workshop contains browser-based 3D practice for TEA, UWU (Ifrit onward) and FRU. Simulators focus on positioning, roles and the selected strategy; they are training approximations, not pixel-perfect replicas of the FFXIV server, live damage, or every possible party interaction. P1/P3 TEA solo practice does not reproduce exact server timings or all eight players' interactions.

The site is a static-party resource. Guides are AI-assisted and can contain errors; use the original strategy and your party's agreement as the source of truth. Neither the site nor its editors accepts responsibility for outcomes resulting from use.

## Development

Use Node.js 20 or a supported newer version.

```bash
npm ci
npm run dev
```

Build the Traditional Chinese site, or both production locales; preview the built output locally:

```bash
npm run build
npm run build:all
npm run preview
```

Before syncing guide or simulator changes, run:

```bash
npm run check
npm run check:changelog
```

`npm run check` validates the public guide Markdown, relative and site-base image/link destinations, heading anchors, filtered author-only metadata and the TypeScript production build. It does not rewrite original author material. Additional raid-specific scripts are listed in `package.json`.

GitHub Actions runs portal, encounter and strict bilingual build checks before deploying to GitHub Pages from `main`. Every player-facing release needs a new bilingual changelog entry. See [the changelog maintenance workflow](docs/CHANGELOG.md).

## Content and verification

- Distinguish original encounter rules, party-specific strategies and training-only simplifications.
- Preserve verified positional rules and source materials; see [TEA strategy and QA](docs/TEA_QA.md) and [UWU strategy and QA](docs/UWU_QA.md).
- For FRU and TOP, the source/scope documents linked above distinguish the selected strategy from assumptions. The Moogle strategy is supported by static recruitment and clear footage; it is not a statistical claim about the latest Party Finder population.
- See [adding content](ADDING_NEW_CONTENT.md) and the [unified visual and control style](UNIFIED_STYLE_TEMPLATE.md).

## Player feedback

Use **Report a problem** in the footer, on guide pages or on simulator toolbars. Simulator feedback opens in another tab without interrupting practice. No login is required; submissions remain private and are not posted to GitHub. The form retains the originating duty, stage and page.

- **Guide:** compare the specified strategy and original encounter; distinguish errors, strategy differences and insufficient evidence.
- **Simulator:** reproduce behavior and resolution before checking timing, geometry, positions or party movement.
- **Website:** loading, performance, buttons, layout or device issues are reviewed by the site maintainer.

Feedback service source and migrations are in `services/feedback/`. There is no public database read endpoint; the service validates originating routes and prevents duplicate submissions on retry. The existing GitHub Issues forms remain a separate channel. Lina’s Wishing Well in the Workshop accepts private suggestions with an in-game character name; only verified static-member requests are considered, at the maintainer’s discretion. See [wish review and privacy](docs/WORKSHOP_WISHES.md).

Tests: `node --test services/feedback/worker.test.mjs` (Node 24) and `npm run check:browser` (browser test in lieu of writing production feedback).

## Credits

- Static: 早八健康步道 (Early Eight Trail)
- Editors: 霜璃娜 (Lina), 愛莉
- Guide review and simulator testing: Jack傑哥

## 繁體中文簡介

固定團「早八健康步道」的 FF14 高難度副本攻略及模擬器整合站。目前收錄絕亞歷山大、絕究極神兵新 Minto、絕龍詩戰爭 TUUF、絕伊甸日野（P1–P3 Lily Doll、P4–P5 ぬけまる，啟示基準、扇前調整、1:7、赤爆走）、絕歐莫古力、零式 M5S–M8S MMW。提供繁中與英文圖文攻略、2D 即時走位、璃娜的工作坊 3D 練習及教學模式。

攻略由 AI 協助編輯，僅供固定團練習與參考，可能含有錯誤；本站及編輯者不對參考本站所造成的後果負責。模擬器不完全重現實際伺服器。玩家可在站內免登入私人回報問題，首頁也可查閱歷次更新紀錄。璃娜工作坊的許願池接受附遊戲角色名稱的私人提案，只考慮經站主核對的固團成員願望。

開發與部署請參考上方說明，新增內容遵循 [統一風格規範](UNIFIED_STYLE_TEMPLATE.md) 及 [更新紀錄維護流程](docs/CHANGELOG.md)。

**線上版：** [繁體中文](https://moosquitoouo.github.io/ff14-raid-hub/) · [English](https://moosquitoouo.github.io/ff14-raid-hub/en/)
