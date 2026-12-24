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
