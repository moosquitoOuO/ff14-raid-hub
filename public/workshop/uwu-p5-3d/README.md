# UWU late Ultima 3D training adapter

This adapter renders the existing real-time canonical P4B ("P5" internal) trial directly. It does not add a second rules engine, auto-play, quizzes, or change the existing 2D guide. The full chapter is 162 training seconds (Annihilation 45, Suppression 34, Aetheric Boom 26, final primals/enrage 57). Seed selects healer, lane mirror, third green orb route, jail target, final primal order. The coach is read-only; it pauses at decision windows and marks the tested destination. Challenge mode has no coaching. Distances/timers are the canonical drill's normalized approximations, not replicated game yalms/seconds or server damage; tank mitigation, attacks, and healing use training actions, not complete rotations.

## Evidence checked before port

- [Lily Doll, original New Mintot macro](https://na.finalfantasyxiv.com/lodestone/character/34120564/blog/5248065) -- MT/ST/D1 first green, MT second through fourth, first Mesohigh D3, second Searing Wind healer, MT double tank LB3, ST Ultima LB3, ST Aetheric Boom LB1, MT AB then AD, ST BC, six others CD, three primal orders.
- [Asellog Annihilation](https://asellog.com/uwu-annihilation/) -- first-hand diagrams and pull logs, 3111 green orb handling, sequence of Landslide/Crimson Cyclone follow-up, Searing Wind, Feather Rain and Mesohigh.
- [2aka's practical Minto notes](https://2aka-ff14.hatenablog.com/entry/2024/05/11/224521) -- bait movement, northern group and southern Searing Wind detour, moving green orbs.
- [Asellog Suppression](https://asellog.com/uwu-suppression/) -- mechanics and sequence, but this source's alternate tank lead is not substituted into the original Minto macro.
- [cactbot public action timeline](https://raw.githubusercontent.com/OverlayPlugin/cactbot/main/ui/raidboss/data/04-sb/ultimate/ultima_weapon_ultimate.txt) -- encounter order corroboration.

Direct Taiwanese POV raw video frame measurements were not available; the renderer retains canonical approximate geometry and timeline. The phase does not claim exact server coordinate or frame recovery. Garuda alone is deliberately not a separate trainer.

## Validation

`node scripts/uwu/ultima-late.test.mjs`: all 8 roles in 4 chapters and full 162s, seeds 0/1302/2584, plus four idle failures.
`node scripts/workshop/check-uwu-p5-coach.test.mjs` drives the same canonical engine toward read-only coach markers, exercising all 120 combinations and all four idle negatives. The harness supplies timed real actions and checks that coaching does not mutate snapshots. It is test code only, not runtime autoplay.

## Aetheric Boom coaching regression

The knockback decision remains active through the actual 4.8 training-second spawn boundary. Missing orb units alone do not prove success: one collision damage record per assigned sector verifies the pair (AB and AD for MT). Touching either orb removes both tethered bodies. MT waits after AB for a simulated heal 0.85 training seconds after impact before taking AD; this recovery clock is a drill approximation. See Thaliak combat events, Clees Icy Veins, and original Minto diagrams in docs/UWU_REMAINING_AUDIT.md. 3111 gives AD 12s and AB/BC/CD 4s from spawn.

The regression suite checks every tick for actual role-assigned collision evidence and exactly one completion transition, including rounded pre-spawn clocks and missing, partial, or failed assignments. The native WebGL trusted-browser regression clears ST's full Boom chapter and verifies one BC collision removes both linked bodies before the only completion pause. The existing camera test waits for pointer lock or its supported fallback before moving, rather than depending on a fixed delay.
