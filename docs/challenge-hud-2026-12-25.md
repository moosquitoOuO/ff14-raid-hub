# TOP / DSR 2D challenge HUD audit (2026-12-25)

Baseline: 481aa858c4cd55dc2b27e1b4243f052a6ea09122 / tree d592ee496b6add75fa53ad96780fdaef792b7086. D3 seed 12212255, first checkpoint for TOP P1–P6 and DSR P7 Taiwan PF, showed strategy directions before the player could act. The target is the status HUD and role chips, not the encounter geometry or timing.

## Evidence and decisions
- [Moogle upper guide](https://www.bilibili.com/opus/797334393569935413), P1: separates numbered debuff from tower/tether order; P2: use the actual buff to identify attackable boss, then resolve symbols; P3: identify effects and solve Hello World; P4: positional assignment/swap rules. Those are strategy instructions, not extra role buffs.
- TOP local `guide/p5.md` identifies Delta green/blue tethers, Near/Far World and Quickening Dynamis as observations, while inner/outer group is the strategy's mapping. It cites Moogle's lower video and full infographic; external retrieval of those lower sources failed. The change removes only the derived group suffix and HUD instructions, not the observed tether, World, stack or other statuses; source and world simulation are untouched.
- [TUUF P7](https://ffxiv.tuufless.com/elemental/dsr/07_dragonking_thordan/), Exaflare's Edge: N/S boss orientation before the cast is advice for a conservative dodge, distinct from the actual three exaflare telegraphs. Gate the pre-cast instructions and role-specific positioning directions in those specific setup steps. Later actual sword color, cast, shape and status fields remain unchanged.
- DSR P5 opening blue marker/two tethers/remaining actors line is a count/presence summary, not a destination. Retained pending a stronger cue audit. No same-pull first-person footage plus FFLogs was obtained. This review cannot certify the actual source frame timing, all other derived statuses, step names, artificial facing annotations, or the 3D versions. Scope intentionally only confirmed 2D HUD text.

## Test recipes
- `npm run check:top` (existing 36 tests); `npm run check:dsr` (37 tests); `node --test scripts/top/challenge-hud.test.mjs` (3 tests).
- `npm run build:all` strict TC/EN build.
- After build: `CHROME_PATH=/path/to/chrome node scripts/top/challenge-hud.browser.mjs`. Actual portal iframes: TC/EN TOP P1–6, DSR P7 TW-PF/Elemental, D3 seed 12212255; movement via keyboard, challenge hints-off, hints-on/off and teaching with coach overlay. Actual tests are starts/partial movements, not clears.
- `TETHER_ONLY=1` to run the independent TC/EN P1 seed 1 H1 red tether interception, movement and live canvas endpoint checks.
