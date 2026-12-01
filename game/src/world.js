// Emberfall Vale — the world and its rules. One clear job: grow the vale from a
// seed, then step it forward — walking, gathering, crafting, hunger, wolves and
// the day-night rhythm that decides what is safe. Rendering never lives here.
import {
  TILE, WORLD_COLS, WORLD_ROWS, WORLD_W, WORLD_H, DAY_SECONDS, WIN_DAY,
  PLAYER, COST, FOOD, WOLF, HARE, PHASE, phaseName,
} from './config.js';
import { mulberry32, hashSeed, range, shuffle } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const EVENT_NONE = 0;
export const EVENT_OVER = 1;
export const EVENT_WIN = 2;
export const EVENT_DAWN = 4;

const WATER = 1;
const SAND = 2;

/** A fresh, empty world state; generate() fills it from a seed. */
export function createWorld(seedText) {
  return {
    seedText,
    rng: mulberry32(hashSeed(seedText)),
    time: 0,
    day: 1,
    raining: false,
    rainUntil: 0,
    terrain: [],
    trees: [],
    rocks: [],
    bushes: [],
    hares: [],
    wolves: [],
    structures: [],
    player: {
      x: WORLD_W / 2, y: WORLD_H / 2, facing: 1, walkPhase: 0, moving: false,
      hp: PLAYER.maxHp, hunger: PLAYER.maxHunger,
      inv: { wood: 0, stone: 0, berry: 0, meat: 0, torch: 0 },
      swingTimer: 0, swingCooldown: 0, hurtTimer: 0,
    },
    gather: null,
    score: 0,
    gathered: 0,
    wolvesBeaten: 0,
    screen: 'title',
    messages: [],
    nextWolfAt: 0,
    elapsed: 0,
  };
}

function tileAt(world, col, row) {
  if (col < 0 || row < 0 || col >= WORLD_COLS || row >= WORLD_ROWS) return WATER;
  return world.terrain[row * WORLD_COLS + col];
}

function isWaterTile(world, x, y) {
  return tileAt(world, Math.floor(x / TILE), Math.floor(y / TILE)) === WATER;
}

function solidAt(world, x, y) {
  if (x < 16 || y < 16 || x > WORLD_W - 16 || y > WORLD_H - 16) return true;
  if (isWaterTile(world, x, y)) return true;
  for (const t of world.trees) {
    if (t.amount > 0 && Math.hypot(t.x - x, t.y - y) < 20) return true;
  }
  for (const r of world.rocks) {
    if (r.amount > 0 && Math.hypot(r.x - x, r.y - y) < 22) return true;
  }
  return false;
}

/** Grow terrain, trees, rocks, berry bushes and hares from the world's seed. */
export function generate(world) {
  const rng = world.rng;
  world.terrain = [];
  for (let row = 0; row < WORLD_ROWS; row += 1) {
    for (let col = 0; col < WORLD_COLS; col += 1) {
      // A lake in the north-west and a pond in the south-east, softened by noise.
      const lake = Math.hypot(col - 9, (row - 7) * 1.4);
      const pond = Math.hypot(col - 50, (row - 34) * 1.4);
      const n = rng();
      let tile = 0;
      if (lake < 6.5 + n * 2) tile = WATER;
      else if (pond < 4.5 + n * 1.5) tile = WATER;
      else if ((lake < 8.5 || pond < 6.5) && n < 0.5) tile = SAND;
      world.terrain.push(tile);
    }
  }
  const farFromWater = (x, y) => {
    const c = Math.floor(x / TILE);
    const r = Math.floor(y / TILE);
    for (let dc = -1; dc <= 1; dc += 1) {
      for (let dr = -1; dr <= 1; dr += 1) {
        if (tileAt(world, c + dc, r + dr) === WATER) return false;
      }
    }
    return true;
  };
  const scatter = (count, minDist, place) => {
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < count * 40) {
      tries += 1;
      const x = range(rng, 60, WORLD_W - 60);
      const y = range(rng, 60, WORLD_H - 60);
      if (!farFromWater(x, y)) continue;
      if (Math.hypot(x - WORLD_W / 2, y - WORLD_H / 2) < 90) continue;
      if (place(x, y)) placed += 1;
    }
  };
  world.trees = [];
  scatter(64, 0, (x, y) => {
    if (world.trees.some((t) => Math.hypot(t.x - x, t.y - y) < 46)) return false;
    world.trees.push({ x, y, amount: 3, sway: rng() * Math.PI * 2, kind: KIND_TREE });
    return true;
  });
  world.rocks = [];
  scatter(26, 0, (x, y) => {
    if (world.rocks.some((r) => Math.hypot(r.x - x, r.y - y) < 60)) return false;
    world.rocks.push({ x, y, amount: 3, kind: KIND_ROCK });
    return true;
  });
  world.bushes = [];
  scatter(22, 0, (x, y) => {
    if (world.bushes.some((b) => Math.hypot(b.x - x, b.y - y) < 60)) return false;
    world.bushes.push({ x, y, amount: 3, kind: KIND_BUSH });
    return true;
  });
  world.hares = [];
  for (let i = 0; i < 5; i += 1) {
    world.hares.push({
      x: range(rng, 120, WORLD_W - 120), y: range(rng, 120, WORLD_H - 120),
      dir: rng() * Math.PI * 2, pause: range(rng, 0, 2), hop: 0, alive: true,
    });
  }
  world.wolves = [];
  world.structures = [];
  world.raining = false;
  world.rainUntil = 0;
  world.nextWolfAt = 0;
}

