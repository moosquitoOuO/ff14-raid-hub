# The Epic of Alexander (Ultimate) – P2 Modified SEP Guide (v8-chakram-fix)

> **Strategy**: Modified SEP, DPS finds TH, common in TC party finder (13 segments, four Nisi passes, three water/lightning stacks).
> **Roles**: All eight; progression or three-minute review before entering.
> **Source**: Video BV1Hd4y1S7yg, detailed TEA P2 Modified SEP guide by 鱼子酱ww (Caviar).
> **TC variant**: [DPS finds TH recruitment terminology](https://forum.gamer.com.tw/C.php?bsn=17608&snA=30845). The original Caviar video uses mainland Chinese PF; agree on pass three and third lightning stack with your team.
> **Version**: v8-chakram-fix (2026-12-20); source footage 3:30–4:07 and 9:03–9:24 established that **chakrams are opposite at 180°, not a 90° angle/cross/X**, and **second Nisi pass may begin after Enumeration resolves**. Other mechanics follow v7-final.

---

> [!NOTE]
> **Simulator scope**: Practice positions, Nisi handoffs, stacks and four color-matched Gavel pairs; casts resolve automatically. Chakrams and Optical Sight resolve separately, bait at wall then return. Arena scale, Nisi timers and expiration between phases, teammate paths, snapshots, shield-break and mitigation inputs are training approximations.
> **Timeline cross-check**: [cactbot combat timeline](https://github.com/quisquous/cactbot/blob/main/ui/raidboss/data/05-shb/ultimate/the_epic_of_alexander.txt) (chakram 256.2, Optical Sight 260.6, Photon 262.5, Spin Crusher 272.7, three water/lightning at 277.3/306.7/336.2, Propeller Wind 354.5, Gavel 356.5). Thirteen training segments approximate these events: chakrams about 15s after Judgment Nisi, Optical Sight 4.4s later, first water/lightning extended to 6s, 8s second pass and 6s second water after Enumeration, about 25.6s for tankbuster/Super Jump after Gavel, finishing shortened to 22s. Individual clocks differ from server timings; full practice preserves positions, only segment jumps preset them. Tank dragging is approximated; orange zones, tornadoes and Nisi contact are continuously checked; actual enmity, DPS, healing, mitigation percentages and kill checks are not recreated. The [original video](https://www.bilibili.com/video/BV1Hd4y1S7yg) could not be reopened frame-by-frame in this audit.

## 1. Core Rules

### 1. Waymarks and roles

Up north, down south, left west, right east. **A north, B east, C south, D west**. Use direction rather than number.

| Marker | Direction | P2 use |
|---|---|---|
| **A** | North 12:00 | Orientation; MT returns for second pass; D1 flare bait reference |
| **B** | East 3:00 | Second and third water stacks; MT burns tornado |
| **C** | South 6:00 | Orientation; ST positions Cruise Chaser |
| **D** | West 9:00 | First water tornado/ice; Gavel lineup; tanks stack |
| **4 / 3** | Inside B, slightly north/south | Between 3 and 4 for second water |

- Marker **1** is absent, **2** east inside; neither is used here.
- **TN/TH**: MT tanks Brute Justice, ST tanks Cruise Chaser, H1 and H2.
- **DPS**: D1/D2 melee, D3 physical ranged, D4 caster.
- **D2** only joins water/lightning if marked lightning the first time.

### 2. Four Nisi colors and vaccines

Opening Judgment Nisi randomly gives either **four DPS or four TH** one color each for **36 seconds** (status display begins counting down from 35s). Roles and colors are random. Green is **δ**, purple **γ**, not alphabetical order; recognize the overhead colors quickly.

| Color | Letter | Gavel lineup north of D ice (south to north, bottom to top) |
|---|---|---|
| **Blue** | α | **Row 1** (closest to ice) |
| **Orange** | β | **Row 2** |
| **Green** | δ | **Row 3** |
| **Purple** | γ | **Row 4** (northernmost) |

> [!TIP]
> **Essential Nisi rules (entire phase)**
>
> - Holder touches non-holder = Nisi passed (receiver gains 36s; **holder retains their own remaining time until expiration**, and must still avoid other colors).
> - Different Nisi colors touching = both die and party wipes.
> - Same colors touching = safe; used during Gavel.
> - Outside pass windows, do not touch teammates without Nisi.
> - Photon sets HP to 1; shields prevent Nisi damage-over-time deaths.

- **Vaccine** (Final Judgment: Decree Nisi): Verdict in segment 7 gives one of four colors to each DPS and TH. Death removes it and causes Gavel failure.
- **Gavel**: All eight must have Nisi matching their Final Judgment color.
- **All four passes**: First (segment 3 fixed pairs) → second (segment 6 based on Enumeration) → third (segment 9 color match) → fourth (segment 11 Gavel same-color pairs). **First two transfer between the same role groups in alternating directions**, first to receivers, second back to originally marked group.

### 3. Water and lightning stacks

Three rounds (segments 4, 7, 10).

| | **Water stack (blue)** | **Lightning stack (purple)** |
|---|---|---|
| Marker | One healer | One DPS |
| Players | 3–4 (fewer than 3 lethal) | Exactly 2 (1 or 3+ lethal) |
| After resolution | Carrier gets Water Resistance Down; water tornado appears underfoot; one participant inherits | Carrier gets Lightning Resistance Down; other participant inherits |
| Restriction | Water Resistance Down cannot take water again | Lightning Resistance Down cannot take lightning again |

> [!NOTE]
> **Practical tips**
>
> - Use a small triangle within water circle, not the same point (different Nisi colors collide).
> - Marked player stands between others so all are in radius.
> - Tornado contact causes heavy damage and knockback; leave immediately.
> - **Mitigation:** Full HP can survive correctly shared stacks in the current version, but shield and mitigate water during progression to prevent low HP/Nisi ticks killing anyone.

---

> [!TIP]
> **Three-step decision rule:** Read cast/telegraph → read your own status, overhead effect and party list → move to assigned position and perform assigned action.

---

## 2. Thirteen segments

> Each section includes the main task, why it works, what to look for and how to respond, common wipe conditions, and a diagram.

### Stage 1: Opening clock spots

> **Task**: Tanks bring both bosses center; eight players spread evenly on inner circle.

**Why**: Chakram safety and Nisi assignment depend on initial clock spots. Starting misaligned disrupts later mechanics.

| See | Interpret | Do |
|---|---|---|
| Bosses become targetable | One tank per boss | MT takes **Brute Justice**, ST **Cruise Chaser**, move center |
| Small inner circle | Eight evenly separated spots | Clockwise **MT N → D1 NE → H2 E → D4 SE → ST S → D2 SW → H1 W → D3 NW** |
| Brute Justice casts Judgment Nisi | First four Nisi assigned to DPS or TH | Keep distance, avoid touching |

- Watch both bosses' HP throughout: killing one first starts the other's enrage.

> [!WARNING]
> **Wipe condition:** Too-close positioning when Nisi first appears causes mixed-color collisions or accidental passes.

![Figure 01 | Waymarks, opening clock spots and Nisi colors](images/fig01_opening.png)

---

### Stage 2: Chakram, Optical Sight, Photon

> **Task**: Go clockwise spots to wall to avoid chakrams, then retreat along same route for Optical Sight; healers shield after Photon.

**Why**: The two chakrams always spawn **180° opposite** and charge along **one straight line** through middle, never at 90°. Optical Sight leaves lethal AoEs at the wall positions about eight seconds later. Move out for chakrams, then retreat in for Optical Sight.

| See | Interpret | Do |
|---|---|---|
| Link-up resolves; **two opposite chakrams** outside | Mentally connect both visible chakrams along a single line through center; two safe 90° sectors, four people each | Follow your clock position to safe sector at wall |
| On chakram line (2 players for each of 4 axes) | Going straight out would hit line | Follow 45° arc along wall into adjacent safe sector, yield to teammates |
| Chakram dash/Optical Sight cast resolves | Wall AoE soon becomes lethal | Return along same path to inner clock spots, away from the dash path |
| Photon | Everyone HP = 1, Nisi ticks | Healers shield; others hold positions |

| Chakram axis (Figure 02) | Danger line | Safe sectors, four each | Players who arc 45° |
|---|---|---|---|
| **E↔W** (original 3:34–4:07) | Horizontal | North: D3/MT/D1/H2<br>South: D4/ST/D2/H1 | H1 W→SW, H2 E→NE |
| **S↔N** | Vertical | West: D2/H1/D3/MT<br>East: D1/H2/D4/ST | MT N→NW, ST S→SE |
| **NW↔SE** | Diagonal | NE: MT/D1/H2/D4<br>SW: ST/D2/H1/D3 | D3 NW→W, D4 SE→E |
| **NE↔SW** | Diagonal | NW: H1/D3/MT/D1<br>SE: H2/D4/ST/D2 | D1 NE→N, D2 SW→S |

> [!NOTE]
> **Tip:** Sight the two chakram bodies outside the arena and mentally connect them, then identify your side of that line. There is no floor prediction line in the fight; the colored bands and safe sectors in Figure 02 are illustrations only. Stay in your safe sector even when returning to inner circle. Original footage 3:34–4:07 shows E/W axis, H1 SW and H2 NE; remaining players spread into the two groups of four. Rotate the rule for other axes.

> [!WARNING]
> **Wipe conditions:** Standing in the chakram dash path, staying at the wall after Optical Sight locks, treating chakrams as a cross/X instead of one line, or sharing space and colliding with other Nisi colors on retreat.

![Figure 02 | Chakram avoidance (opposite pairs, four axes) and Optical Sight retreat](images/fig02_chakram-tc.svg)

---

### Stage 3: First Nisi pass and Spin Crusher

> **Task**: After Photon, pass Nisi in four fixed pairs. ST goes behind Cruise Chaser to D2.

**Why**: Gavel requires all eight specific colors. First two passes use controlled partners, not random contacts. Spin Crusher knocks back players in its frontal cone; ST faces Cruise Chaser outward and moves to its rear after cast begins.

| See | Interpret | Do |
|---|---|---|
| Photon resolves; Nisi colors overhead | Holders pass Nisi | D1 → MT (CCW north), D3 → H1 (CCW west), D4 → H2 (CCW east) |
| ST has moved Cruise Chaser C, facing south | Spin Crusher follows | ST holds position until cast |
| **Spin Crusher** | Facing locks; front cone knocks back | ST crosses to Cruise Chaser's rear (north of C), touches D2, then southwest |

- Pairing is identical whether initial Nisi goes to DPS or TH. D2 waits behind Cruise Chaser, outside its front; move away from upcoming water and lightning.

> [!WARNING]
> **Wipe conditions:** Standing in Cruise Chaser's south-facing cone, missing a pass or clipping a different Nisi color.

![Figure 03 | First Nisi pass (fixed four pairs) and Spin Crusher](images/fig03_pass1-tc.svg)

---

### Stage 4: First water/lightning stacks

> **Task**: Water healer and non-lightning D1/D3/D4 west at D; unmarked healer and lightning DPS slightly right of center.

**Why**: Water damage decreases with participants (3–4), lightning increases and must have exactly two. Use statuses to split.

| Your status | Interpret | Do |
|---|---|---|
| Healer marked water | Water healer | D west |
| DPS marked lightning | Lightning DPS | Slightly right of center with unmarked healer; exactly two |
| Unmarked healer | Shares lightning | Slightly right of center, with lightning DPS |
| D1/D3/D4 unmarked | Share water | D, small triangle (3; 4 if lightning D2) |
| D2 unmarked | No stack | Behind Cruise Chaser, inner south |

- **MT** waits for teammates to clear after first pass, then pulls Brute Justice between A/D (NW), standing north of it. Avoid clipping other Nisi holders. **ST** keeps Cruise Chaser C and stands SW.
- **Result**: Tornado 1 at D. Water healer gets Water Resistance Down; one DPS inherits water. Lightning DPS gets Lightning Resistance Down; the other healer inherits lightning.

> [!WARNING]
> **Wipe conditions:** Fewer than 3 water or not exactly 2 lightning; mixed-color Nisi overlapping within water circle.

![Figure 04 | First stacks: water D, lightning slightly right of mid](images/fig04_wt1-tc.svg)

---

### Stage 5: Missile Command

> **Task**: Four players hold midline. D3/D4 bait yellow circles then landmines, then fill northern/southern Enumeration groups exactly to three. Ice-marked tank freezes D tornado.

**Why**: Enumeration needs exactly three each, so four hold fixed positions and two fill groups. Ice must freeze the D water tornado because segment 11 requires ice to block Propeller Wind.

| See | Interpret | Do |
|---|---|---|
| Brute Justice casts **Missile Command** | Two farthest marked; yellow circles become lethal orange zones | D3 near 4 o'clock between B/C, D4 near C. Others do not steal bait |
| Mines lock ~2s later | New two farthest targets, mines appear at sampled feet | D3/D4 move closer together away from yellow AoEs; run north to Enumeration after lock |
| Two DPS marked large yellow circles | Two separate circles, exactly three each | Follow fill table below |
| MT or ST marked **Earth Missile (ice)** | Place beside D tornado to freeze it | MT northwest of tornado; ST southwest. Do not step into tornado; keep away from center |

**Fixed midline north-to-south**: D1+H1 upper, H2+D2 lower. Site convention uses H1 upper/H2 lower for stages 5–7 regardless of which healer had water. They share second lightning in place; water moves east.

> [Modified SEP original §2.1](https://bbs.tggfl.com/topic/25/sep%E6%94%B9-%E4%BA%9A%E5%8E%86%E5%B1%B1%E5%A4%A7%E7%BB%9D%E5%A2%83%E6%88%98p2-separe%E5%BC%8F%E4%BC%98%E5%8C%96%E6%94%BB%E7%95%A5) instead places water healer upper, unmarked healer lower. Both need three in each circle; do not mix the site's fixed assignments with the original flex.

**Fill table**

| Marked | D3 | D4 |
|---|---|---|
| Normally | Upper | Lower |
| **D1+D3 or D2+D4** | Lower | Upper |

- Only one marked player per group; swap if both markers would overlap. D3/D4 crossing with Nisi is especially risky: D4 moves up first, then D3 down.
- Tank not marked ice: MT north of Brute Justice; ST southwest of Cruise Chaser.

> [!WARNING]
> **Wipe conditions:** Not exactly three in each circle or overlap between them; ice misses D tornado; stepping into orange lethal zones or tornado.

![Figure 05 | Missile Command (yellow circles, mines, Enumeration, ice)](images/fig05_missiles-tc.svg)

> Diagram shows yellow circles, then mine lock, then group fill. Do not move north before second lock-on.

---

### Stage 6: Second Nisi pass and mine clearing

> **Task**: ST uses full mitigation and Sprint, clears both mines, then finds D2. Other three pairs exchange Nisi.

**Why**: Uncleared mines damage the whole party; stepping on them inflicts heavy damage, so ST alone uses full mitigation. Our version has ST actively find D2 afterward; [Modified SEP original §2.3](https://bbs.tggfl.com/topic/25/sep%E6%94%B9-%E4%BA%9A%E5%8E%86%E5%B1%B1%E5%A4%A7%E7%BB%9D%E5%A2%83%E6%88%98p2-separe%E5%BC%8F%E4%BC%98%E5%8C%96%E6%94%BB%E7%95%A5) has ST wait near the last mine for D2. Both rely on same-color contact. Agree on movement beforehand.

| See | Interpret | Do |
|---|---|---|
| Enumeration resolves | Start second pass **immediately**, before ice finishes expanding; ice will freeze tornado during pass | Exchange with partners below |
| Two purple mines in SE beside orange zones | ST assignment | ST full mitigation + Sprint, avoid orange zones and clear both, then south to D2. Others avoid blast radii |

| Pair | Movement |
|---|---|
| **MT ↔ D1** | MT near A; D1 finds MT |
| **H1 ↔ Upper fill DPS** | D3/D4 who was upper finds H1 |
| **H2 ↔ Lower fill DPS** | D4/D3 who was lower finds H2 |
| **ST ↔ D2** | D2 waits south for ST |

- Ice expands during Nisi pass, freezing D tornado into a harmless ice block.

> [!WARNING]
> **Wipe conditions:** ST clears without mitigation or misses a mine; orange zone collision; missed pass or wrong healer.

![Figure 06 | Second Nisi pass and ST clears both southeast mines](images/fig06_pass2_mines-tc.svg)

---

### Stage 7: Second water/lightning stacks and Verdict

> **Task**: Both healers stay center for lightning; D1/D3/D4 form water triangle at B. Everyone receives vaccine.

**Why**: Healers now comprise one lightning and one Water Resistance Down. The latter cannot share water, so healers share two-person lightning and three DPS share water.

| See | Interpret | Do |
|---|---|---|
| Healer has lightning/Water Resistance Down | Heal pair makes exact two | H1/H2 stay in place, within lightning circle |
| D1/D3/D4 (no Water Resistance Down) | Three water participants | B, between 3/4, small triangle |
| D2 | Avoid stacks | Near Cruise Chaser (southwest) |
| Brute Justice casts **Verdict** | Everyone receives Final Judgment color (double exclamation icon) | No one may die afterward |

- MT pulls Brute Justice between A/B, stands NE edge. ST keeps Cruise Chaser SW, may pull slightly west.
- **Result**: Tornado 2 at B. Lightning and water transfer to next players.

> [!NOTE]
> **Tip:** If Brute Justice is too close to tornado, MT can pull slightly farther out within one GCD after resolution.

> [!WARNING]
> **Wipe conditions:** D1/D3/D4 overlap at B; extra players share healers' lightning; any death removes vaccine and causes Gavel failure.

![Figure 07 | Second stacks and Verdict](images/fig07_wt2_verdict-tc.svg)

---

### Stage 8: Flarethrower and Plasma Shield

> **Task**: MT enters BJ hitbox and baits east to destroy B tornado. D1 avoids stealing bait. Break Cruise Chaser shield within three GCDs.

**Why**: Flarethrower targets **nearest player**, destroys water tornadoes but can also destroy D ice and hit teammates. MT must be closest and aim toward B.

| See | Interpret | Do |
|---|---|---|
| Brute Justice casts **Flarethrower** | Closest player bait | MT east inside hitbox, aim toward east without stepping into tornado, then return above H1 |
| D1 near BJ | Could steal bait toward west, hitting party/ice | D1 just south of A, outside hitbox (exact spot flexible) |
| Blue **Plasma Shield** on Cruise Chaser front | Enrage if unbroken after ~3 GCDs | D2/D4 must hit; ST/D3 can assist; progression save minor burst on all four |

- ST positions Cruise Chaser southern side (north of C) facing NW toward A/D. DPS line west: D1 just south A, D3 NW, D4 west-middle between ice and H1, D2 SW. H1/H2 hold mid.

> [!WARNING]
> **Wipe conditions:** D1 steals bait; fire hits party or D ice; fire misses B tornado; shield unbroken within three GCDs.

![Figure 08 | Flarethrower bait and Plasma Shield target swap](images/fig08_flame_shield-tc.svg)

---

### Stage 9: Third Nisi pass

**Default TC PF: DPS finds TH.** MT/ST/H1/H2 (TH/TN) wait; all four DPS move. Role decides movement; Nisi status decides who receives it.

| At start of third pass | DPS | TH |
|---|---|---|
| TH has Nisi, DPS does not | Find TH holding Nisi matching your vaccine; receive it | Stay and pass |
| DPS has Nisi, TH does not | Find TH whose vaccine matches your Nisi; pass to them | Stay and receive matching Nisi |

**Why TH wait:** Tanks do not drag bosses through party, healers stay put, and DPS need not decide who moves first. Nisi-carrying DPS avoid each other; use separate paths, do not cut through mid, move apart after contact. Third pass and next stacks are separate: finish passing before moving to stacks.

**Alternative: Vaccine finds Nisi.** Nisi holders stay; non-holders move regardless of role. Identical when TH holds Nisi; when DPS holds, TH moves. Never mix variants.

> [!WARNING]
> **Wipe conditions:** Both partners move and circle each other/clip wrong color; wrong or missed Nisi pass.

---

### Stage 10: Third water/lightning stacks

> **Task**: Lightning healer + water-vulnerable DPS share east of ice. Lightning-vulnerable healer + other two DPS share water east near B.

**Why**: Taking the same element with its Resistance Down is lethal, so use statuses.

> [!TIP]
> **From west to east:** ST positions Cruise Chaser below D ice along wall | Ice east side: two-person lightning (lightning healer + water-vulnerable DPS) | B: three-person water triangle (lightning-vulnerable healer + water DPS + unmarked DPS). MT/D2 avoid circles.

| Your status | Interpret | Do |
|---|---|---|
| Healer marked lightning | Lightning group | East of D ice |
| D1/D3/D4 Water Resistance Down | Lightning partner | East of D ice with healer |
| Healer Lightning Resistance Down | Water group | East B/3/4 |
| D1/D3/D4 marked water or unmarked | Water group | Eastern triangle, 3 total |
| D2 | Avoid both | South-center |

- **ST** drags Cruise Chaser along wall just south of D ice; **MT** stays north/NW. Our version uses lightning healer + water-vulnerable DPS for third lightning, some parties use ST instead; independent of third-pass variant. Water stack is on right, away from party; leave tornado 3 immediately.

> [!WARNING]
> **Wipe conditions:** Taking water with Water Resistance Down or lightning with Lightning Resistance Down; water participants overlap or lightning not exactly two.

---

### Stage 11: Gavel lineup, Propeller Wind, Gavel

> **Task**: Four holders line up north of D ice, south-to-north blue → orange → green → purple. Non-holders find matching colors and tightly pair. Hide behind ice.

**Why**: Propeller Wind inflicts confusion and makes players instantly kill the closest teammate. **Only ice blocks line of sight.** Gavel requires each player to have matching Final Judgment and Nisi colors, so holders establish a line first and non-holders pair after.

| See | Interpret | Do |
|---|---|---|
| Third water resolves | Four holders line up first; non-holders wait | Non-holders except ST stay away from tornado |
| You have Nisi overhead | You line up | North of D ice, S→N: row 1 blue α (closest ice), 2 orange β, 3 green δ, 4 purple γ (northernmost) |
| Nisi holders positioned | Non-holders need matching Nisi | Find matching vaccine color and stand tightly beside them; avoid other rows |
| Cruise Chaser casts **Propeller Wind** | Ice must block line of sight | ST returns to their color row (if ST is holder, partner waits in row); all eight north behind ice |
| Before Gavel resolves | Nisi timers may expire | Stay tightly together |

- If ST needs upper row, go around lower different colors via mid-side, not straight through.
- Trainer checks ice obstruction when Propeller Wind resolves, then lineup and Nisi match two seconds later. Grid, distance and pass snapshots are practice approximations.

> [!WARNING]
> **Wipe conditions:** Wrong order (blue orange green purple α β δ γ); not tight enough so Nisi expires; mixed-color collision; getting confused outside ice protection and killing teammates.

<a id="fig-10"></a>
![Figure 10 | Stage 11 Gavel lineup (left) and stages 12–13 finish (right)](images/fig10_final_endgame-tc.svg)

> Original diagram terminology for water tornado differs slightly between Chinese clients; the mechanic and positions are the same.

---

### Stage 12: Double Rocket Punch and Super Jump

> **Task**: After Nisi disappears, both tanks overlap slightly south of D and mitigate shared buster. D3 alone goes southeast for Super Jump bait.

**Why**: Double Rocket Punch is shared by two tanks with mitigation. Super Jump targets **farthest player** and knocks back/stuns nearby players, so D3 baits alone.

*Diagram: [right half of Figure 10 above](#fig-10).*

| See | Interpret | Do |
|---|---|---|
| Gavel passes, Nisi/vaccines disappear | Contact restriction gone | MT/ST overlap slightly south of D; others gather behind BJ northwest edge |
| **Double Rocket Punch** | Shared tankbuster | MT/ST mitigate; healers restore tanks after Photon |
| During Double Rocket Punch cast | Prepare next Super Jump | D3 alone SE near B/3; BJ jumps to that player |

> [!WARNING]
> **Wipe conditions:** Tanks fail mitigation/overlap; D3 not farthest, jump hits NW group.

---

### Stage 13: Apocalyptic Ray and simultaneous kill

> **Task**: After Super Jump lands, D3 steps aside. Other seven hug northwest wall; balance and kill both bosses together.

**Why**: Apocalyptic Ray targets the farthest player with a large cone. Seven stay by the wall outside the cone.

*Diagram: [right half of Figure 10 above](#fig-10).*

| See | Interpret | Do |
|---|---|---|
| BJ lands from Super Jump, faces farthest | Apocalyptic Ray cone | D3 step aside/outward; seven hug NW wall |
| Two Cruise Chaser tornado raidwides | Raid damage | Healers plan healing and mitigation |
| Both bosses' HP | One dying begins other enrage | Balance and kill together, enter P3 |

> [!WARNING]
> **Wipe conditions:** D3 fails to step aside and gets hit by Apocalyptic Ray; HP imbalance allows second boss to enrage before kill.

---

## 3. Common wipe conditions

| Stage | Most important mistake |
|---|---|
| **All** | Different Nisi colors touch = both die; avoid non-holders outside pass windows |
| [1 Opening Clock Spots](#stage-1) | Too close when Nisi appears, accidental pass/collision |
| [2 Chakrams/Optical Sight](#stage-2) | Stand in chakram line or remain at wall after Optical Sight lock |
| [3 First Pass/Spin Crusher](#stage-3) | Stand in frontal cone, missed pass, different Nisi collision |
| [4 First Stacks](#stage-4) | Water fewer than 3, lightning not 2, water overlap |
| [5 Missiles/Ice](#stage-5) | Enumeration not exactly 3, ice misses D tornado |
| [6 Second Pass/Mines](#stage-6) | ST unmitigated mine or missed mine |
| [7 Second Stacks/Verdict](#stage-7) | Overlap at B or any death (vaccine lost) |
| [8 Fire/Shield](#stage-8) | D1 steals bait, fire destroys ice, shield not broken in 3 GCDs |
| [9 Third Pass](#stage-9) | Waiting partner moves; wrong color |
| [10 Third Stacks](#stage-10) | Same-element vulnerability hit; water overlap |
| [11 Gavel/Propeller Wind](#stage-11) | Wrong lineup, Nisi expires, not behind ice |
| [12 Tankbuster/Super Jump](#stage-12) | Tanks fail mitigation; D3 not farthest |
| [13 Apocalyptic Ray](#stage-13) | D3 fails dodge; bosses not killed together |

---

## 4. Eight-role quick reference

> Follow your own role column from top to bottom before entering.

| Stage | MT | ST | H1 | H2 |
|---|---|---|---|---|
| **1 Clock spots** | N | S | W | E |
| **2 Chakram** | Wall → retreat N; N/S axis arc 45° NW | Wall → retreat S; N/S axis arc 45° SE | Wall → retreat W; E/W axis arc 45° SW | Wall → retreat E; E/W axis arc 45° NE |
| **3 First pass** | Wait N for D1 | CC at C → rear to D2 → retreat SW | Wait W for D3 | Wait E for D4 |
| **4 First stacks** | BJ A/D, stand N | CC C, stand SW | Water healer → D; unmarked healer → lightning just right of mid | Same (read marker) |
| **5 Missiles** | If ice, NW of D tornado | If ice, SW of D tornado | Hold upper | Hold lower |
| **6 Second pass** | Wait A for D1 | Full mitigation + Sprint two mines → D2 | Wait upper fill DPS | Wait lower fill DPS |
| **7 Second stacks/Verdict** | BJ A/B, stand NE | SW near CC | Stay mid with H2 lightning | Stay mid with H1 lightning |
| **8 Fire/Shield** | Enter BJ hitbox, bait east → above H1 | CC faces NW; assist shield | Stay mid | Stay mid |
| **9 Third pass** | DPS finds TH: wait | Same | Same | Same |
| **10 Third stacks** | BJ stays N/NW | CC along wall below D ice | Lightning → east of ice; lightning-vulnerable → water east | Same |
| **11 Gavel** | Holder lines up by color / non-holder matches; hide behind ice | Return own row for Propeller Wind cast | Same as MT | Same as MT |
| **12 Tankbuster/Jump** | Stack south of D, mitigate | Stack south of D, mitigate | NW gather, heal tanks | NW gather, heal tanks |
| **13 Apocalyptic Ray** | NW wall, kill together | NW wall, kill together | NW wall, heal party | NW wall, heal party |

| Stage | D1 | D2 | D3 | D4 |
|---|---|---|---|---|
| **1 Clock spots** | NE | SW | NW | SE |
| **2 Chakram** | Wall → retreat NE; NE/SW axis arc 45° N | Wall → retreat SW; NE/SW axis arc 45° S | Wall → retreat NW; NW/SE axis arc 45° W | Wall → retreat SE; NW/SE axis arc 45° E |
| **3 First pass** | CCW to MT | Wait behind CC for ST | CCW to H1 | CCW to H2 |
| **4 First stacks** | Lightning marker → stack right mid; otherwise water D | Lightning marker → stack; otherwise avoid | Same D1 | Same D1 |
| **5 Missiles** | Hold upper | Hold lower | Yellow bait → move closer for mines → fill north (default upper, lower if D1+D3 or D2+D4 marked) | Yellow bait → move closer for mines → fill north (default lower, upper if D1+D3 or D2+D4 marked) |
| **6 Second pass** | A to MT | Wait south for ST | Find its Enumeration healer (H1 upper/H2 lower) | Same |
| **7 Second stacks/Verdict** | Water triangle B | Avoid; SW | Water triangle B | Water triangle B |
| **8 Fire/Shield** | Just south A, outside hitbox | SW, break shield | NW, assist shield | West-middle, break shield |
| **9 Third pass** | DPS finds TH: if no Nisi, find Nisi matching vaccine; if holding Nisi, find matching vaccine | Same | Same | Same |
| **10 Third stacks** | Water-vulnerable → lightning east of ice; others water east | Avoid both (south-center) | Same D1 | Same D1 |
| **11 Gavel** | Holder line by color / non-holder match; hide behind ice | Same | Same | Same |
| **12 Tankbuster/Jump** | NW gather | NW gather | Alone SE bait Super Jump | NW gather |
| **13 Apocalyptic Ray** | Hug NW wall | Hug NW wall | Step aside/outward | Hug NW wall |

> [!TIP]
> **Three rules:** Small water triangles avoid Nisi collisions | Ice must freeze D tornado | Gavel order south to north blue orange green purple; hide behind ice.
