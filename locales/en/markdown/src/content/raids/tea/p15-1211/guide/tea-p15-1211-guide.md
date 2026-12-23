# The Epic of Alexander (Ultimate) – P1.5 Limit Cut: 1211 Strategy

After Living Liquid, all eight players receive a unique overhead number (1–8, often called dice or mahjong). This phase tests two things: **following the group to avoid floor explosions**, and **baiting Cruise Chaser's attacks away from teammates when your number comes up**. Your number is neither your role nor the order of floor explosions you must take.

> [!TIP]
> **Four rules to remember:** Start together in the middle. Choose the northern explosion; if it is east/west, choose east. Follow the floor lights clockwise behind each explosion. After explosions **2/4/6/7**, players **1+2/3+4/5+6/7+8** respectively take their positions. **Odd numbers face outward at the edge and use knockback immunity; even numbers bait the line from behind.**

## 1. First explosion: Four starting directions

Use fixed arena directions, not character or camera left/right. With our simulator's waymarks, A = north, B = east, C = south, D = west. Start together in the middle, identify the first pair of explosions and **wait until they resolve** before moving.

![Four possible first pairs: NW/SE choose NW; N/S choose N; NE/SW choose NE; E/W choose E.](images/01-starts.svg)

| Simulator mode | First explosion pair | Group starting point | Next three directions |
| --- | --- | --- | --- |
| 1 | NW/SE | **Northwest** | N → NE → E |
| 2 | N/S | **North (A)** | NE → E → SE |
| 3 | NE/SW | **Northeast** | E → SE → S |
| 4 | W/E | **East (B)** | SE → S → SW |

Choosing the other end does not mean it is still unsafe, but it splits you from the group. Agree on a single convention so Cruise Chaser is baited where the team expects.

## 2. Following explosions: The starting line is line zero

Count each simultaneous pair as one explosion; the two opposite outer explosions are one beat. The outer pairs rotate clockwise by 45° each beat; explosions **5 and 10 occur in the center**. Count them as beats, but do not advance the radial line count. When it is not your turn, wait until the explosion in front resolves, then follow the group into the area that just exploded, along the floor lights. Do not enter the next explosion early or cut through the center.

Treat the first explosion direction as **line 0**, then count the floor's radial lines clockwise. These line numbers are relative, not fixed directions or waymarks. The diagram uses mode 2 (north start); rotate the entire diagram for other starting points.

![North start example: north is line zero; clockwise line 1 NE for 1 and 2, line 3 SE for 3 and 4, line 4 S for 5 and 6, line 5 SW for 7 and 8.](images/02-route.svg)

- **After explosion 4**: Players 3 and 4 take line 3. **Players 5–8 stop on the approach side of line 3 (before crossing clockwise)**. Do not cross with 3 and 4.
- **Explosion 5 (center)**: Wait. It is not a cue to move forward.
- **After explosion 6**: Players 5–8 finally cross line 3. Do not linger near number 4's dash path.
- **Explosion 10 (center)**: Even when the center clears, wait for number 8's line dash to finish before regrouping mid, healing and preparing for P2.

## 3. Odd/even positioning: Why line up front and back?