/** Reset a world to a fresh vale with the same seed, player at the meadow camp. */
export function resetWorld(world) {
  world.rng = mulberry32(hashSeed(world.seedText));
  world.time = 0;
  world.day = 1;
  world.score = 0;
  world.gathered = 0;
  world.wolvesBeaten = 0;
  world.elapsed = 0;
  world.messages = [];
  world.gather = null;
  world.player.x = WORLD_W / 2;
  world.player.y = WORLD_H / 2;
  world.player.hp = PLAYER.maxHp;
  world.player.hunger = PLAYER.maxHunger;
  world.player.inv = { wood: 0, stone: 0, berry: 0, meat: 0, torch: 0 };
  world.player.swingTimer = 0;
  world.player.swingCooldown = 0;
  world.player.hurtTimer = 0;
  generate(world);
  world.screen = 'title';
}

function say(world, text) {
  world.messages.push({ text, at: world.elapsed });
  if (world.messages.length > 4) world.messages.shift();
}

function nearCampfire(world, rangePx) {
  return world.structures.some((s) => s.type === 'campfire' && s.lit
    && Math.hypot(s.x - world.player.x, s.y - world.player.y) < rangePx);
}

function nearShelter(world) {
  return world.structures.some((s) => s.type === 'shelter'
    && Math.hypot(s.x - world.player.x, s.y - world.player.y) < 150);
}

function canAfford(inv, cost) {
  return Object.entries(cost).every(([k, v]) => (inv[k] ?? 0) >= v);
}

function pay(inv, cost) {
  for (const [k, v] of Object.entries(cost)) inv[k] -= v;
}

/** Try to raise a structure beside the player. Returns true when it stands. */
export function tryCraft(world, kind) {
  const p = world.player;
  const cost = COST[kind];
  if (!cost || !canAfford(p.inv, cost)) {
    say(world, kind === 'campfire' ? 'Need 5 wood + 3 stone for a campfire.'
      : kind === 'shelter' ? 'Need 8 wood + 4 stone for a shelter.'
        : 'Need 2 wood for a torch.');
    return false;
  }
  pay(p.inv, cost);
  if (kind === 'torch') {
    p.inv.torch += 1;
    say(world, 'Torch lit — wolves keep their distance.');
    return true;
  }
  const angle = p.facing >= 0 ? 0 : Math.PI;
  const x = Math.max(48, Math.min(WORLD_W - 48, p.x + Math.cos(angle) * 56));
  const y = Math.max(48, Math.min(WORLD_H - 48, p.y + 26));
  world.structures.push({ type: kind, x, y, lit: kind === 'campfire' });
  say(world, kind === 'campfire'
    ? 'Campfire built — rest beside it to heal.'
    : 'Shelter built — wolves will not come close at night.');
  return true;
}

