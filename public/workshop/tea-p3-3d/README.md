# TEA P3 3D workshop (ぬけまる / Hamukatsu fixed 3/4)

## Authority and evidence

This is a presentation/controller over the **same** existing P3 engine served at `../../sims/tea/p3-inception/engine.mjs`, copied by the site build from `src/content/raids/tea/p3-inception/simulator/engine.mjs`. It does not fork or duplicate mechanics, random assignments, status checks, AI routes, collision shapes, timestamps, cooldowns, or outcomes. The 3D floor cues and fallback are painted from live authoritative hazard shapes; 3D bodies/positions are views. All English mechanics use the same localized runtime as the 2D simulator. The local P3 English boss label for 本體 is corrected to Alexander Prime (not Living Liquid).

Source audit (2026-12-23):
- [Nukemaru P3 original](https://www.youtube.com/watch?v=3wtfeXognIY) search metadata confirms the Hamukatsu fixed 3/4 version; playback was not directly available during this audit.
- [neko14 first-hand strategy notes](https://neko14.com/?p=7895): both robot-side Temporal Stasis variants, TH north/DPS south, blue tether CC-side bait, lightning outside BJ; four Plasma Spheres, four Judgment Crystals, True Heart, three Flarethrower groups, heart-relative sides, subsequent Cruise Chaser cones and Super Jump, then fixed Wormhole, Enumeration and three-boss order. Matches existing trainer route structure.
- [Earth Jet, Lodestone](https://jp.finalfantasyxiv.com/lodestone/character/29855765/blog/5384593/): odd west/even east, 1/2 north, 3/4 south, 5/6→7/8→1/2 Repentance, farthest Super Jump and Apocalyptic Ray baits, respective knockback/facing and outer-edge paths. No strategy substitution.
- [cactbot log timeline](https://github.com/quisquous/cactbot/blob/main/ui/raidboss/data/05-shb/ultimate/the_epic_of_alexander.txt): 629.3 Wormhole, 637.7 Limit Cut (8.4s offset), 643.7 Void of Repentance (14.4s), 650.9 Super Jump and #1 Alpha Sword (21.6s), 652.4 #2 charge (23.1s), 653.3 five-hit Apocalyptic Ray (24.0s first damage), etc. Existing engine anchors these and uses estimated intervening geometry/locks. It remains a normalized training model, not client hitbox extraction, full combat/damage, raid mitigation, healing, tank invulnerability, or exact DPS checks; the scripted three-boss kills are not a full combat replica. Do not claim exact real-game timing for every estimated event or a verified clear of every pattern from the new presentation alone.

## Controls

Defaults to full challenge. Role, segment, random seed and limit-cut number can be changed; same seed reproduces the scenario. Teaching mode pauses at each route decision and movement/skill/facing cue, shows a cyan target marker and translucent explanatory panel, then waits for manual resume. It never changes player position, facing, or skills automatically. Demo is separately labeled. The initial full trainer has four segments: Temporal Stasis, Inception Formation, Wormhole Formation and Enumeration/three-boss transition. Partial results explicitly say segment clear, never full phase clear.

Left click targets a ground position; left drag orbits without changing character facing. Holding right mouse requests native pointer lock and aligns facing with the camera; release unlocks. WASD/arrow keys are camera-relative, V is north-up overhead fixed to arena directions, scroll zoom, J/L turn, Q knockback immunity, E Sprint, F Tank LB3, R retry. Touch direction buttons and ground tapping support phones. WebGL 2 absence/loss produces a visible 2D fallback with the identical engine and marker. Fullscreen keeps HUD and canvas responsive, with no game state reset.

## Validation

From project root: `npm run sync-content`, `node --test scripts/check-tea-p3-engine.test.mjs`, `node --test scripts/workshop/p3-coach.test.mjs`, `GITHUB_ACTIONS=1 npm run build:all`. Serve `dist` at a local HTTP port, set `P3_TEST_BASE` and `CHROME_PATH`, run `node scripts/workshop/p3-browser.mjs`. `p3-playthrough.mjs` uses actual browser mouse/key input from the read-only tutorial cues (no state mutations or artificial clock); configure `P3_RENDERER`, `P3_PHASE`, `P3_ROLE`, `P3_NUMBER`, `P3_SEED`. Full-length run takes at least 292 simulated seconds plus teaching pauses and actual computer latency.

Use the portal guide and gameplay feedback in addition to these checks. Physical touchscreen and Safari/real GPU visuals require separate validation; the local browser uses Chromium SwiftShader.
