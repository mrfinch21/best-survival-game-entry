// Emberfall Vale — boot and the game loop. One clear job: size the canvas, wire
// input to the world step, draw every frame, and stage a deterministic
// screenshot scene when the page is opened with ?shot=cover|night|dawn.
import { createWorld, resetWorld, stepWorld } from './world.js';
import { createInput, moveVector, endStep } from './input.js';
import { createAudio } from './audio.js';
import { render, cameraFor } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = params.get('seed') || 'emberfall-vale-1';

const world = createWorld(seed);
const input = createInput(canvas);
const audio = createAudio();

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

function handleClicks(world, camera) {
  // Title / end screens: any click starts or restarts.
  if (world.screen === 'title' && input.clicks.length > 0) {
    audio.unlock();
    world.screen = 'play';
    input.clicks.length = 0;
    return { clicks: [], pressed: input.pressed.slice() };
  }
  if ((world.screen === 'over' || world.screen === 'win') && input.clicks.length > 0) {
    resetWorld(world);
    world.screen = 'play';
    input.clicks.length = 0;
    return { clicks: [], pressed: input.pressed.slice() };
  }
  // Bottom-bar craft buttons: translate a click on one into its key.
  const pressed = input.pressed.slice();
  const viewW = canvas.width;
  const viewH = canvas.height;
  const barW = 5 * 62 + 3 * 118 + 24;
  const bx = Math.max(12, (viewW - barW) / 2);
  const by = viewH - 58;
  const clicks = [];
  for (const c of input.clicks) {
    let handled = false;
    if (c.y >= by + 7 && c.y <= by + 39 && c.x >= bx + 12 + 5 * 62) {
      const idx = Math.floor((c.x - (bx + 12 + 5 * 62)) / 118);
      if (idx >= 0 && idx < 3) {
        pressed.push(String(idx + 1));
        handled = true;
      }
    }
    if (!handled) clicks.push(c);
  }
  return { clicks, pressed };
}

const SOUNDS = {
  chop: () => audio.chop(),
  pickup: () => audio.pickup(),
  eat: () => audio.eat(),
  craft: () => audio.craft(),
  swing: () => audio.swing(),
  wolfDie: () => audio.wolfDie(),
  dawn: () => audio.dawn(),
  win: () => audio.win(),
};

let last = performance.now();
let shotStaged = false;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const camera = cameraFor(world, canvas.width, canvas.height);
  const actions = handleClicks(world, camera);
  if (world.screen === 'play') {
    const { sound } = stepWorld(world, dt, moveVector(input), {
      clicks: actions.clicks,
      pressed: actions.pressed,
      camera,
    });
    if (sound && SOUNDS[sound]) SOUNDS[sound]();
  }
  render(ctx, world, canvas.width, canvas.height);
  endStep(input);
  if (!shotName) requestAnimationFrame(frame);
}

// A staged screenshot: run the scene, draw it once, and stop — the frame the
// headless screenshot then captures is the game's own render, deterministic.
if (shotName) {
  const camera = cameraFor(world, canvas.width, canvas.height);
  stageShot(shotName, world, camera);
  render(ctx, world, canvas.width, canvas.height);
  window.__emberfallReady = true;
} else {
  resetWorld(world);
  requestAnimationFrame(frame);
}