/** Eat one berry or one piece of meat, whichever the player has. */
export function tryEat(world) {
  const p = world.player;
  if (p.inv.berry > 0) {
    p.inv.berry -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.berryHunger);
    p.hp = Math.min(PLAYER.maxHp, p.hp + FOOD.berryHp);
    say(world, 'Ate berries (+hunger).');
    return 'eat';
  }
  if (p.inv.meat > 0) {
    p.inv.meat -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.meatHunger);
    p.hp = Math.min(PLAYER.maxHp, p.hp + FOOD.meatHp);
    say(world, 'Ate roast meat (+hunger).');
    return 'eat';
  }
  say(world, 'Nothing to eat — gather berries from bushes.');
  return null;
}

/**
 * The gatherable node nearest to the click point (wx, wy), among the nodes
 * within the player's gather range. A click names the node it means, so the
 * node nearest the click wins — never a nearer node the player did not point at.
 */
function nearestResource(world, x, y) {
  const p = world.player;
  let best = null;
  let bestD = Infinity;
  const consider = (list, kind) => {
    for (const node of list) {
      if (node.amount <= 0) continue;
      if (Math.hypot(node.x - p.x, node.y - p.y) > PLAYER.gatherRange) continue;
      const d = Math.hypot(node.x - x, node.y - y);
      if (d < bestD) { bestD = d; best = { node, kind }; }
    }
  };
  consider(world.trees, KIND_TREE);
  consider(world.rocks, KIND_ROCK);
  consider(world.bushes, KIND_BUSH);
  return best;
}

/** The gatherable node nearest the player, whatever its kind, with its distance. */
export function nearestGatherable(world) {
  const p = world.player;
  let best = null;
  let bestD = Infinity;
  const consider = (list, kind) => {
    for (const node of list) {
      if (node.amount <= 0) continue;
      const d = Math.hypot(node.x - p.x, node.y - p.y);
      if (d < bestD) { bestD = d; best = { node, kind }; }
    }
  };
  consider(world.trees, KIND_TREE);
  consider(world.rocks, KIND_ROCK);
  consider(world.bushes, KIND_BUSH);
  return best === null ? null : { ...best, dist: bestD };
}

function nearestWolf(world) {
  const p = world.player;
  let best = null;
  let bestD = PLAYER.swingRange;
  for (const w of world.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < bestD) { bestD = d; best = w; }
  }
  return best;
}

function spawnWolf(world) {
  const rng = world.rng;
  const edge = Math.floor(rng() * 4);
  const m = 40;
  let x = m;
  let y = m;
  if (edge === 0) { x = range(rng, m, WORLD_W - m); y = m; }
  if (edge === 1) { x = range(rng, m, WORLD_W - m); y = WORLD_H - m; }
  if (edge === 2) { x = m; y = range(rng, m, WORLD_H - m); }
  if (edge === 3) { x = WORLD_W - m; y = range(rng, m, WORLD_H - m); }
  world.wolves.push({
    x, y, hp: WOLF.hp, biteTimer: 0, howl: range(rng, 0, 1), wander: rng() * Math.PI * 2,
  });
}

function stepWolves(world, dt, night) {
  const p = world.player;
  const sheltered = nearShelter(world);
  const lit = p.inv.torch > 0 || nearCampfire(world, 170);
  for (const w of world.wolves) {
    const d = Math.hypot(p.x - w.x, p.y - w.y);
    const speed = (night ? WOLF.nightSpeed : WOLF.speed) * (lit ? 0.85 : 1);
    let dir;
    if (d < WOLF.chaseRange && !(sheltered && night) && !(lit && d < 90)) {
      dir = Math.atan2(p.y - w.y, p.x - w.x);
    } else {
      w.wander += (world.rng() - 0.5) * 2 * dt;
      dir = w.wander;
    }
    const step = speed * dt;
    const nx = w.x + Math.cos(dir) * step;
    const ny = w.y + Math.sin(dir) * step;
    if (!isWaterTile(world, nx, ny)) { w.x = nx; w.y = ny; }
    w.x = Math.max(20, Math.min(WORLD_W - 20, w.x));
    w.y = Math.max(20, Math.min(WORLD_H - 20, w.y));
    w.biteTimer -= dt;
    if (d < 30 && w.biteTimer <= 0 && world.screen === 'play') {
      w.biteTimer = WOLF.biteCooldown;
      p.hp -= WOLF.bite;
      p.hurtTimer = 0.5;
      say(world, 'A wolf bites you! (-12 HP)');
      if (p.hp <= 0) {
        p.hp = 0;
        world.screen = 'over';
      }
    }
  }
}

