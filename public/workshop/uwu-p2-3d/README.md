# UWU Ifrit / 新 Minto 逆 Z
The workshop uses the existing canonical real-time phase module; it does not create a second simulation. Five independent practice chapters and the uninterrupted complete phase are available. The coach reads snapshots only and uses stable lesson IDs plus on-arena markers. Challenge mode contains no coaching.
  
## Evidence and boundaries
- TW New Minto community macro: https://forum.gamer.com.tw/C.php?bsn=17608&snA=28918
- Original Minto/Lily Doll Japanese macro: https://jp.finalfantasyxiv.com/lodestone/character/34120564/blog/5248065
- First-hand detailed Minto reverse-Z notes (pillar ordering, healers, two near then two far): https://note.com/mozuzuzu/n/n16156966de44
- First-hand annotated Minto phase guide: https://2aka-ff14.hatenablog.com/entry/2024/05/05/200719
- Garuda to Ifrit transition notes: https://ffxiv.tuufless.com/elemental/uwu/01_garuda/
- Actual cactbot event timeline cross-check: https://raw.githubusercontent.com/OverlayPlugin/cactbot/main/ui/raidboss/data/04-sb/ultimate/ultima_weapon_ultimate.txt
- Original video references: https://www.youtube.com/watch?v=qoI6B2QZxb8 and https://www.youtube.com/watch?v=LCjYKOImeuM (linked; not claimed to be frame-by-frame measurements).
  
The current canonical phase already models the owner's corrections: two apparent plume holes with only the lateral one safe from the charge, charge preceding plumes, and D3/D4 continuing forward around their own side through two near-nail baits and two far-nail baits. Existing mechanic tests cover unsafe holes, both random lateral variants, nail growth and timing, unsafe dash routes, and physical D4 light pickup. No unsupported geometry or timing changes were made. Positions, timing, hit ranges, and abstractions are rehearsal units, not a packet-level reproduction. Bot movement and generic training action keys are not a full job-rotation simulator. Source timings establish ordering, not pixel-exact scaling.
  
`node --test scripts/uwu/ifrit.test.mjs` tests canonical positive/negative cases. `node --test scripts/workshop/check-uwu-ifrit-coach.test.mjs` follows the coach markers with test-only movement/action inputs in every role and chapter. It does not assert that the rendered WebGL input stack works: use actual browser input separately.
