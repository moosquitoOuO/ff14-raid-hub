# FFXIV TEA P4 (Perfect Alexander) Illustrated Mechanic Guide

> **Strategy**: Ziyan / Yuzijiang's Perfect Alexander P4 strategy (Bilibili BV1DD4y1t7LZ)
>
> **For**: All eight roles (MT, ST, H1, H2, D1, D2, D3, D4), progression and review
>
> **Sources**: [Yuzijiang's P4 video](https://www.bilibili.com/video/BV1DD4y1t7LZ/); [mechanic timeline](https://github.com/OverlayPlugin/cactbot/blob/main/ui/raidboss/data/05-shb/ultimate/the_epic_of_alexander.txt) to cross-check resolution order.
> **Version**: concise (2026-12-19)

Read each section's objective and wipe conditions first, then confirm positions with the diagrams and tables.

---

## Navigation and P4 Core Concepts

### P4 Overall Timeline

| Order | Mechanic | Shorthand | Key challenge |
|---|---|---|---|
| Opening | Several auto-attacks | — | MT holds aggro, brings boss toward A |
| 1 | the Final Word + Ordained Motion/Stillness + Optical Sight | Final Word | Light/dark attraction and repulsion, movement-check priority |
| 2 | Fate Projection α + first tankbuster | Alpha | Read clones and cross-laser safe zones |
| 3 | Fate Projection β + second tankbuster | Beta | Six assignments, green orbs, donut |
| 4 | Almighty Judgment (two Exaflare sequences) + Irresistible Grace + third tankbuster | Exaflares | Third-to-first movement and mitigation |
| 5 | Temporal Prison | Enrage | One player per cage; lowest DPS first |

> [!NOTE]
> English uses the official global-client names for mechanics described by Yuzijiang.

The main challenges are opening movement checks, Beta execution and mitigation around Exaflares.

> [!NOTE]
> **Simulator scope**: Solo movement practice. Alpha/Beta do not include their following tankbusters. Exaflares include a chosen single pattern or two randomized rounds, all six fixed orders represented. The third tankbuster between rounds is shown, not drilled. Beta's close/far tethers and five-player stack resolve first, J Jump roughly a second later, then Optical Sight. Forced movement uses actual relative positions, not scripted landing points; move to the edge yourself afterward. AI, timings, distances and tolerances approximate the server. See [Az Learza's JP P4 guide and player observations](https://jp.finalfantasyxiv.com/lodestone/character/24746153/blog/4296537/). The original Yuzijiang video could not be replayed via its public index during review; existing diagrams are retained without claiming frame calibration.

### Three Systems Throughout P4

1. **Ordained Motion/Stillness**: Stop all actions for Stillness; keep acting for Motion. Failure is fatal. The Final Word pair is always opposite, Alpha independently random.
2. **Light/dark attraction and repulsion**: Small light is pulled toward big light; touching is fatal. Small dark is pushed away from big dark; exceeding maximum distance is fatal. If the big anchor dies, its group dies.
3. **Fate Projection (Alpha/Beta)**: P3 Enigma Codex lets you see your own clone: visual effects preview the mechanic, motion previews your forced movement.

> [!TIP]
> **Motion/Stillness takes priority over light/dark positioning**. If a big anchor dies, its entire group dies.

---

## 0. Arena Structure and Waymarks

![Figure 00 | Arena layout and waymarks](00_arena_waymarks.png)

- One central gear and six outer gears.
- Outer ring: A north (12), B east (3), C south (6), D west (9).
- Inner ring: 1 northwest (10:30), 2 northeast (1:30), 3 southeast (4:30), 4 southwest (7:30).

> [!NOTE]
> Waymarks vary; use relative positions. For Beta big dark, stand on B if markers match the video, otherwise on the edge if B is inward.

---

## 1. the Final Word + Motion/Stillness + Optical Sight

**Objective**: Set light/dark positions, pass both movement checks, then handle randomized spreads and 4/4 stacks.

**Wipe conditions**: Big anchor fails movement check, small light touches big light, small dark goes too far away, spread circles overlap.

### 1-0 Sequence

1. Boss casts the Final Word: each of eight players randomly receives one of four statuses for nine seconds.
2. First Motion/Stillness check during countdown, randomly selected.
3. Light/dark resolves when countdown expires; approximately four seconds of forced movement.
4. Second movement check is opposite the first. Prepare during forced movement, follow boss cast.
5. Two Optical Sight checks, eight-player spread and 4/4 stack in random order.

### 1-1 Four Light/Dark Statuses

| Status | Group | Count | Resolution | Fatal condition |
|---|---|---|---|---|
| **Big light** (Contact Regulation Ordained) | Light (orange) | 1 | Stationary | Big light dies → all small lights die |
| **Small light** (Contact Prohibition Ordained) | Light (orange) | 3 | Pulled toward big light for ~4s | Touch big light |
| **Big dark** (Escape Detection Ordained) | Dark (blue-purple) | 1 | Stationary | Big dark dies → all small darks die |
| **Small dark** (Escape Prohibition Ordained) | Dark (blue-purple) | 3 | Pushed away from big dark for ~4s | Too far from big dark |

Light attracts: small lights start far enough away. Dark repels: small darks start close enough.

### 1-2 Positions

![Figure 01 | Final Word: big light at A edge, remaining seven near C](01_final_word_positions.png)

| Assignment | Position |
|---|---|
| Big light | A-side edge |
| Big dark | C center |
| Other six | Just north of C near big dark |

**Why**: Maximum north-south distance prevents small lights from reaching big light in four seconds; small darks stay close to their anchor so repulsion stays within allowed distance. More experienced small lights can start farther south; adjust relative to actual big dark.

### 1-3 Motion/Stillness

![Figure 02 | First movement check: Ordained Stillness](02_final_word_sword1_stillness.png)

| Cast | At resolution | Action |
|---|---|---|
| Ordained Stillness (black-purple sword) | Completely inactive | Esc to deselect, stop all actions |
| Ordained Motion (white sword) | Actively acting | Move continuously or repeatedly jump |

Sheathing, auto-attacking and some party-list actions may count as actions. Standing idle can count as stillness. Successful checks display dodge results.

> [!NOTE]
> Read the cast bar and sword color. Deselect early for Stillness. For Motion, actively move or jump; forced movement alone is not enough.

### 1-4 Movement Checks and Forced Movement

![Figure 03 | Small lights pulled toward big light; small darks pushed away](03_final_word_forced_move_start.png)
![Figure 04 | Forced movement ends](04_final_word_forced_move_end.png)

About three seconds remain after first movement check before light/dark resolution. Use that time to finish positioning. A slightly imperfect position may be recoverable; losing an anchor is not.

| POV | Sequence |
|---|---|
| Big light | Move A edge → Stillness cast → Esc, stop before half cast → finish position in remaining ~3s |
| Small dark | Move slightly inward, Sprint → group north of C → Esc stop for Stillness → get close to big dark after check → read second cast during forced movement, move/jump for Motion → prepare Optical Sight |

Sprint only accelerates voluntary positioning; it does not increase the Forced March distance ([mechanic reference](https://ultistrats.com/guides/tea/)).

### 1-5 Second Motion/Stillness

![Figure 05 | Second movement check: Ordained Motion](05_final_word_sword2_motion.png)

Always opposite the first; prepare during forced movement. Stop for Stillness, actively move or jump for Motion.

### 1-6 Optical Sight

![Figure 06 | Eight-player spread: H1 center, T/H north, DPS south](06_final_word_guidance_spread.png)
![Figure 07 | 4/4 stack: T/H A, DPS C](07_final_word_guidance_stack_4_4.png)

| Check | Position |
|---|---|
| Eight-player spread | H1 center for healing, remaining T/H north, DPS south; spread individually |
| 4/4 stack | T/H at A, DPS at C. If both random stack markers in same group, swap a player so each has one marker and four players |

Two stack targets or eight spread AoEs. Insufficient spread targets can cause repeat targeting; overlapping circles are fatal. With sufficient mitigation, 3/5 and even 2/6 stacks may survive; participate and use party mitigation.

---

## 2. Fate Projection α (Alpha)

**Objective**: Read your clone's punishment and both movement checks; identify glowing safe clone and safe zone.

**Wipe conditions**: Wrong safe zone, failed Motion/Stillness (both independently random), insufficient tankbuster mitigation after Alpha.

### 2-0 What Is Projection?

A pair of arrows connects player and clone. Follow yours or watch from afar. All eight projections show the first sword. After the sentences, only Defamation and the three unmarked projections survive to show the second sword, then all four disappear. If your own projection disappears, watch a surviving one instead ([first-hand observation](https://jp.finalfantasyxiv.com/lodestone/character/3675193/blog/4302240)). Each movement check is identical for all eight players, but the two checks are independent (any of Motion/Motion, Stillness/Stillness, Motion/Stillness, Stillness/Motion).

### 2-1 Four Punishment Effects

![Figure 08 | Alpha clone punishment effects](08_alpha_observation_debuff.png)

| Clone effect | Assignment | Count | Solution |
|---|---|---|---|
| Smaller tracking light beam | Aggravated Assault | 3 | Individual damage, spread slightly |
| Pair of gears | Shared Sentence | 1 | Four-player stack: marked target + three unmarked |
| Huge expanding circle | Defamation | 1 | Isolate in separate safe zone |
| No effect | Unmarked | 3 | Stack with Shared Sentence |

Fewer than four in Shared Sentence can kill teammates or wipe.

### 2-2 Four Northern Clones and Safe Zones

Read: first movement check → your clone effect (Defamation near A, others near C) → second movement check → which central northern clone glows gold (11 o'clock = SE, 1 o'clock = SW).

![Figure 09 | Safe clone at 11 o'clock glows golden wings](09_alpha_11h_safe_clone.png)

Four clones near A, three cast Sacrament cross lasers. Outer two always cast, exactly one inner clone casts. Glowing golden wings identify the safe clone. Its front and diagonally opposite area are safe.

| Safe clone | Defamation | Other seven |
|---|---|---|
| 11 o'clock | In front on A side | Southeast pentagon right of C |
| 1 o'clock | In front on A side | Southwest pentagon left of C |

Near A or C, look for the side not covered by laser.

### 2-3 Resolution Order and Positions

![Figure 10 | First Alpha movement check](10_alpha_first_sword.png)
![Figure 11 | 11 o'clock safe clone, seven players southeast pentagon](11_alpha_11h_safe_SE_pentagon.png)

First Motion/Stillness → punishments → second Motion/Stillness **simultaneous with Sacrament**. Stay in laser-safe area after punishment, move/jump inside it for Motion.

Seven players facing center: three Aggravated Assaults spread slightly on left; Shared Sentence plus three unmarked stack on right. Defamation alone at the center of A-side safe clone's front safe area, not the edge ([original video at 8:10](https://www.bilibili.com/video/BV1DD4y1t7LZ/?t=490)).

> [!NOTE]
> Yuzijiang uses Assaults left/stack right facing center. JP Raid Dictionary or some TC PF may reverse (stack west, Assaults east); follow party macro.

Defamation isolates because its huge area would hit everyone in the C-side pentagon.

![Figure 12 | Sacrament and punishments resolve](12_alpha_cross_lasers.png)
![Figure 13 | Right-side safe clone at 1 o'clock](13_alpha_1h_safe_clone.png)
![Figure 14 | 1 o'clock safe clone, southwest pentagon](14_alpha_1h_safe_SW_pentagon.png)

### 2-4 Player POV Examples

- Unmarked: remember first Motion → near C → second Motion → southeast not covered, stack right of that area → jump in place when boss rises.
- Defamation: remember first movement check → near A → safe zone in front of glowing clone → remember second check.

### 2-5 First Tankbuster (Ordained Capital Punishment → Ordained Punishment)

All three tankbusters are the same two-part sequence: three consecutive shareable AoE tankbuster hits (**Ordained Capital Punishment**), then single-target **Ordained Punishment** applying vulnerability.
- First after Alpha: both tanks overlap and heavily mitigate Capital Punishment; others stay away. ST provokes during Ordained Punishment cast and takes it alone.
- Both later tankbusters use solo tank invulnerability for the entire two-part sequence: ST after Beta, MT after first Exaflares.

---

## 3. Fate Projection β (Beta)

**Objective**: Identify your assignment, remember green-orb and donut locations, handle stack/spread and donut after forced movement.

**Wipe conditions**: Incorrect role/start, poor small-dark angle relative to big dark, spread overlap, entering a circle-AoE clone's center.

### 3-1 Light/Dark Statuses and Six Assignments

![Figure 15 | Beta clones and tethers](15_beta_observation_tethers.png)

Same four light/dark statuses as Final Word. There is one close and one far tether pair, each connecting a small light and small dark.
- Close tether: glowing green, red when pulled tight; green status icon with inward arrows (►◄). Get close.
- Far tether: silver-blue double spiral; blue status icon with outward arrows (◄►). Separate.

| Clone | Assignment | Confirm |
|---|---|---|
| Stationary at edge | Big light or big dark | Orange = light, blue-purple = dark |
| Moves with light effect above head | Small light | Same start regardless of tether |
| Moves without light | Small dark | Green = close, silver-blue spiral = far, no tether = untethered |

### 3-2 Before Forced Movement

![Figure 18 | Before forced movement: big light A, big dark B, small lights near 2 o'clock](18_beta_start_positions.png)

| Assignment | Position |
|---|---|
| Big light | A-side edge |
| Big dark | B, at edge if B inward |
| Small light (any tether) | Upper-left of big dark, near 2 o'clock |
| Small dark close | With three small lights, upper-left |
| Small dark far | Lower-left of big dark, around 3 o'clock |
| Small dark untethered | Directly left of and close to big dark |

**Why**: Dark pushes outward. Upper-left close dark pushed to A joins three small lights pulled to A, resolves close tether and makes five-player stack. Untethered dark pushed to D, far dark to C away from A to resolve far tether. Adjust relative to the actual big dark; poor angle can cause fatal attack overlap.

### 3-3 After Forced Movement

![Figure 19 | After forced movement: five at A, one each B/C/D](19_beta_after_forced_move.png)

Once boss rises, small lights and close small dark move to A; untethered small dark D; far small dark C. Move to edge yourself after forced movement; tethers resolve.
Five at A (big light, three small lights, close small dark) share stack centered on actual untethered small light (Shared Sentence target). Other three stay outside. Big dark B, far dark C, untethered dark D each bait **J Jump**: each clone selects its farthest player; bad baiting can cause duplicate jump targets and alter donut landing positions.

### 3-4 A Clone's Green Orbs

![Figure 16 | Two large green orbs = 4/4 stacks](16_beta_two_big_green_orbs_4_4.png)
![Figure 17 | Many small green orbs = eight spreads](17_beta_many_small_green_orbs_spread.png)

Two large orbs = 4/4 stacks; many small orbs = spread.

### 3-5 Stack or Spread

![Figure 20 | 4/4 stack: light A, dark C](20_beta_4_4_stack.png)
![Figure 21 | Eight spreads: H1 center](21_beta_8man_spread.png)

After five-player stack and jumps:
- 4/4: Stack on the actual big light/dark positions, join other three of your group, never take both circles. Diagram light A, dark C.
- Spread slightly inward, leave center for healer. Site practice fixes H1 center; original flexible, not enforced by game.
- Earlier damage is significant; heal from center before resolving and leave it free during spreads.

### 3-6 Donut and Point-Blank AoEs

![Figure 22 | Donut at C, B and D point-blank](22_beta_donut_at_C.png)
![Figure 23 | Donut at B, C and D point-blank](23_beta_donut_at_B.png)

During projection, one B/C/D clone casts donut, two point-blank circles. Under donut clone is safe; others dangerous. Sprint underneath after stack/spread.

![Figure 24 | All enter donut at C](24_beta_donut_safe_C_final.png)

### 3-7 Three Projection Reads

1. Identify assignment using your clone and table 3-1; take starting position.
2. Read A clone: two large green orbs = 4/4, many small = spread.
3. Read B/C/D: remember which clone casts donut.

### 3-8 Second Tankbuster (Ordained Capital Punishment → Ordained Punishment)

ST toward A, invulnerability when boss glows to solo full two-part sequence. Then finish tank stance and aggro swap.

---

## 4. Almighty Judgment (Third-to-First Exaflares, Irresistible Grace, Third Tankbuster)

**Objective**: Read first two waves, determine third, start third and cross straight into first after it explodes.

**Wipe conditions**: Wrong initial position, late/diagonal move clipping adjacent circles; inadequate Irresistible Grace mitigation or missing players; MT misses invulnerability.

### 4-0 How Exaflares Work

Three fixed area combinations in randomized order. Simulator reconstructs 25 circle centers (9/8/8), not three rectangular columns. [Fixed region diagram 1](https://ffxiv.tuufless.com/images/ultimates/tea/04/exatrine_01.jpg), [diagram 2](https://ffxiv.tuufless.com/images/ultimates/tea/04/exatrine_02.jpg), [diagram 3](https://ffxiv.tuufless.com/images/ultimates/tea/04/exatrine_03.jpg). Yellow → blue → purple are illustrative simulator colors, not game colors to memorize.
Watch actual highlighted circles, not left/middle/right columns. Pattern B upper-right shares wave with left. Exploded regions become safe.

### 4-1 Third-to-First Rule

Start in third-wave area; when first wave explodes, move immediately in a **straight line** into it. Remain safe as waves two and three resolve. Never move diagonally; risk clipping adjacent circles and leaving arena.

### 4-2 Three C-Side Gears and Upper-Right B-Side Gear

![Figure 25 | Lower-left, C-side middle and lower-right watch points; upper-right near B. Center is Irresistible Grace stack, not middle Exaflare starting point.](25_exatrines_watch_points.svg)

Middle means the middle gear on C side, not arena center. Observe lower-left, lower-middle and lower-right from C; upper-right is adjacent to lower-right toward B. Follow actual telegraph boundaries. [Original video at 16:45–17:50](https://www.bilibili.com/video/BV1DD4y1t7LZ/?t=1005)

### 4-3 Six Wave Orders

| C-side telegraph order | Start → destination after first explosion |
|---|---|
| Left → Right → Middle | C-side middle → Lower-left |
| Right → Left → Middle | C-side middle → Lower-right |
| Left → Middle → Right (123) | Lower-right → Upper-right near B |
| Right → Middle → Left (321) | Upper-right near B → Lower-right |
| Middle → Right → Left | Lower-left → C-side middle |
| Middle → Left → Right | Lower-right → C-side middle |

For 123/321, upper-right and C-side lower-left share a wave. Cross straight between lower-right and upper-right, no need to traverse arena. Move after first detonation, return center only after all three for Irresistible Grace.

### 4-4 Irresistible Grace and Third Tankbuster

![Figure 32 | Irresistible Grace: purple triangle and eight-player center stack](32_exatrines_zhulian_stack.png)
![Figure 33 | Third tankbuster: MT solos with invulnerability](33_exatrines_tankbuster.png)

Boss casts Irresistible Grace during Exaflares: huge AoE on random player. After three waves, all eight stack center and mitigate. After first Exaflares, MT invulnerably solos Ordained Capital Punishment → Ordained Punishment. Second Exaflares follows same rules, then another Irresistible Grace.

---

## 5. Temporal Prison (Enrage)

**Objective**: Seven cages fall in sequence, exactly one player each, lowest DPS first.

**Wipe conditions**: Empty cage on landing; two players in one cage leaving another empty.

![Figure 34 | Seven outer cages appear](34_prison_cages_appear.png)
![Figure 35 | Players enter as cages fall](35_prison_entry_in_progress.png)
![Figure 36 | Seven locked cages with one player each; D2 near center, inside the arena](36_prison_all_locked.png)

### 5-1 Cage Positions

After second Exaflares seven cages fall clockwise from between A and B. Imprisoned players are in stasis and cannot act.

| Cage | Clock position | Waymark |
|---|---|---|
| 1 | 1:30 | 2 |
| 2 | 3:00 | B |
| 3 | 4:30 | 3 |
| 4 | 6:00 | C |
| 5 | 7:30 | 4 |
| 6 | 9:00 | D |
| 7 | 10:30 | 1 |

No cage at A north or center.

### 5-2 Entry and Priority

Enter from lowest to highest DPS so strongest damage dealer remains free. Yellow circular telegraph appears before cage falls; enter assigned position early, do not double up or leave any empty.
Sample order, adjust by actual damage: H1 → H2 → ST → MT → D3 → D4 → D1; D2 stays near the center of the arena, outside all cages (the simulator suggests just north of center). A short time remains for DoTs; normal DPS with no P4 deaths should clear before enrage.

---

## Common Wipe Conditions

| Mechanic | Wipe conditions |
|---|---|
| Final Word | Small light touches anchor, small dark too far, big anchor fails movement check, spread overlap |
| Alpha | Wrong safe zone, wrong motion/stillness, insufficient tankbuster mitigation or missed provoke |
| Beta | Wrong assignment/angle, spread overlap, wrong clone, ST misses invulnerability |
| Exaflares | Wrong start, late or diagonal movement, inadequate stack mitigation or missing players, MT misses invulnerability |
| Prison | Empty cage |

---

## 6. P4 Quick Reference

| Mechanic | Read | Action |
|---|---|---|
| Final Word light/dark | Status | Big light A edge, big dark C center, remaining six north of C |
| Movement | Purple-black or white sword | Stillness: deselect/stop; Motion: move/jump |
| Optical Sight | Spread/stack | H1 center, T/H north DPS south; or A T/H C DPS 4/4, swap if both markers one group |
| Alpha | Clone, movement checks, safe clone | Defamation A-side front; others opposite pentagon, Assaults left, stack right facing center |
| First tankbuster | Capital Punishment → Punishment | Both tanks overlap heavy mitigation; ST provokes for second cast |
| Beta projection | Clone, status, tethers, orbs, donut | Big light A, big dark B, small lights and close dark upper-left, far dark lower-left, untethered dark directly left |
| Beta execution | After forced movement | A five-player stack → B/C/D J Jump → 4/4 light A dark C or spread → Sprint under donut |
| Second tankbuster | Capital Punishment → Punishment | ST invulns full sequence when boss glows |
| Exaflares | First/second telegraphs | Third to first, straight |
| Irresistible Grace | Purple triangle marker | All eight center stack |
| Third tankbuster | Capital Punishment → Punishment | MT invulns full sequence |
| Temporal Prison | Cages fall clockwise | Lowest DPS first, one per cage, highest DPS stays near center, inside the arena and outside the cages |
