# MMW Cruiserweight 3D Workshop

M5S–M8S have 18 Workshop entries; each links to its own existing illustrated guide and the canonical real-time phase host with `view=3d`. No fight data, seeded pattern definitions, tick rate, hit checks, simulation speed, NPC logic or skill-action rules are copied or altered.

- The existing real-time host renders its actual visible mechanic cues into transparent terrain decals. The shared WebGL2 renderer draws real lit terrain geometry, individual 3D actors, boss, physical props and tether geometry at the authoritative positions. Camera and presentation are separate from checks.
- The M7S P2 internal X reflection is applied to physical actors, props, tethers, markers and inputs consistently. M8S uses the original arena radius and inner kill zone or separate island platforms and removal state. M6S terrain surface, moving adds, directional flight, sand and lava checks remain the existing engine. Existing ground cues and statuses have identical visibility rules; Challenge does not add predicted paths or route answers.
- LMB drag orbits only, RMB hold changes facing and rotates the camera; WASD follows that view. V switches to fixed north overhead. M6S additionally supports I/J/K/L cardinal facing and the Face screen-forward button (orbit, then turn without moving); heading is an input to its flight mechanics. No ground-click movement is added. Original 2D hosts retain their input behavior.
- The existing paginated Lina coach still owns teaching freeze/resume and player-specific guidance, and draws the recommended marker/path only when enabled. Native 3D uses the same coach overlay, sized to the actual visible arena.
- On WebGL2 initialization failure the same host continues in its original 2D renderer, with an explicit visible fallback notice. It is not a native 3D completion.
- The original source approximation bounds still apply, including training timings, role positioning simplifications, and non-simulated damage/healing/job rotations. These views do not prove game log timing accuracy or full encounter clears. Existing MMW evidence and waymark source files are unchanged.

## Reproduction

```bash
npm ci
npm run build:all
node --test scripts/m5s/*.test.mjs scripts/m6s/*.test.mjs scripts/m7s/*.test.mjs scripts/m8s/*.test.mjs
node --test scripts/workshop/check-mmw-3d-adapter.test.mjs
CHROME_PATH=/path/to/chrome node scripts/workshop/check-mmw-3d-browser.mjs
```

The browser checks use the actual Workshop iframe route, actual keyboard/mouse/touch inputs, rendered geometry and teaching UI, and distinguish partial real input from a complete successful phase. `MMW_FILTER=m5s-p1,m7s-p2`, `MMW_TC_ONLY=1` and `MMW_SKIP_EXTRA=1` narrow the run.

### Native 3D challenge cue boundary

Retain actual cast/debuff distinctions without giving the strategy solution: M5S native Inside Out/Outside In and Quarter/Eighth Beats, late radial cast types, and the exact source timer/markers; M6S shot count (two or four, **not** 4+4/2+2), elemental tells and heat debuff continuity through the modeled resolution. M7S selected weapon/near-far and actual markers, M8S native cast/rotation/element distinctions and actual boss facing geometry remain the source presentation cues. All original route explanations stay in teaching. This does not certify exact live-game animations, marker timing or complete encounter clears.