function stepHares(world, dt) {
  const p = world.player;
  for (const h of world.hares) {
    if (!h.alive) continue;
    h.pause -= dt;
    const d = Math.hypot(p.x - h.x, p.y - h.y);
    if (d < HARE.fleeRange) {
      const dir = Math.atan2(h.y - p.y, h.x - p.x);
      const nx = h.x + Math.cos(dir) * HARE.speed * dt;
      const ny = h.y + Math.sin(dir) * HARE.speed * dt;
      if (!isWaterTile(world, nx, ny)) { h.x = nx; h.y = ny; }
      h.hop += dt * 14;
    } else if (h.pause <= 0) {
      h.dir = world.rng() * Math.PI * 2;
      h.pause = range(world.rng, 1, 3);
      const nx = h.x + Math.cos(h.dir) * 26;
      const ny = h.y + Math.sin(h.dir) * 26;
      if (!isWaterTile(world, nx, ny)) { h.x = nx; h.y = ny; }
      h.hop += 0.6;
    }
    h.x = Math.max(20, Math.min(WORLD_W - 20, h.x));
    h.y = Math.max(20, Math.min(WORLD_H - 20, h.y));
    if (d < 34) {
      h.alive = false;
      p.inv.meat += HARE.meatDrop;
      world.score += 10;
      say(world, 'Caught a hare! +1 meat.');
    }
  }
}

function finishGather(world) {
  const g = world.gather;
  if (!g) return null;
  g.node.amount -= 1;
  world.gathered += 1;
  world.score += 2;
  const p = world.player;
  let sound = 'pickup';
  if (g.kind === KIND_TREE) { p.inv.wood += 1; sound = 'chop'; }
  if (g.kind === KIND_ROCK) { p.inv.stone += 1; sound = 'chop'; }
  if (g.kind === KIND_BUSH) { p.inv.berry += 1; }
  world.gather = null;
  return sound;
}

/**
 * Step the world by dt seconds. `move` is a normalised {x, y} vector and
 * `actions` carries clicks and pressed keys already translated to world space.
 * Returns an event bitmask (EVENT_OVER / EVENT_WIN / EVENT_DAWN) and a sound
 * name for the audio layer, or null.
 */
