# UWU P4A 3D workshop

The same P4A deterministic encounter model used by the 2D site runs in real time through the shared UWU renderer. This page adds no separate collision or timing system. Full 119-second model and four practice checkpoints: four-LB transition, opening, Ultimate Predation, and the transition into Ultimate Annihilation. Seed bits choose one of two modeled Predation layouts and four cardinal rotations. All eight roles selectable. Coaching pauses on decision windows only, marks arena-space destinations and explains reasons; movement and actions remain manual. Challenge mode has no coaching.

## Checking the strategy

- Existing site P4A New Minto guide and its canonical phase implementation (source input, not independent verification).
- [New Minto original video (みんとっと)](https://www.youtube.com/watch?v=iSZOcsMIKhQ&t=60s). Direct video playback unavailable for this research pass.
- [Player's illustrated New Minto explanation](https://2aka-ff14.hatenablog.com/entry/2024/05/09/211104): MT solo Aetheroplasm, ST second-enmity laser; find the Garuda-relative cardinal away from Titan, avoid first set, mitigate the second cross and wait for the Feather Rain chirp; D3/D4 continuous Eruption baits from south, MT pulls Ultima northeast, notch then cut left after first double Landslide, swap only after Aetheroplasm and original MT takes both laser and bomb.
- [New Minto macro by Nagi](https://jp.finalfantasyxiv.com/lodestone/character/47310454/blog/5401055): deliberate cross soak with party shielding/mitigation.
- [Elemental PF firsthand Predation guide](https://ffxiv.tuufless.com/elemental/uwu/04a_predation/): corroborates relative cardinal, two open sets, intentional cross for LB, and feather-rain dodge. Opening tankbuster strategy differs from New Minto; do not substitute it.

The current 2D model is unchanged. These sources corroborate strategy and order, not every numeric timestamp, radius, movement speed or boss hitbox. Visual actor models, positions and elapsed timings remain training approximations. Does not model an entire job DPS rotation or healing kit. A complete raw combat log or original video frame-by-frame verification was not available; do not advertise exact game-frame fidelity. Only the two seed-derived base patterns and cardinal rotations supplied by the existing model are exercised, not a claim about all possible live patterns.

## Tests
`node scripts/uwu/predation.test.mjs` checks 64 full role/layout/rotation runs and five deliberate failure paths.
`node scripts/uwu/p4-coach.test.mjs` checks 320 full and checkpoint role/layout/rotation runs with movement driven solely by the coach's published marker and appropriate skills on first display of each cue. This tests the application's instructional route, not independent game fidelity.
