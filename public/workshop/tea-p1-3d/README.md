# TEA P1 Living Liquid: Ignore Dolls — 3D workshop adapter

This entry uses the exact verified public P1 2D simulation clock, route, boss tracking,
cast/ability effects, role duties, collision checks and auto party. The generated
`index.html` adds reproducible 32-bit seed selection, manual 3D input mapping,
rendering bridge, and optional pause-before-decision tutorial. Regenerate from
the authoritative source with `node scripts/workshop/generate-p1-3d.mjs`; use
`--check` to verify consistency. No duplicate mechanic engine is maintained.

The original 720-pixel canvas supplies the floor and actual state-derived
telegraphs to a Three.js plane at exact normalized coordinate scale. Its 2D
actor and hazard bodies are replaced by procedural 3D models (not official game
assets). The existing shared Three.js v0.180.0 (MIT) and right-drag pointer lock
code are reused, with no external network or paid dependencies. Devices without
WebGL2 keep the original 2D display, with the same seed, full run, and tutorial.

## Strategy and timing evidence, checked 2026-12-23

- Ragekuwa, original Japanese Ignore Dolls demonstration:
  https://www.youtube.com/watch?v=GXMSDLwm8Bs (linked by annotated guide below;
  video frames not independently decoded).
- Annotated frame-by-frame Japanese guide, 2024-05-22:
  https://2aka-ff14.hatenablog.com/entry/2024/05/22/192815 (directly read).
  Confirms empty side is relative south, MT pulls body and Provokes glowing open
  palm, ST keeps hand central, D3/D4/H2 bait visible then invisible Rage Waves;
  mitigation after invisible wave; H1 pulls one southwest Jagd Doll away from
  Embolus; party moves southwest around the outside; burst only after split.
- Earth Jet, The Lodestone firsthand all-role experience, 2024-05-12:
  https://jp.finalfantasyxiv.com/lodestone/character/29855765/blog/5390102/
  (directly read). Confirms mitigation and burst, substitute healer macro caveat,
  acknowledges fluid timing and differences between jobs; do not mix variants.
- Cactbot game-log action IDs/timeline:
  https://github.com/quisquous/cactbot/blob/main/ui/raidboss/data/05-shb/ultimate/the_epic_of_alexander.txt
  (directly read). Confirms 11.4 Fluid Swing, 19.5 Cascade, 35.8 Hand of Prayer /
  Parting, 36.7 and 38.7 Rage Wave, 37.7 Fluid Swing + Fluid Strike, 39.7 Exhaust,
  41.6 Embolus, 42.8 Hand of Pain, 50.3 Exhaust, 56.7 twin busters, 70.0 second
  Hand of Pain. Successful Ignore Dolls strategy skips the latter half of P1.
- Tuufless's Living Liquid mechanics:
  https://ffxiv.tuufless.com/elemental/tea/01_living_liquid/
  (directly read; general Hand and Jagd Doll mechanics only, not this strategy's
  bait role allocation).

Boundaries: model assumes fixed Ragekuwa assignment, eight rotated three-column
orientations, two distinct Embolus origin columns (six ordered pairs), approximate
movement/collision/angle/health and damage, no exact class-specific rotation,
limited generic mitigation and no detailed auto-attack or complete FFLogs replay.
Do not claim exact encounter scale, boss health or every possible real-game
random branch. The earliest two cues (glow and visible Rage Wave lock) and
movement waypoints follow the annotated source as already modeled and are
approximations. This is a movement/mitigation trainer, not an exact combat sim.

## Verification

- `node --test scripts/check-tea-p1-engine.test.mjs`: all eight roles × eight
  orientations × six orb pairs, 384 full runs, deliberate six categories of
  mistakes, geometric checks; original model remains unmodified.
- `node scripts/workshop/generate-p1-3d.mjs --check`: exact derivation.
- `CHROME_PATH=... node scripts/workshop/check-p1-3d-browser.mjs`: native WebGL2
  and trusted browser inputs, eight full role runs, no direct state manipulation;
  test harness drives browser's RAF clock to keep wall time short. This does not
  claim a human player actually completed each run. Tutorial pause/resume/seed
  reproduction, camera mechanics, fullscreen and fallback also tested.
- `GITHUB_ACTIONS=1 npm run build:all`: strict TC and EN production build, no
  unclassified locale strings. Locale dictionaries are phase-local.