export function stepWorld(world, dt, move, actions) {
  world.elapsed += dt;
  let events = EVENT_NONE;
  let sound = null;
  const p = world.player;
  if (world.screen !== 'play') return { events, sound };

  // --- clock, weather, wolves at nightfall ---
  const prevTime = world.time;
  world.time += dt / DAY_SECONDS;
  if (world.time >= 1) {
    world.time -= 1;
    world.day += 1;
    events |= EVENT_DAWN;
    sound = 'dawn';
    if (world.day >= WIN_DAY && world.structures.some((s) => s.type === 'shelter')) {
      world.score += 100 * world.day;
      world.screen = 'win';
      events |= EVENT_WIN;
      return { events, sound: 'win' };
    }
    if (world.rng() < 0.45) {
      world.raining = true;
      world.rainUntil = world.elapsed + range(world.rng, 25, 60);
      say(world, 'Rain moves in over the vale.');
    }
  }
  if (world.raining && world.elapsed > world.rainUntil) world.raining = false;
  const phase = phaseName(world.time);
  const night = phase === 'night' || phase === 'dusk';
  if (night && world.elapsed > world.nextWolfAt) {
    const want = Math.min(WOLF.maxAlive, 1 + world.day);
    if (world.wolves.length < want) {
      spawnWolf(world);
      say(world, 'Something howls in the dark…');
    }
    world.nextWolfAt = world.elapsed + range(world.rng, 14, 26);
  }
  if (phase === 'dawn' && prevTime >= PHASE.nightEnd - dt / DAY_SECONDS) {
    world.wolves = [];
  }

  // --- movement (blocked by water, trunks and boulders) ---
  p.moving = move.x !== 0 || move.y !== 0;
  if (p.moving) {
    p.walkPhase += dt * 10;
    if (move.x !== 0) p.facing = move.x > 0 ? 1 : -1;
    const nx = p.x + move.x * PLAYER.speed * dt;
    const ny = p.y + move.y * PLAYER.speed * dt;
    if (!solidAt(world, nx, p.y)) p.x = nx;
    if (!solidAt(world, p.x, ny)) p.y = ny;
    p.x = Math.max(16, Math.min(WORLD_W - 16, p.x));
    p.y = Math.max(16, Math.min(WORLD_H - 16, p.y));
  }
  p.swingCooldown -= dt;
  p.swingTimer -= dt;
  p.hurtTimer -= dt;

  // --- clicks: gather a nearby node, or swing the hatchet at a wolf ---
  for (const click of actions.clicks) {
    const wx = click.x + actions.camera.x;
    const wy = click.y + actions.camera.y;
    if (world.gather) break;
    const wolf = nearestWolf(world);
    if (wolf && Math.hypot(wolf.x - p.x, wolf.y - p.y) < PLAYER.swingRange
      && Math.hypot(wx - wolf.x, wy - wolf.y) < 60) {
      if (p.swingCooldown <= 0) {
        p.swingCooldown = PLAYER.swingCooldown;
        p.swingTimer = 0.25;
        wolf.hp -= PLAYER.swingDamage;
        const kd = Math.atan2(wolf.y - p.y, wolf.x - p.x);
        wolf.x += Math.cos(kd) * 26;
        wolf.y += Math.sin(kd) * 26;
        sound = 'swing';
        if (wolf.hp <= 0) {
          world.wolves = world.wolves.filter((w) => w !== wolf);
          p.inv.meat += WOLF.meatDrop;
          world.wolvesBeaten += 1;
          world.score += 25;
          say(world, 'Wolf driven off! +2 meat.');
          sound = 'wolfDie';
        }
      }
      continue;
    }
    const res = nearestResource(world, wx, wy);
    if (res && Math.hypot(wx - res.node.x, wy - res.node.y) < 46) {
      world.gather = { node: res.node, kind: res.kind, progress: 0 };
    }
  }

  // --- gathering progress ---
  if (world.gather) {
    const g = world.gather;
    const d = Math.hypot(g.node.x - p.x, g.node.y - p.y);
    if (g.node.amount <= 0 || d > PLAYER.gatherRange + 30) {
      world.gather = null;
    } else {
      g.progress += dt / PLAYER.chopSeconds;
      if (g.progress >= 1) sound = finishGather(world) ?? sound;
    }
  }

  // --- pressed keys: eat and craft ---
  for (const key of actions.pressed) {
    const k = key.toLowerCase();
    if (k === 'e') { const s = tryEat(world); if (s) sound = s; }
    if (k === '1') { if (tryCraft(world, 'campfire')) sound = 'craft'; }
    if (k === '2') { if (tryCraft(world, 'torch')) sound = 'craft'; }
    if (k === '3') { if (tryCraft(world, 'shelter')) sound = 'craft'; }
    if (k === 'r' && (world.screen === 'over' || world.screen === 'win')) {
      resetWorld(world);
      world.screen = 'play';
    }
  }

  // --- hunger, starving, and the campfire's warmth ---
  p.hunger = Math.max(0, p.hunger - PLAYER.hungerPerSecond * dt);
  if (p.hunger <= 0) {
    p.hp -= PLAYER.starveHpPerSecond * dt;
    if (p.hp <= 0) {
      p.hp = 0;
      world.screen = 'over';
      events |= EVENT_OVER;
      return { events, sound };
    }
  } else if (nearCampfire(world, 150)) {
    p.hp = Math.min(PLAYER.maxHp, p.hp + PLAYER.campfireHealPerSecond * dt);
  }

  stepWolves(world, dt, night);
  stepHares(world, dt);
  if (world.screen === 'over') events |= EVENT_OVER;
  return { events, sound };
}

/** Score line for the end screens. */
export function scoreLine(world) {
  return `Day ${world.day} · ${world.gathered} gathered · ${world.wolvesBeaten} wolves driven off · ${world.score} points`;
}