**Odd numbers take Alpha Sword (the cone).** Stand at the outer tip of the corresponding radial line, inside the arena, facing directly outward. Cruise Chaser appears behind you and directs the cone outward. Since you face away from it, **use knockback immunity (Arm's Length/Surecast) before your cone resolves**, not immediately at the start. Use your character's facing, not your camera direction.

**Even numbers bait Super Blassty Charge (the line).** Stand around the floor light behind your paired odd number, further in but not in the inner ring. Face Cruise Chaser once it appears and hold your position until the dash. Cruise Chaser projects a line toward you into the arena. **The cone must face outward, and the line must avoid the group.** They are different directions. Even players may use knockback immunity as insurance, but it cannot correct poor bait positioning or block other players' attacks. See the table for the details of numbers 6 and 8.

![Side view of one pair: odd number faces outward at the edge; Cruise Chaser stands behind them and cones outward; the even number stands near the light on its other side to bait the dash inward.](images/03-pair.svg)

## 4. What should your number do?

| Number | Leave group / position after explosion | Before your attack | After your attack |
| --- | --- | --- | --- |
| **1** | **2 / line 1** | Face directly outward at edge, use knockback immunity for cone. | Avoid number 2's line, then catch up safely. |
| **2** | **2 / line 1** | Stand near the floor light behind 1, face Cruise Chaser and bait the line. | Move after resolution; if behind, wait safely until 3 and 4 resolve. |
| **3** | **4 / line 3** | Face directly outward at edge and use knockback immunity. Explosion 5 in center does not change your line. | Avoid number 4's line after cone, then catch up. |
| **4** | **4 / line 3** | Stay behind 3 near the floor light, not too deep in the inner ring; wait for dash. | Take a small detour outward to rejoin instead of cutting through inner ring. |
| **5** | **6 / line 4** | Wait for explosion 6 with group before crossing, then take the edge and face outward with knockback immunity. | Do not cross number 6's dash path after cone. |
| **6** | **6 / around line 4** | After explosion 6, reach the light before crossing line 4. After **explosion 7**, take a small clockwise step across the line; do not wait until explosion 9 telegraphs. Face Cruise Chaser for your line; do not cross toward teammates. | Avoid large lateral movements before the dash; follow safe side afterward. |
| **7** | **7 / line 5** | Face outward at edge, use knockback immunity; beware number 6's line. | Avoid 8's line; regroup in center only after explosion 10 and number 8's dash resolve. |
| **8** | **7 / around line 5** | Stand near the light behind 7, not near center; watch number 6's dash. Once Cruise Chaser locks on, bait your line away from waiting teammates. | After your dash finishes, join everyone in the center. |

> [!NOTE]
> **Movement priority: avoid another attack before catching up.** If 1 or 2 cannot safely pass before the next pair's attack, wait on the safe side until 3 and 4 resolve, then Sprint to catch up. Sprint adds margin for regrouping, not a mechanic requirement.

![Number 6 cross-line example: wait on the counterclockwise side of line 4 until explosion 7, then step clockwise across slightly to avoid explosion 9 and wait near the light for your line.](images/04-six.svg)

## 5. Where to look after a wipe

| Symptom | Check first |
| --- | --- |
| Players split on start or get hit by floor | Did everyone use fixed north? Did east/west start east? Did they wait for resolution and count both simultaneous explosions as one? |
| Cone sweeps group / odd player knocked off | Was the odd number on the tip, facing directly outward, with knockback immunity active at resolution? |
| Even player's line clips another | First check odd facing, then whether even position lines up with Cruise Chaser as expected. Other players must not cut through inner ring. Even players should not stand too far sideways or too deep. |
| 5–8 cross early or get clipped after crossing | Explosion 5 is not a movement cue. Wait for 6 to finish before crossing line 3, and do not stay in number 4's line. |
| Number 6 gets hit by the next explosion | Did they wait on the approach side of line 4 until explosion 9? Take the small step across before your dash; do not stay in place throughout. |
| Players die after center clears | Check whether number 8's dash has finished. Do not rush into the center before confirming. |

## 6. References and practice

- **Taiwanese gameplay:** [眾天 | 1211 Limit Cut all eight POVs and details](https://www.youtube.com/watch?v=IEBln4h0pzI). Jump to [number 1](https://www.youtube.com/watch?v=IEBln4h0pzI&t=0s), [number 2](https://www.youtube.com/watch?v=IEBln4h0pzI&t=32s), [number 3](https://www.youtube.com/watch?v=IEBln4h0pzI&t=62s), [number 4](https://www.youtube.com/watch?v=IEBln4h0pzI&t=96s), [number 5](https://www.youtube.com/watch?v=IEBln4h0pzI&t=129s), [number 6](https://www.youtube.com/watch?v=IEBln4h0pzI&t=159s), [number 7](https://www.youtube.com/watch?v=IEBln4h0pzI&t=196s), [number 8](https://www.youtube.com/watch?v=IEBln4h0pzI&t=227s). The description also explains edge positioning, lights and detours.
- **Japanese diagrams:** [arcobaleno | Four starts and all eight 1211 POVs](https://www.youtube.com/watch?v=MXepWrplLNI), [position diagram at 0:41](https://www.youtube.com/watch?v=MXepWrplLNI&t=41s), [number 6 POV at 3:56](https://www.youtube.com/watch?v=MXepWrplLNI&t=236s). See also [Hebi Ichigo's 1211 gameplay notes](https://jp.finalfantasyxiv.com/lodestone/character/21777744/blog/4694009/) for crossing lines and dash angles.
- **Our simulator:** Open the simulator for this phase. Start with mode 2's demonstration, then practice 1 and 2 individually, and focus on number 6's line crossing and number 8's finish. Finally randomize your number and start. The simulator preserves its original cues (number 6 crosses after 5's cone and some players are prompted to regroup after explosion 10). In game, prepare to cross from explosion 7 and confirm 8's line has finished before regrouping. Diagrams are illustrative, not exact hitboxes. **Read the game's explosions and Cruise Chaser animation; do not copy the simulator's seconds or pixel distances.**
