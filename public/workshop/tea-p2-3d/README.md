# TEA P2 SEP-modification: tank pursuit

The public 2D source under `src/content/raids/tea/p2-sep/simulator/index.html`
is the shared mechanic engine. Regenerate the 3D entry with
`node scripts/workshop/generate-p2-3d.mjs` and check with `--check`.
The renderer uses the authoritative world coordinates and facing directly.

## Movement and cast windows

BJ follows MT and CC follows ST in idle/pull windows. Pursuit uses distance to
the actual tank, normalized speed 0.8 units/s, and a per-window approximate
stopping distance (BJ 0.20–0.30, CC 0.14–0.19, normalized arena radius = 1).
Tank motion and AI motion use the same authoritative tick. The boss only advances
toward its owner when outside that distance, turns toward the owner, and does not
continue toward an ideal strategy point. There is no four-second or
fixed-displacement limit in these pull windows.

After Photon, ST physically pulls CC toward C, using the real preceding
location rather than an automatic formation. At the approximate 6.8-second
Spin Crusher cast lock within the existing 10.2-second first-pass segment, its
actual position and facing must be south/outward. Both freeze, and only then
may ST cross behind for D2's first Nisi pass. The cone resolves against the
whole group at the existing segment end.

Chakram/Guided, BJ Missile casts, Flarethrower/Plasma Shield, Gavel/Propeller Wind
keep the actual prior boss positions. The shield preserves CC's actual facing.
Wind uses the actual frozen CC source for line-of-sight; the north-facing
wind presentation is not a boss reposition.

After Gavel, both bosses pursue their tanks before Photon and Double Rocket
Punch. CC's approximate Photon hold is 7.8–10.3 s; BJ's Punch hold is
14.3–18.3 s (shared mitigation/stack snapshot at 18.3 s); a correctly resolved
Punch is not re-checked during later movement. BJ then resumes pursuit until
the Super Jump visual cast begins at approximately 21.3 s. This freezes boss
movement, not the target: the BossMod encounter component continually selects
the farthest player until the location-AOE effect. At the modeled effect (the
end of the existing 25.6 s segment), select the actual farthest player and
snapshot their location once. The target must be D3 on the East/SE side, with
no other player within the 0.50 normalized jump radius (10y source radius on
the 20y training scale). The jump lands at that actual snapshot; any later
movement cannot alter it. A failed bait still displays the actual captured
landing and its impact circle. Optional practice hints show the changing bait
circle before the effect. BJ freezes through Apocalyptic Ray,
then resumes pursuit at 6.7 s into the final segment and its finished cone
disappears. CC pursues except for approximate Whirlwind cast holds at
10.4–12.9 s and 18.5–21 s.

The hit event offsets trace to the linked combat timeline; cast-start
offsets, normalized speed/stopping distances, hitbox radii and the grouped
stage boundaries are illustrative, not packet-extracted game values. Segment
checkpoints still use authored initial positions; a continuous run never
moves a boss automatically to the ideal strategy coordinate. Exact spell
casting duration, threat generation, autos, DPS and mitigation percentages
are not simulated.

## Mechanic consequences of actual positions

Plasma Shield no longer clears at stage completion without successful frontal
attacks. In this simplified SEP training damage model, D2/D4 are required to
contribute individually: actual front sector (±60°) and approximate attack
range (0.82 normalized units) must be satisfied. The selected D2/D4 must use
the action button; AI D2/D4 uses the same hit validation. Optional ST/D3 can
contribute once from a valid position, but cannot replace the required
breakers. No complete shield means a wipe for every selected role.

Flarethrower uses a single visible and validated sector (radius 0.9, half angle
π/5). The actual closest player at resolution must be MT. It must intersect
the B tornado circle without intersecting D's ice circle or non-MT player
positions. These sizes are normalized training approximations.

The two ST practice waypoints in second water/lightning and third
water/lightning are adjusted within the same southwest and D-side
assignments: ST approaches CC's northwest side before Plasma Shield, then
the west rim before wind so CC actually follows beneath the ice instead of
being placed there automatically. The strategy requires the shield to face
the DPS group, and requires the ice to lie between CC and the party.
Existing poison colours, timings, pass assignments and player collisions
are retained.

References:
- Existing site SEP guide, sections 1, 3, 4, 7, 8, 10 and 11.
- https://github.com/quisquous/cactbot/blob/main/ui/raidboss/data/05-shb/ultimate/the_epic_of_alexander.txt
  (Photon 262.5, Spin Crusher 272.7; Gavel 356.5, Photon 366.8, Double Rocket
  Punch 374.8, Super Jump 382.1, Apocalyptic Ray 384.4 for 4.4 seconds,
  Whirlwinds 395.0 and 403.1).
- https://github.com/awgil/ffxiv_bossmod/blob/master/BossMod.Ultimate/Shadowbringers/Ultimate/TEA/P2SuperJump.cs
  (current farthest bait continuously updated, circular radius 10);
  [TEAEnums](https://github.com/awgil/ffxiv_bossmod/blob/master/BossMod.Ultimate/Shadowbringers/Ultimate/TEA/TEAEnums.cs)
  (4.0s Punch cast, 3.9s self-targeted Jump visual, no-cast location effect);
  [TEAStates](https://github.com/awgil/ffxiv_bossmod/blob/master/BossMod.Ultimate/Shadowbringers/Ultimate/TEA/TEAStates.cs)
  (Jump effect about 0.4s after visual cast ends). These source descriptions
  support the trainer's dynamic bait and effect-snapshot approximation, not a
  precise packet-derived target lock timestamp.
- https://www.icy-veins.com/ffxiv/the-epic-of-alexander-ultimate-guides-brute-justice-and-cruise-chaser
  (general encounter evidence, not specific SEP party role layout): separate
  tanks, Spin Crusher bait and dodge, frontal Plasma Shield, nearest-player
  Flarethrower, ice line-of-sight and farthest-player Super Jump.
- https://materiaraiding.com/ultimate/tea (additional split-strategy context).
- https://ffxiv.tuufless.com/elemental/tea/02b_bjcc/ (general mechanic facts only;
  its Tollgate strategy is not used here).

## Verification

- `GITHUB_ACTIONS=1 npm run build:all` builds both localizations.
- `CHROME_PATH=... node scripts/workshop/check-p2-tank-pull-browser.mjs` drives
  normal site routes with trusted keyboard events, checks both tanks after the
  prior cutoff, stationary other boss, stopping distance, changed heading,
  speed bounds, and controlled full-timeline regression probes for Spin Crusher
  pull/lock, actual shield misses including selected D2, unsafe Flarethrower,
  Punch lock and legitimate separation after Punch, actual Jump target/location
  snapshot with both wrong-target and nearby-player negatives, post-ray pursuit,
  plus both early wrong and too-late Ice pulls.
- Existing `scripts/workshop/check-p2-3d-browser.mjs` exercises full 2D/3D parity
  across seed/role/third-pass-mode combinations; the bilingual production-path
  test `scripts/workshop/check-p2-pursuit-parity.mjs` compares interval snapshots
  of actual movement, cast state, Punch and Jump results.
