// Emberfall Vale — everything the eye sees. One clear job: draw the vale, its
// creatures and structures, the day-night light, the rain, and the HUD in the
// same hand-drawn art, from a world state. It never changes the world.
import { TILE, WORLD_COLS, WORLD_ROWS, WORLD_W, WORLD_H, PLAYER, COST, FOOD, PHASE, WIN_DAY, COLORS, darknessAt, phaseName } from './config.js';
import { scoreLine } from './world.js';

/** The camera that keeps the player centred, clamped to the vale's edges. */
export function cameraFor(world, viewW, viewH) {
  const p = world.player;
  return {
    x: Math.max(0, Math.min(WORLD_W - viewW, p.x - viewW / 2)),
    y: Math.max(0, Math.min(WORLD_H - viewH, p.y - viewH / 2)),
  };
}

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function drawTile(ctx, col, row, world) {
  const tile = world.terrain[row * WORLD_COLS + col];
  const x = col * TILE;
  const y = row * TILE;
  const n = hash2(col, row);
  if (tile === 1) {
    ctx.fillStyle = n < 0.5 ? COLORS.waterDeep : COLORS.waterShallow;
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    const wob = Math.sin(world.elapsed * 1.6 + col * 1.3 + row) * 4;
    ctx.fillRect(x + 6 + wob, y + 10, 12, 2);
    ctx.fillRect(x + 14 - wob, y + 22, 10, 2);
    return;
  }
  if (tile === 2) {
    ctx.fillStyle = COLORS.sand;
    ctx.fillRect(x, y, TILE, TILE);
    return;
  }
  ctx.fillStyle = n < 0.34 ? COLORS.grassA : n < 0.67 ? COLORS.grassB : COLORS.grassC;
  ctx.fillRect(x, y, TILE, TILE);
  if (n > 0.82) {
    ctx.fillStyle = COLORS.meadow;
    ctx.beginPath();
    ctx.arc(x + 8 + n * 14, y + 10 + n * 10, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 20);
  ctx.lineTo(x + 10, y + 12);
  ctx.moveTo(x + 22, y + 26);
  ctx.lineTo(x + 24, y + 18);
  ctx.stroke();
}

function drawTree(ctx, t, world) {
  const sway = Math.sin(world.elapsed * 0.9 + t.sway) * 2;
  ctx.fillStyle = COLORS.trunk;
  ctx.fillRect(t.x - 3, t.y - 2, 6, 12);
  ctx.fillStyle = COLORS.pineDark;
  ctx.beginPath();
  ctx.moveTo(t.x - 16 + sway, t.y);
  ctx.lineTo(t.x + sway, t.y - 34);
  ctx.lineTo(t.x + 16 + sway, t.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.pine;
  ctx.beginPath();
  ctx.moveTo(t.x - 12 + sway, t.y - 8);
  ctx.lineTo(t.x + sway, t.y - 42);
  ctx.lineTo(t.x + 12 + sway, t.y - 8);
  ctx.closePath();
  ctx.fill();
  if (t.amount <= 0) {
    ctx.fillStyle = 'rgba(60,40,20,0.9)';
    ctx.fillRect(t.x - 8, t.y - 4, 16, 6);
  }
}

function drawRock(ctx, r) {
  ctx.fillStyle = COLORS.rockDark;
  ctx.beginPath();
  ctx.ellipse(r.x, r.y + 4, 16, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.rock;
  ctx.beginPath();
  ctx.ellipse(r.x - 2, r.y, 13, 9, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.ellipse(r.x - 6, r.y - 4, 5, 3, -0.4, 0, Math.PI * 2);
  ctx.fill();
  if (r.amount <= 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(r.x, r.y + 2, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBush(ctx, b, world) {
  ctx.fillStyle = COLORS.berryBush;
  ctx.beginPath();
  ctx.arc(b.x - 8, b.y, 10, 0, Math.PI * 2);
  ctx.arc(b.x + 8, b.y, 10, 0, Math.PI * 2);
  ctx.arc(b.x, b.y - 7, 11, 0, Math.PI * 2);
  ctx.fill();
  if (b.amount > 0) {
    ctx.fillStyle = COLORS.berry;
    for (let i = 0; i < 3; i += 1) {
      const a = world.elapsed * 0.5 + i * 2.1;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 8, b.y + Math.sin(a) * 5 - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCampfire(ctx, s, world) {
  ctx.fillStyle = '#5a4632';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + 6, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3d2f1e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s.x - 12, s.y + 2);
  ctx.lineTo(s.x + 12, s.y + 8);
  ctx.moveTo(s.x + 12, s.y + 2);
  ctx.lineTo(s.x - 12, s.y + 8);
  ctx.stroke();
  ctx.lineWidth = 1;
  if (s.lit) {
    const f = Math.sin(world.elapsed * 9 + s.x) * 3;
    ctx.fillStyle = COLORS.fireEdge;
    ctx.beginPath();
    ctx.moveTo(s.x - 10, s.y + 4);
    ctx.quadraticCurveTo(s.x - 4, s.y - 22 + f, s.x, s.y - 26);
    ctx.quadraticCurveTo(s.x + 6, s.y - 20 + f, s.x + 10, s.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.fireMid;
    ctx.beginPath();
    ctx.moveTo(s.x - 6, s.y + 4);
    ctx.quadraticCurveTo(s.x - 2, s.y - 14, s.x, s.y - 17);
    ctx.quadraticCurveTo(s.x + 3, s.y - 12, s.x + 6, s.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.fireCore;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 4 + Math.sin(world.elapsed * 12) * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShelter(ctx, s) {
  ctx.fillStyle = COLORS.shelterWood;
  ctx.fillRect(s.x - 26, s.y - 6, 52, 22);
  ctx.fillStyle = COLORS.shelterRoof;
  ctx.beginPath();
  ctx.moveTo(s.x - 32, s.y - 4);
  ctx.lineTo(s.x, s.y - 34);
  ctx.lineTo(s.x + 32, s.y - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2c1e12';
  ctx.fillRect(s.x - 8, s.y - 2, 16, 18);
  ctx.fillStyle = 'rgba(255,210,62,0.85)';
  ctx.fillRect(s.x - 5, s.y + 2, 10, 6);
}

function drawPlayer(ctx, p, world) {
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : 0;
  const hurt = p.hurtTimer > 0;
  ctx.save();
  if (hurt) ctx.globalAlpha = 0.55 + 0.45 * Math.sin(world.elapsed * 30);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 12, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak and hood of Wren the forager.
  ctx.fillStyle = COLORS.cloak;
  ctx.beginPath();
  ctx.moveTo(p.x - 11, p.y + 10);
  ctx.quadraticCurveTo(p.x - 13, p.y - 6 + bob, p.x, p.y - 10 + bob);
  ctx.quadraticCurveTo(p.x + 13, p.y - 6 + bob, p.x + 11, p.y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.cloakDark;
  ctx.fillRect(p.x - 11, p.y + 6, 22, 4);
  ctx.fillStyle = COLORS.hood;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 12 + bob, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.x + p.facing * 3, p.y - 11 + bob, 5, 0, Math.PI * 2);
  ctx.fill();
  // Hatchet in hand, raised while swinging.
  const swing = p.swingTimer > 0 ? -1.2 + (0.25 - p.swingTimer) * 4 : -0.5;
  ctx.strokeStyle = '#7a5a34';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x + p.facing * 8, p.y + 2);
  ctx.lineTo(p.x + p.facing * 8 + Math.cos(swing) * 12, p.y + 2 + Math.sin(swing) * 12);
  ctx.stroke();
  ctx.fillStyle = '#b9bec6';
  ctx.beginPath();
  ctx.arc(p.x + p.facing * 8 + Math.cos(swing) * 14, p.y + 2 + Math.sin(swing) * 14, 4, 0, Math.PI * 2);
  ctx.fill();
  // Torch glow in hand when one is carried.
  if (p.inv.torch > 0) {
    ctx.fillStyle = COLORS.fireCore;
    ctx.beginPath();
    ctx.arc(p.x - p.facing * 10, p.y - 6, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Gathering progress ring.
  if (world.gather) {
    const g = world.gather;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(g.node.x, g.node.y - 26, 12, -Math.PI / 2, -Math.PI / 2 + g.progress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawWolf(ctx, w, world) {
  const wag = Math.sin(world.elapsed * 6 + w.howl * 9) * 4;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(w.x, w.y + 10, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.wolfFur;
  ctx.beginPath();
  ctx.ellipse(w.x, w.y, 18, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(w.x + 16, w.y - 4, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.wolfDark;
  ctx.beginPath();
  ctx.moveTo(w.x + 10, w.y - 10);
  ctx.lineTo(w.x + 13, w.y - 18);
  ctx.lineTo(w.x + 16, w.y - 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COLORS.wolfDark;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w.x - 16, w.y + 2);
  ctx.quadraticCurveTo(w.x - 26, w.y - 2, w.x - 24, w.y - 8 + wag);
  ctx.stroke();
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath();
  ctx.arc(w.x + 18, w.y - 6, 2, 0, Math.PI * 2);
  ctx.fill();
  // Health pips above a wounded wolf.
  if (w.hp < 50) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(w.x - 14, w.y - 26, 28, 4);
    ctx.fillStyle = '#e0492f';
    ctx.fillRect(w.x - 14, w.y - 26, 28 * (w.hp / 50), 4);
  }
}

function drawHare(ctx, h) {
  const hop = Math.abs(Math.sin(h.hop)) * 4;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(h.x, h.y + 7, 8, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.hareFur;
  ctx.beginPath();
  ctx.ellipse(h.x, h.y - hop, 10, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(h.x + 8, h.y - 4 - hop, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(h.x + 6, h.y - 12 - hop, 2, 6, -0.3, 0, Math.PI * 2);
  ctx.ellipse(h.x + 10, h.y - 12 - hop, 2, 6, 0.3, 0, Math.PI * 2);
  ctx.fill();
}

let nightCanvas = null;
let nightCtx = null;

function drawNight(ctx, world, viewW, viewH, camera) {
  const dark = darknessAt(world.time);
  if (dark <= 0.01) return;
  // The dark overlay lives on its own offscreen canvas: punching light holes
  // with destination-out there erases only the overlay, never the world
  // beneath it (punching on the main canvas would eat the player and tiles).
  if (!nightCanvas || nightCanvas.width !== viewW || nightCanvas.height !== viewH) {
    nightCanvas = document.createElement('canvas');
    nightCanvas.width = viewW;
    nightCanvas.height = viewH;
    nightCtx = nightCanvas.getContext('2d');
  }
  nightCtx.clearRect(0, 0, viewW, viewH);
  nightCtx.globalCompositeOperation = 'source-over';
  nightCtx.fillStyle = `rgba(8,12,38,${dark.toFixed(3)})`;
  nightCtx.fillRect(0, 0, viewW, viewH);
  nightCtx.globalCompositeOperation = 'destination-out';
  const glow = (x, y, radius, strength) => {
    const gx = x - camera.x;
    const gy = y - camera.y;
    const grad = nightCtx.createRadialGradient(gx, gy, 8, gx, gy, radius);
    grad.addColorStop(0, `rgba(0,0,0,${strength})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    nightCtx.fillStyle = grad;
    nightCtx.beginPath();
    nightCtx.arc(gx, gy, radius, 0, Math.PI * 2);
    nightCtx.fill();
  };
  glow(world.player.x, world.player.y, world.player.inv.torch > 0 ? 190 : 120, 0.95);
  for (const s of world.structures) {
    if (s.type === 'campfire' && s.lit) glow(s.x, s.y, 210, 0.95);
    if (s.type === 'shelter') glow(s.x, s.y, 120, 0.8);
  }
  ctx.drawImage(nightCanvas, 0, 0);
}

function drawRain(ctx, world, viewW, viewH) {
  if (!world.raining) return;
  ctx.strokeStyle = 'rgba(180,200,230,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 60; i += 1) {
    const x = ((i * 173 + world.elapsed * 420) % (viewW + 40)) - 20;
    const y = (i * 97 + world.elapsed * 640) % viewH;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y + 14);
  }
  ctx.stroke();
}

function heart(ctx, x, y, fill) {
  ctx.fillStyle = fill ? '#e0492f' : 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.moveTo(x, y + 5);
  ctx.bezierCurveTo(x - 7, y - 2, x - 3, y - 8, x, y - 3);
  ctx.bezierCurveTo(x + 3, y - 8, x + 7, y - 2, x, y + 5);
  ctx.fill();
}

function drawHud(ctx, world, viewW, viewH) {
  const p = world.player;
  ctx.save();
  // Top-left panel: health hearts and hunger.
  ctx.fillStyle = 'rgba(20,26,18,0.72)';
  ctx.beginPath();
  ctx.roundRect(12, 12, 218, 64, 10);
  ctx.fill();
  for (let i = 0; i < 5; i += 1) {
    const hp = p.hp - i * 20;
    heart(ctx, 30 + i * 22, 32, hp > 0);
    if (hp > 0 && hp < 20) {
      ctx.fillStyle = 'rgba(20,26,18,0.72)';
      ctx.fillRect(30 + i * 22, 24, 11, 8);
    }
  }
  ctx.fillStyle = '#f2c89b';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('HP', 196, 34);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.roundRect(28, 50, 150, 10, 5);
  ctx.fill();
  ctx.fillStyle = p.hunger < 25 ? '#e0492f' : '#ffb13e';
  ctx.beginPath();
  ctx.roundRect(28, 50, Math.max(10, 150 * (p.hunger / PLAYER.maxHunger)), 10, 5);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.fillText('HUNGER', 184, 59);

  // Top-centre: day, sun dial and weather.
  const cx = viewW / 2;
  ctx.fillStyle = 'rgba(20,26,18,0.72)';
  ctx.beginPath();
  ctx.roundRect(cx - 92, 12, 184, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${world.day} — ${phaseName(world.time)}${world.raining ? ' · rain' : ''}`, cx, 32);
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, 50, 7, 0, Math.PI * 2);
  ctx.stroke();
  const ang = -Math.PI / 2 + world.time * Math.PI * 2;
  ctx.fillStyle = phaseName(world.time) === 'night' ? '#cfd8ff' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(cx + Math.cos(ang) * 7, 50 + Math.sin(ang) * 7, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'left';

  // Objective line under the day panel.
  const hasShelter = world.structures.some((s) => s.type === 'shelter');
  const hasFire = world.structures.some((s) => s.type === 'campfire');
  const objective = world.day >= WIN_DAY ? 'Survive to dawn with your shelter!'
    : !hasFire ? 'Gather 5 wood + 3 stone, then press 1 to build a campfire'
      : !hasShelter ? 'Gather 8 wood + 4 stone, then press 3 to build a shelter'
        : `Shelter ready — survive until dawn of Day ${WIN_DAY}`;
  ctx.fillStyle = 'rgba(20,26,18,0.6)';
  ctx.font = '12px system-ui, sans-serif';
  const ow = ctx.measureText(objective).width + 20;
  ctx.beginPath();
  ctx.roundRect(cx - ow / 2, 70, ow, 22, 8);
  ctx.fill();
  ctx.fillStyle = '#e8f0d8';
  ctx.textAlign = 'center';
  ctx.fillText(objective, cx, 85);
  ctx.textAlign = 'left';

  // Bottom inventory bar with craft buttons.
  const slots = [
    { label: 'WOOD', n: p.inv.wood, color: '#8a6a44' },
    { label: 'STONE', n: p.inv.stone, color: '#8d8d94' },
    { label: 'BERRY', n: p.inv.berry, color: '#d84a5a' },
    { label: 'MEAT', n: p.inv.meat, color: '#c96f2e' },
    { label: 'TORCH', n: p.inv.torch, color: '#ffd23e' },
  ];
  const barW = slots.length * 62 + 3 * 118 + 24;
  const bx = Math.max(12, (viewW - barW) / 2);
  const by = viewH - 58;
  ctx.fillStyle = 'rgba(20,26,18,0.78)';
  ctx.beginPath();
  ctx.roundRect(bx, by, barW, 46, 10);
  ctx.fill();
  slots.forEach((s, i) => {
    const x = bx + 12 + i * 62;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(x, by + 7, 52, 32, 6);
    ctx.fill();
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(x + 12, by + 23, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(String(s.n), x + 24, by + 27);
    ctx.fillStyle = '#cdd8c2';
    ctx.font = '9px system-ui, sans-serif';
    ctx.fillText(s.label, x + 4, by + 16);
  });
  const crafts = [
    { key: '1', label: 'Campfire', cost: COST.campfire, afford: p.inv.wood >= 5 && p.inv.stone >= 3 },
    { key: '2', label: 'Torch', cost: COST.torch, afford: p.inv.wood >= 2 },
    { key: '3', label: 'Shelter', cost: COST.shelter, afford: p.inv.wood >= 8 && p.inv.stone >= 4 },
  ];
  crafts.forEach((c, i) => {
    const x = bx + 12 + slots.length * 62 + i * 118;
    ctx.fillStyle = c.afford ? '#3f7a3a' : 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.roundRect(x, by + 7, 108, 32, 6);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(`[${c.key}] ${c.label}`, x + 8, by + 20);
    ctx.fillStyle = '#d8e4c8';
    ctx.font = '9px system-ui, sans-serif';
    const costText = Object.entries(c.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
    ctx.fillText(costText, x + 8, by + 33);
  });

  // Eat hint.
  ctx.fillStyle = 'rgba(20,26,18,0.6)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('[E] eat berry/meat   ·   click a tree, rock or bush to gather   ·   click a wolf to swing', 14, viewH - 66);

  // Toasts.
  ctx.font = '13px system-ui, sans-serif';
  world.messages.slice(-3).forEach((m, i) => {
    const age = world.elapsed - m.at;
    if (age > 6) return;
    ctx.globalAlpha = Math.max(0, 1 - (age - 4) / 2);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(m.text, 14, viewH - 92 - (2 - i) * 18);
  });
  ctx.globalAlpha = 1;
  ctx.restore();
  return { bar: { x: bx, y: by, w: barW, h: 46 } };
}

function overlay(ctx, viewW, viewH, title, lines, accent) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,10,0.72)';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.fillStyle = accent;
  ctx.font = 'bold 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, viewW / 2, viewH / 2 - 70);
  ctx.fillStyle = '#f2e8c8';
  ctx.font = '16px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, viewW / 2, viewH / 2 - 28 + i * 26);
  });
  ctx.restore();
}

/** Draw one frame of the game: world, light, rain, HUD and any overlay. */
export function render(ctx, world, viewW, viewH) {
  const camera = cameraFor(world, viewW, viewH);
  ctx.save();
  ctx.fillStyle = '#233d1e';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.translate(-camera.x, -camera.y);
  const c0 = Math.max(0, Math.floor(camera.x / TILE) - 1);
  const c1 = Math.min(WORLD_COLS - 1, Math.ceil((camera.x + viewW) / TILE) + 1);
  const r0 = Math.max(0, Math.floor(camera.y / TILE) - 1);
  const r1 = Math.min(WORLD_ROWS - 1, Math.ceil((camera.y + viewH) / TILE) + 1);
  for (let row = r0; row <= r1; row += 1) {
    for (let col = c0; col <= c1; col += 1) drawTile(ctx, col, row, world);
  }
  const inView = (x, y) => x > camera.x - 60 && x < camera.x + viewW + 60
    && y > camera.y - 60 && y < camera.y + viewH + 60;
  const drawables = [];
  for (const s of world.structures) if (inView(s.x, s.y)) drawables.push({ y: s.y, fn: () => (s.type === 'campfire' ? drawCampfire(ctx, s, world) : drawShelter(ctx, s)) });
  for (const b of world.bushes) if (b.amount > 0 && inView(b.x, b.y)) drawables.push({ y: b.y, fn: () => drawBush(ctx, b, world) });
  for (const r of world.rocks) if (r.amount > 0 && inView(r.x, r.y)) drawables.push({ y: r.y, fn: () => drawRock(ctx, r) });
  for (const h of world.hares) if (h.alive && inView(h.x, h.y)) drawables.push({ y: h.y, fn: () => drawHare(ctx, h) });
  for (const w of world.wolves) if (inView(w.x, w.y)) drawables.push({ y: w.y, fn: () => drawWolf(ctx, w, world) });
  for (const t of world.trees) if (t.amount > 0 && inView(t.x, t.y)) drawables.push({ y: t.y, fn: () => drawTree(ctx, t, world) });
  drawables.push({ y: world.player.y, fn: () => drawPlayer(ctx, world.player, world) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  ctx.restore();

  drawNight(ctx, world, viewW, viewH, camera);
  drawRain(ctx, world, viewW, viewH);
  const hud = drawHud(ctx, world, viewW, viewH);

  if (world.screen === 'title') {
    overlay(ctx, viewW, viewH, 'EMBERFALL VALE', [
      'A forager\'s survival in a valley that never stays friendly.',
      'WASD / arrows to walk · click trees, rocks and bushes to gather',
      'Keys 1 / 2 / 3 craft a campfire, a torch, a shelter · E eats',
      'Build a campfire, raise a shelter, and live to the dawn of Day 3.',
      'Beware the wolves — they hunt after dark.',
      '',
      'Click anywhere to begin',
    ], '#ffd23e');
  } else if (world.screen === 'over') {
    overlay(ctx, viewW, viewH, 'THE VALE CLAIMS YOU', [
      scoreLine(world),
      'The cold and the wolves do not forgive an empty belly.',
      '',
      'Press R to try again',
    ], '#e0492f');
  } else if (world.screen === 'win') {
    overlay(ctx, viewW, viewH, 'YOU SURVIVED THE VALE', [
      scoreLine(world),
      'Three dawns, one warm fire, and a roof that held.',
      'Wren the forager lives to tell the tale.',
      '',
      'Press R to play again',
    ], '#ffd23e');
  }
  return { camera, hud };
}
