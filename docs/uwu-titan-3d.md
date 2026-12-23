# UWU Titan workshop 3D
The 3D route loads the same generated phase and real-time engine used by the Titan 2D route. The workshop adapter only adds a read-only coach and shared rendering. No phase checks changed.

## Source reconciliation
- [New Minto / sacrifice triple gaol derivative](https://2aka-ff14.hatenablog.com/entry/2024/05/06/075121): describes ST/D1/D2/D3 sacrificing on the second early Weight, D4/H1/H2 raise assignments and gaol near/middle/far placements, diagonal movement immediately after Upheaval, then Landslide, gaol chain, and clockwise party / counterclockwise MT in the later running sequence.
- [Tuufless Titan mechanics](https://ffxiv.tuufless.com/elemental/uwu/03_titan/): confirms five Bomb Boulders and one missing gap, Upheaval, three target gaols, sludge awakening stacks, visible first and untelegraphed second awakened Landslide, later single healer gaol.
- [cactbot public encounter timeline](https://raw.githubusercontent.com/quisquous/cactbot/main/ui/raidboss/data/04-sb/ultimate/ultima_weapon_ultimate.txt): confirms event order (opening Geocrush, two early Weights, Geocrush, Bomb Boulders, Upheaval, Rock Throw/Bury, two Landslides, Tumult, then awakened Weight/Landslide, jump and single gaol, later three Weights + awakened double Landslide).
- [Existing TC guide reference](https://forum.gamer.com.tw/C.php?bsn=17608&snA=28918): direct access was unavailable; the existing site is retained as the source for the exact local variant. The Japanese and English articles establish agreement with the mechanics above, not an independently verified official Taiwan localization.

This is a compressed solo movement trainer: 113 s full phase, and two checkpoints (35 s gaol / 52 s awakened). Random mirror, orientation, bait source, Weight targets and healer target are inherited from the engine. Its geometry, timers, health, scripted DPS defeat after representative later Mario Kart and raise allocation are training approximations, not the encounter server's exact combat replay. No real FF14 client asset or external runtime connection is required.

## Review and test
The coach uses the same player's position, visible boulder pattern, dangerous shapes and previous visible lanes. No hidden second Landslide telegraph, quiz, forced movement or additional success criteria is introduced. Markers are advisory; the player still moves and executes role actions, and the canonical engine determines failure/clear. If no reachable visible-hazard-free point is found, the instruction may be shown without a destination.
- `node scripts/uwu/titan.test.mjs` asserts actual engine mechanics and positive/negative paths.
- `node --test scripts/uwu/titan-3d-coach.test.mjs` verifies rotated gap, snapshots remain unmodified, and exercises movement/decision/action paths. These tests must not be confused with an independent live-client accuracy certification.
- After `npm run sync-content`, open `/workshop/uwu-p3-3d/index.html` (shared workshop renderer required).
