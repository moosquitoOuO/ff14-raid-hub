# TEA（絕亞歷山大）整合網站素材包 — MANIFEST

Generated: 2026-12-19 (PT). All files are read-only copies; originals in /workspace were not modified.

## Counts
- Phases covered: **3** — P1.5 骰子階段 1211式, P2 sep改, P4 完美亞歷山大
- Guides: **2 guides (3 files)** — P2 sep改 guide (`tea-p2-sep-guide.md` + `index.html`), P4 guide (`notes.md`). No P1.5 written guide exists.
- Simulators: **3** — P1.5 1211式, P2 sep改 v2, P4 完美亞歷山大
- Diagrams: **10 P2 diagrams** + **37 P4 diagrams** = 47 PNGs
- Total files in bundle: **62** (including this MANIFEST.md)
- No P1 (Living Liquid / 活水) or P3 (Prime / Inception / Wormhole / 時空潛行) guide or simulator exists in /workspace. (`p4tea/ref_*.md` and `yt-sim/tuu.html` are saved copies of third-party reference pages used while authoring P4/P1.5, not project deliverables, so they are not included.)

## Image handling
- Original PNGs totalled ~21.7 MB and the archive with originals was 21.9 MB (> 20 MB budget).
- The **copies** in this bundle were converted to palette PNGs (Pillow, 256 colours, median-cut, no dither, `optimize=True`). **Filenames and extensions are unchanged (`.png`)**, so all markdown/HTML image paths work out of the box. Pixel dimensions are unchanged (verified for all 47 images). Visual check: PSNR 34–49 dB; side-by-side comparison shows no visible loss of text or marker clarity.
- P4 diagrams sit **next to `notes.md`** in `p4-perfect/guide/` because `notes.md` references them as `](00_arena_waymarks.png)` (no `images/` prefix). P2 diagrams are in `p2-sep/guide/images/` because the P2 guide references `images/figNN_*.png`.

## Layout
```
bundle/
  MANIFEST.md
  p15-1211/              P1.5 骰子 1211式 simulator (React/TSX source + standalone HTML)
  p2-sep/simulator/      P2 sep改 simulator v2 (vanilla HTML/CSS/JS)
  p2-sep/guide/          P2 sep改 guide v2 (md + html) + images/ (10 PNG)
  p4-perfect/simulator/  P4 simulator (React/TSX source + standalone HTML)
  p4-perfect/guide/      P4 guide notes.md + 37 PNG (00_..36_)
```

## Simulator codebases
- **P1.5 1211式**: React 18 + TypeScript. `sim_app.tsx` imports only `react`; `sim_entry.tsx` mounts it with `react-dom/client` into `#root` (added as the matching entry point). `tea-1211-simulator.html` is a self-contained single-file build (React inlined, no external requests). There is **no written guide** for P1.5 in /workspace (no .md; the only other HTML in yt-sim is `tuu.html`, a saved Tuufless "Limit Cut" reference page).
- **P2 sep改**: vanilla JavaScript, no dependencies, no build step. `index.html` loads `styles.css` and `app.js` by relative path.
- **P4 完美亞歷山大**: React 18 + TypeScript. `simulator.tsx` imports hooks/theme from `./grok-canvas` (a local shim of the `grok/canvas` module providing DARK/LIGHT themes); `entry.tsx` adds the dark/light theme toggle and mounts the app. Build: esbuild bundle of `entry.tsx` inlined into HTML. `ff14-tea-p4-simulator.html` is the current standalone single-file build. Dependencies (from package.json): react, react-dom (runtime); esbuild, typescript, @types/react, @types/react-dom (build); puppeteer-core (testing only).

