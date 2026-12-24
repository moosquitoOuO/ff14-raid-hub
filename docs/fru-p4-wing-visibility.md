# FRU P4 Darklit Dragonsong Hallowed Wings: visibility audit

Baseline `38595ebec7a450e349cb96f95643d68b46c738e1`, live deployment `index-D9XZTou1.js`.

- [Hino/Mana Nukemaru guide, Darklit Dragonsong step 11](https://ffxiv.tuufless.com/mana/fru/04_gaia_and_shiva/): west/east half-room cleave and four-person North/South stacks on the opposite half.
- [NAUR P4](https://naurffxiv.com/ultimate/fru/guide/p4), Darklit Dragonsong: Hallowed Wings is telegraphed by a glowing wing; [Icy Veins P4](https://www.icy-veins.com/ffxiv/futures-rewritten-ultimate-guide-for-phase-4-enter-the-dragon) explicitly confirms the glowing wing is the cleaved side. Exact game VFX geometry/wing animation not verified against video; use abstract paired feather silhouettes on the existing model, not a floor diagram.
- [Cactbot public combat-event timeline](https://github.com/OverlayPlugin/cactbot/blob/main/ui/raidboss/data/07-dt/ultimate/futures_rewritten.txt) Spirit Taker damage 729.5s, Dark Water III + Hallowed Wings 734.1s. These are aggregate event times, not raw packet logs or video timestamps. Keep the existing five-second simulation window intact.

Before fix, exported visibility adapter returned the complete 20×40 danger rectangle at t=.1 in both normal and hints mode, and Mitron lacked a wing tell. Seed 5 west and seed 7 east. 2D normal mode also told the player the random glowing side and safe direction. Correction only concerns this P4 step, not other existing hints.

Both renderers display a compact boss-attached lit wing on the affected world half. The existing hit rectangle and timing remain unchanged. 2D opt-in practice hints may show its range; 3D training may show its range while paused. Normal mode never previews it; the post-hit effect is unchanged. This is a simplified native tell, not a claim of pixel-exact visual fidelity.
