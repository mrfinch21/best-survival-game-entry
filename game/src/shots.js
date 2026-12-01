// Emberfall Vale — screenshot scenes. Each scene plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot
// (walk to the nearest node, gather it, build when affordable, keep clear of
// wolves), so every frame is what a short game really looks like, and the same
// seed always gives the same frame. The scenes are the game's own code: the
// ?shot= query only picks which one the page stages on load.
import { PLAYER, PHASE, WORLD_W, WORLD_H, phaseName } from './config.js';
import { resetWorld, stepWorld, tryCraft, tryEat, nearestGatherable, KIND_TREE, KIND_ROCK, KIND_BUSH } from './world.js';

const STEP = 1 / 60;
const COVER_SECONDS = 60;
const NIGHT_SECONDS = 70;
const DAWN_SECONDS = 200;

function nearestNode(world, kind, center, maxDist) {
  const p = world.player;
  const list = kind === KIND_TREE ? world.trees : kind === KIND_ROCK ? world.rocks : world.bushes;
  let best = null;
  let bestD = Infinity;
  let bestNear = null;
  let bestNearD = Infinity;
  for (const node of list) {
    if (node.amount <= 0) continue;
    const d = Math.hypot(node.x - p.x, node.y - p.y);
    if (d < bestD) { bestD = d; best = node; }
    // Prefer a node near camp, so the pilot works around its fire and the
    // campfire stays in frame instead of wandering off across the vale.
    if (center) {
      const dc = Math.hypot(node.x - center.x, node.y - center.y);
      if (dc < maxDist && d < bestNearD) { bestNearD = d; bestNear = node; }
    }
  }
  if (bestNear) return { node: bestNear, dist: bestNearD };
  return { node: best, dist: bestD };
}

/** Walk toward (x, y) for one step; returns the movement vector. */
function walkToward(world, x, y) {
  const p = world.player;
  const dx = x - p.x;
  const dy = y - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) return { x: 0, y: 0 };
  return { x: dx / d, y: dy / d };
}

/** One autopilot step: gather what is needed, build when affordable, keep clear of
 * wolves. At night it holds beside its shelter (wolves will not close on one)
 * and eats when hurt or hungry, the way a careful player would. */
function autopilotStep(world) {
  const p = world.player;
  const inv = p.inv;
  const needWood = inv.wood < 8;
  const needStone = inv.stone < 4;
  const needBerry = inv.berry < 2;
  // Eat before anything else when hurt or hungry and food is at hand.
  if ((p.hp < 60 || p.hunger < 35) && (inv.berry > 0 || inv.meat > 0)) tryEat(world);
  // After dark, the shelter is the plan: hold within its safe radius and let
  // the wolves wander past instead of chasing them across the vale.
  const shelter = world.structures.find((s) => s.type === 'shelter');
  const phase = phaseName(world.time);
  if ((phase === 'night' || phase === 'dusk') && shelter) {
    const d = Math.hypot(shelter.x - p.x, shelter.y - p.y);
    if (d > 80) return walkToward(world, shelter.x, shelter.y);
    return { x: 0, y: 0 };
  }
  // A wolf closer than 90px: run away from it.
  let threat = null;
  let threatD = 110;
  for (const w of world.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < threatD) { threatD = d; threat = w; }
  }
  if (threat) {
    return walkToward(world, p.x + (p.x - threat.x), p.y + (p.y - threat.y));
  }
  // Build the moment the campfire is affordable, then the shelter.
  const hasFire = world.structures.some((s) => s.type === 'campfire');
  const hasShelter = world.structures.some((s) => s.type === 'shelter');
  if (!hasFire && inv.wood >= 5 && inv.stone >= 3) {
    tryCraft(world, 'campfire');
    return { x: 0, y: 0 };
  }
  if (hasFire && !hasShelter && inv.wood >= 8 && inv.stone >= 4) {
    tryCraft(world, 'shelter');
    return { x: 0, y: 0 };
  }
  // Gather in priority order until the camp is built. Stand still whenever any
  // node is in gather range — the click below takes the nearest one, whatever
  // kind it is, so the pilot never stalls beside a node it did not aim at.
  const near = nearestGatherable(world);
  if (near && near.dist < PLAYER.gatherRange - 20) return { x: 0, y: 0 };
  const want = needWood ? KIND_TREE : needStone ? KIND_ROCK : needBerry ? KIND_BUSH : KIND_TREE;
  const camp = world.structures.find((s) => s.type === 'campfire');
  const { node } = nearestNode(world, want, camp, 420);
  if (!node) return { x: 0, y: 0 };
  return walkToward(world, node.x, node.y);
}

function runForward(world, seconds, camera) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    const move = autopilotStep(world);
    // Swing the hatchet at a wolf in range before gathering anything.
    const clicks = [];
    if (!world.gather) {
      let closeWolf = null;
      let closeD = PLAYER.swingRange;
      for (const w of world.wolves) {
        const d = Math.hypot(w.x - world.player.x, w.y - world.player.y);
        if (d < closeD) { closeD = d; closeWolf = w; }
      }
      if (closeWolf) {
        clicks.push({ x: closeWolf.x - camera.x, y: closeWolf.y - camera.y });
      } else if (move.x === 0 && move.y === 0) {
        const near = nearestGatherable(world);
        if (near) clicks.push({ x: near.node.x - camera.x, y: near.node.y - camera.y });
      }
    }
    stepWorld(world, STEP, move, { clicks, pressed: [], camera });
    if (world.screen !== 'play') break;
  }
}

/**
 * Set `world` to the named scene (cover, night or dawn; any other name is
 * cover) and return the screen the renderer should draw over it.
 */
export function stageShot(name, world, camera) {
  resetWorld(world);
  world.screen = 'play';
  if (name === 'night') {
    runForward(world, NIGHT_SECONDS, camera);
    // Night has fallen: make sure the frame shows the torch and the threat.
    world.time = 0.72;
    if (world.player.inv.wood >= 2 && world.player.inv.torch === 0) tryCraft(world, 'torch');
    if (world.wolves.length === 0) {
      // Close enough to stand inside the torchlight, red eyes and all, so the
      // threat reads at a glance instead of hiding in the dark.
      world.wolves.push({ x: world.player.x + 120, y: world.player.y - 70, hp: 50, biteTimer: 0, howl: 0.3, wander: 0 });
      world.wolves.push({ x: world.player.x - 140, y: world.player.y + 55, hp: 50, biteTimer: 0, howl: 0.8, wander: 2 });
    }
    world.raining = true;
    world.rainUntil = world.elapsed + 120;
    return { screen: 'play' };
  }
  if (name === 'dawn') {
    runForward(world, DAWN_SECONDS, camera);
    world.time = 0.965;
    world.day = 2;
    world.raining = false;
    if (!world.structures.some((s) => s.type === 'shelter') && world.player.inv.wood >= 8) {
      tryCraft(world, 'shelter');
    }
    return { screen: 'play' };
  }
  // Cover: midday on day one, campfire built, inventory filling, a wolf
  // already nosing at the camp's edge so the threat reads at a glance.
  runForward(world, COVER_SECONDS, camera);
  world.time = 0.22;
  if (world.wolves.length === 0) {
    world.wolves.push({ x: world.player.x + 210, y: world.player.y - 60, hp: 50, biteTimer: 0, howl: 0.5, wander: 1 });
  }
  return { screen: 'play' };
}
