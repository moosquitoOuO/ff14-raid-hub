# FRU coaching projection

The six-phase teacher uses the canonical FRU Hino/Lily Doll/Nukemaru step
functions. It is an optional presentation projection, **not a second mechanic
engine**. The real fixed-step simulation resolves hitboxes, actual knockbacks,
status changes, snapshots and Q actions.

`lessonFor({ phase, step, index, t, pos, mem, hero, slide, frozen, elapsed })`:

* returns a localized `title`, short multiline `body`, and separate `why`;
* returns a suggested world-space `target` or null (no movement, locked slide
  or no verified route), recommended `facing` or null, and relevant Q `action`;
* uses the role/seed/pattern's real status and current canonical targetAt
  waypoint, not a phase-static answer;
* returns a stable `key` for automatic pre-decision pause. Pause once per key,
  including the delayed clone signal, delayed Light Rampant merge, and the
  relevant red-wind cleanse transition; continuous path markers do not create
  new keys per tick;
* clones engine memory/positions before evaluating potentially mutating
  canonical targetAt/statusAt/hazard projection callbacks. Time crystals use
  the existing actual-state path planner in private cloned memory; its
  expensive result is cached by stage/role and current white-bed assignment,
  consumed/expired beds and cleanse status. No coach result writes to live
  simulation state. Pass the stable live mem reference for cache identity;
* derives P3 gaze direction from actual Return positions/actual gaze markers
  and suppresses movement while the original engine has stunned/bound the
  actor; P2 Thin Ice shows held/ongoing/needed slide directions;
* never automatically moves, faces, or presses Q. The user resumes and
  performs the movement. Challenge mode must not call/show coaching.

The coach uses the canonical encounter model's documented training
approximations. It is an aid for the specified strategy, not a guarantee of
safety after a prior mistake or a claim that all geometry/timing is exact. For
example, an earlier bait can change actual danger zones. The existing
canonical engine's visible/validated mechanics remain authoritative.
FRU P2's older authored bossTo mirror movement is not reimplemented as a
physical tank aggro-follow system in this presentation-only addition.

Tests:
- `node --test scripts/workshop/check-fru-coach.test.mjs`: per-role/step lessons,
  random seeds, nonmutation, delayed signal/merge, ice/freeze, actual gaze
  and time crystal real position-dependent route projection, translated
  literal numerical parity.
- When the full generated trainer is integrated and public/sims synced,
  `node scripts/workshop/check-fru-coach-engine.mjs` exercises only the
  engine's regular movement/facing/Q controls against the live projected
  waypoint. No debug position or state injection is used.
Source guides and mechanic evidence: `src/content/raids/fru/guide/p{1,2,25,3,4,5}.md`,
`src/content/raids/fru/realtime/CONTRACT.md`, and linked sources therein.

### P3 hourglass visual tell

The game depicts a clockwise (yellow) or counterclockwise (blue) rotating
arrow tell around each hourglass before its first Sinbound Meltdown laser.
The trainer draws a vector ring at the actual hourglass origin from
relative seconds 11/21/31 until the corresponding first hit at 16/26/36.
The ring's rotational animation speed is a visual approximation and uses
the frozen simulation clock, not wall time. Speed-wave clock colors remain
the existing training legend and are independent of direction colors.
Once a beam resolves, its canonical collision rectangle is shown as an
approximately 0.65-second fading pulse (this duration is visual only).
Challenge mode exposes no future laser rectangle before its resolution;
teaching mode continues to use its pre-existing hints. The first target,
10-shot sequence, 15-degree steps, widths, hit times and fire resistance
checks are unchanged.

Source references:
[BossMod observed status directions and subsequent shot rects](https://github.com/awgil/ffxiv_bossmod/blob/master/BossMod.Ultimate/Dawntrail/Ultimate/FRU/P3UltimateRelativity.cs),
[NAUR timing and direction cues](https://naurffxiv.com/ultimate/fru/guide/p3),
[Tuufless P3](https://ffxiv.tuufless.com/mana/fru/03_oracle_of_darkness/).

Regression: `node --test scripts/fru/p3-hourglass.test.mjs`,
then strict bilingual build and
`CHROME_PATH=... node scripts/workshop/check-fru-hourglass-browser.mjs`.