## Files
| Path in bundle | Phase | Type | Bytes | Original source | Notes |
|---|---|---|---|---|---|
| `p15-1211/sim_app.tsx` | P1.5 骰子階段（限制解除 / Limit Cut）1211式 | simulator (React source) | 38,306 | `/workspace/canvas-check/sim_app.tsx` | byte-identical copy |
| `p15-1211/sim_entry.tsx` | P1.5 骰子階段（限制解除 / Limit Cut）1211式 | simulator (React source) | 193 | `/workspace/canvas-check/sim_entry.tsx` | byte-identical copy |
| `p15-1211/tea-1211-simulator.html` | P1.5 骰子階段（限制解除 / Limit Cut）1211式 | simulator (standalone build) | 360,842 | `/workspace/yt-sim/tea-1211-simulator.html` | byte-identical copy |
| `p2-sep/guide/images/fig01_opening.png` | P2 sep改 | diagram | 173,282 | `/workspace/tea-p2/guide/images/fig01_opening.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p2-sep/guide/images/fig02_chakram.png` | P2 sep改 | diagram | 223,907 | `/workspace/tea-p2/guide/images/fig02_chakram.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p2-sep/guide/images/fig03_pass1.png` | P2 sep改 | diagram | 182,786 | `/workspace/tea-p2/guide/images/fig03_pass1.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p2-sep/guide/images/fig04_wt1.png` | P2 sep改 | diagram | 199,554 | `/workspace/tea-p2/guide/images/fig04_wt1.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p2-sep/guide/images/fig05_missiles.png` | P2 sep改 | diagram | 220,529 | `/workspace/tea-p2/guide/images/fig05_missiles.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p2-sep/guide/images/fig06_pass2_mines.png` | P2 sep改 | diagram | 187,196 | `/workspace/tea-p2/guide/images/fig06_pass2_mines.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p2-sep/guide/images/fig07_wt2_verdict.png` | P2 sep改 | diagram | 195,733 | `/workspace/tea-p2/guide/images/fig07_wt2_verdict.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p2-sep/guide/images/fig08_flame_shield.png` | P2 sep改 | diagram | 204,299 | `/workspace/tea-p2/guide/images/fig08_flame_shield.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p2-sep/guide/images/fig09_pass3_wt3.png` | P2 sep改 | diagram | 192,654 | `/workspace/tea-p2/guide/images/fig09_pass3_wt3.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p2-sep/guide/images/fig10_final_endgame.png` | P2 sep改 | diagram | 212,057 | `/workspace/tea-p2/guide/images/fig10_final_endgame.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p2-sep/guide/index.html` | P2 sep改 | guide | 56,247 | `/workspace/tea-p2/guide/index.html` | byte-identical copy |
| `p2-sep/guide/tea-p2-sep-guide.md` | P2 sep改 | guide | 35,421 | `/workspace/tea-p2/guide/tea-p2-sep-guide.md` | byte-identical copy |
| `p2-sep/simulator/app.js` | P2 sep改 | simulator (vanilla JS) | 92,890 | `/workspace/tea-p2/simulator/app.js` | byte-identical copy |
| `p2-sep/simulator/index.html` | P2 sep改 | simulator (vanilla JS) | 8,372 | `/workspace/tea-p2/simulator/index.html` | byte-identical copy |
| `p2-sep/simulator/styles.css` | P2 sep改 | simulator (vanilla JS) | 9,139 | `/workspace/tea-p2/simulator/styles.css` | byte-identical copy |
| `p4-perfect/guide/00_arena_waymarks.png` | P4 完美亞歷山大 | diagram | 145,942 | `/workspace/p4_guide_notes/00_arena_waymarks.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/01_final_word_positions.png` | P4 完美亞歷山大 | diagram | 147,551 | `/workspace/p4_guide_notes/01_final_word_positions.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/02_final_word_sword1_stillness.png` | P4 完美亞歷山大 | diagram | 149,060 | `/workspace/p4_guide_notes/02_final_word_sword1_stillness.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/03_final_word_forced_move_start.png` | P4 完美亞歷山大 | diagram | 148,326 | `/workspace/p4_guide_notes/03_final_word_forced_move_start.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/04_final_word_forced_move_end.png` | P4 完美亞歷山大 | diagram | 149,074 | `/workspace/p4_guide_notes/04_final_word_forced_move_end.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/05_final_word_sword2_motion.png` | P4 完美亞歷山大 | diagram | 148,961 | `/workspace/p4_guide_notes/05_final_word_sword2_motion.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/06_final_word_guidance_spread.png` | P4 完美亞歷山大 | diagram | 224,126 | `/workspace/p4_guide_notes/06_final_word_guidance_spread.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/07_final_word_guidance_stack_4_4.png` | P4 完美亞歷山大 | diagram | 179,383 | `/workspace/p4_guide_notes/07_final_word_guidance_stack_4_4.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/08_alpha_observation_debuff.png` | P4 完美亞歷山大 | diagram | 150,655 | `/workspace/p4_guide_notes/08_alpha_observation_debuff.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/09_alpha_11h_safe_clone.png` | P4 完美亞歷山大 | diagram | 157,451 | `/workspace/p4_guide_notes/09_alpha_11h_safe_clone.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/10_alpha_first_sword.png` | P4 完美亞歷山大 | diagram | 149,215 | `/workspace/p4_guide_notes/10_alpha_first_sword.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/11_alpha_11h_safe_SE_pentagon.png` | P4 完美亞歷山大 | diagram | 149,985 | `/workspace/p4_guide_notes/11_alpha_11h_safe_SE_pentagon.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/12_alpha_cross_lasers.png` | P4 完美亞歷山大 | diagram | 159,155 | `/workspace/p4_guide_notes/12_alpha_cross_lasers.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/13_alpha_1h_safe_clone.png` | P4 完美亞歷山大 | diagram | 160,534 | `/workspace/p4_guide_notes/13_alpha_1h_safe_clone.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/14_alpha_1h_safe_SW_pentagon.png` | P4 完美亞歷山大 | diagram | 148,107 | `/workspace/p4_guide_notes/14_alpha_1h_safe_SW_pentagon.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/15_beta_observation_tethers.png` | P4 完美亞歷山大 | diagram | 144,220 | `/workspace/p4_guide_notes/15_beta_observation_tethers.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/16_beta_two_big_green_orbs_4_4.png` | P4 完美亞歷山大 | diagram | 147,536 | `/workspace/p4_guide_notes/16_beta_two_big_green_orbs_4_4.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/17_beta_many_small_green_orbs_spread.png` | P4 完美亞歷山大 | diagram | 151,773 | `/workspace/p4_guide_notes/17_beta_many_small_green_orbs_spread.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/18_beta_start_positions.png` | P4 完美亞歷山大 | diagram | 143,059 | `/workspace/p4_guide_notes/18_beta_start_positions.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/19_beta_after_forced_move.png` | P4 完美亞歷山大 | diagram | 141,508 | `/workspace/p4_guide_notes/19_beta_after_forced_move.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/20_beta_4_4_stack.png` | P4 完美亞歷山大 | diagram | 143,648 | `/workspace/p4_guide_notes/20_beta_4_4_stack.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/21_beta_8man_spread.png` | P4 完美亞歷山大 | diagram | 145,971 | `/workspace/p4_guide_notes/21_beta_8man_spread.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/22_beta_donut_at_C.png` | P4 完美亞歷山大 | diagram | 149,897 | `/workspace/p4_guide_notes/22_beta_donut_at_C.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/23_beta_donut_at_B.png` | P4 完美亞歷山大 | diagram | 152,272 | `/workspace/p4_guide_notes/23_beta_donut_at_B.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/24_beta_donut_safe_C_final.png` | P4 完美亞歷山大 | diagram | 147,549 | `/workspace/p4_guide_notes/24_beta_donut_safe_C_final.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/25_exatrines_patternA_preview.png` | P4 完美亞歷山大 | diagram | 209,328 | `/workspace/p4_guide_notes/25_exatrines_patternA_preview.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/26_exatrines_patternA_wave1_done.png` | P4 完美亞歷山大 | diagram | 192,462 | `/workspace/p4_guide_notes/26_exatrines_patternA_wave1_done.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/27_exatrines_patternA_wave2.png` | P4 完美亞歷山大 | diagram | 179,519 | `/workspace/p4_guide_notes/27_exatrines_patternA_wave2.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/28_exatrines_patternA_wave3.png` | P4 完美亞歷山大 | diagram | 167,200 | `/workspace/p4_guide_notes/28_exatrines_patternA_wave3.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/29_exatrines_patternB_preview.png` | P4 完美亞歷山大 | diagram | 197,046 | `/workspace/p4_guide_notes/29_exatrines_patternB_preview.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/30_exatrines_patternB_wave1_done.png` | P4 完美亞歷山大 | diagram | 178,458 | `/workspace/p4_guide_notes/30_exatrines_patternB_wave1_done.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/31_exatrines_patternB_wave2.png` | P4 完美亞歷山大 | diagram | 176,311 | `/workspace/p4_guide_notes/31_exatrines_patternB_wave2.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/32_exatrines_zhulian_stack.png` | P4 完美亞歷山大 | diagram | 155,849 | `/workspace/p4_guide_notes/32_exatrines_zhulian_stack.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/33_exatrines_tankbuster.png` | P4 完美亞歷山大 | diagram | 152,633 | `/workspace/p4_guide_notes/33_exatrines_tankbuster.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/34_prison_cages_appear.png` | P4 完美亞歷山大 | diagram | 169,124 | `/workspace/p4_guide_notes/34_prison_cages_appear.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/35_prison_entry_in_progress.png` | P4 完美亞歷山大 | diagram | 168,091 | `/workspace/p4_guide_notes/35_prison_entry_in_progress.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/36_prison_all_locked.png` | P4 完美亞歷山大 | diagram | 171,725 | `/workspace/p4_guide_notes/36_prison_all_locked.png` | optimized PNG (256-color palette), same pixel size & .png name |
| `p4-perfect/guide/notes.md` | P4 完美亞歷山大 | guide | 25,177 | `/workspace/p4_guide_notes/notes.md` | byte-identical copy |
| `p4-perfect/simulator/entry.tsx` | P4 完美亞歷山大 | simulator (React/TSX source) | 4,000 | `/workspace/tea-html/entry.tsx` | byte-identical copy |
| `p4-perfect/simulator/ff14-tea-p4-simulator.html` | P4 完美亞歷山大 | simulator (standalone build) | 240,868 | `/workspace/ff14-tea-p4-simulator.html` | byte-identical copy |
| `p4-perfect/simulator/grok-canvas.ts` | P4 完美亞歷山大 | simulator (React/TSX source) | 5,151 | `/workspace/tea-html/grok-canvas.ts` | byte-identical copy |
| `p4-perfect/simulator/package.json` | P4 完美亞歷山大 | simulator (dependency manifest) | 501 | `/workspace/tea-html/package.json` | byte-identical copy |
| `p4-perfect/simulator/simulator.tsx` | P4 完美亞歷山大 | simulator (React/TSX source) | 166,455 | `/workspace/tea-html/simulator.tsx` | byte-identical copy |
| `MANIFEST.md` | all | manifest | — | — | this file |
