# Selected 2D challenge HUD cues (2026-12-25)

## Scope and source basis

- FRU Taiwan Hino: [Nishi's Taiwanese guide/macro](https://nishi-ffxiv.notion.site/3225013ee28f80e4a3e9fec4e22d98de), [XIVJP Hino](https://tuufless.github.io/xivjp/ultimates/fru/) and [P5](https://tuufless.github.io/xivjp/ultimates/fru/05_pandora/). The original strategy's handling advice and mitigation order are instructions, not a live cast/marker. The current phase data provides the opening readouts for Quadruple Slap (P2), radial knockback (P2.5), Junction/Hell's Judgment (P3), wings/position snapshot (P4), and raidwide (P5). Move only the tactical clause behind the existing cueTeachOnly flag; retain concise current cue. Mark/debuff/statusAt/party chips and actual Q action data are untouched.
- M7 MMW/XivStrat [P1 section](https://xivstrat.cn/07/m7s/p1), mechanics and strategy lines 69–221: visible club/sword and Smash Here/There cast are genuine current cues, while alternating assigned bait tank is the strategy. Show near/far and weapon, not the assignment, in ordinary challenge; retain full previous advice in hints and teaching. The same helper serves two later P3 weapon drills.
- M8 MMW/XivStrat [P1 section](https://xivstrat.cn/07/m8s1/p1), lines 34–216: Windfang cast and Fang positions are current cues; same-colour waymark pairs are defined by the strategy. The 25° bait text is an explanation, not the marker; retain the existing rendered target diamonds and the Windfang donut/Fang cue.
- No geometry, timing, actor movement, phase/checkpoint names, briefing text, or 3D code changed. This targets the enumerated HUD status leaks, not an exhaustive audit of later readout text or other phase headings. Exact same-pull POV footage and raw log event timing were not verified by this patch.

## Verification

Repro: strict bilingual `npm run build:all`, `CHROME_PATH=... node scripts/check-challenge-status-browser.mjs`. D3 seed 12212255, FRU P2/P2.5/P3/P4/P5, M7 P1, M8 P1 D3 and MT in TC/EN; challenge hints off, hints on and off, actual Start, teaching selection and visible mentor card; current cue and tactical exclusions asserted. Existing engine tests remain authoritative for mechanics rather than these UI starts.
