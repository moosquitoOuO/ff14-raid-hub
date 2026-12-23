/** β Shared Sentence targets the untethered small Light; later dual stacks target
 *  Light/Dark Beacons. Arena coordinates are separate
 *  strategy hints; they are not the centers of damage calculations. Radii are
 *  normalized training geometry, not measured client hitboxes. */
export interface BetaStackActor {
  id: number;
  x: number;
  y: number;
  betaRole?: string;
  betaTether?: "near" | "far";
}
export const BETA_FIVE_RADIUS = 65, BETA_SPLIT_RADIUS = 58;
const distance = (a: BetaStackActor, b: BetaStackActor) => Math.hypot(a.x-b.x, a.y-b.y);
const isLight = (a: BetaStackActor) => a.betaRole === "bigLight" || a.betaRole === "smallLight";
const isNearGroup = (a: BetaStackActor) => isLight(a) || a.betaRole === "smallDarkNear";

/** The three moving Light clones receive near, far, and Shared Sentence, one each. */
export function betaFiveMarker(actors: readonly BetaStackActor[]): BetaStackActor | undefined {
  const markers=actors.filter(a=>a.betaRole === "smallLight" && !a.betaTether);
  return markers.length===1 ? markers[0] : undefined;
}

/** Check exact identities, not just the headcount around fixed A. */
export function validBetaFiveStack(actors: readonly BetaStackActor[], radius = BETA_FIVE_RADIUS): boolean {
  const marker = betaFiveMarker(actors);
  if (!marker || actors.length !== 8 || actors.filter(isNearGroup).length !== 5) return false;
  return actors.every(a => (distance(a, marker) <= radius) === isNearGroup(a));
}

/** Each player must be in only their own Beacon's actual damage circle. */
export function validBetaSplitStack(actors: readonly BetaStackActor[], radius = BETA_SPLIT_RADIUS): boolean {
  const light = actors.find(a=>a.betaRole === "bigLight"), dark = actors.find(a=>a.betaRole === "bigDark");
  if (!light || !dark || actors.length !== 8 || actors.filter(isLight).length !== 4) return false;
  return actors.every(a => (distance(a, light) <= radius) === isLight(a) &&
    (distance(a, dark) <= radius) === !isLight(a));
}
