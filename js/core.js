'use strict';
/* Mortar & Mayhem - core: constants, terrain, walls, particles and destruction.
   Coordinates: everything lives on a ground plane (x, y) plus a height z, and is drawn at (x, y - z).
   Wall tops sit WALL_H pixels above the ground plane, so a click on a wall top is at (x, groundY - WALL_H).
   "Code shall remain understandable to whichever AI inherits this mess." */

const W = 400, H = 240, T = 16, COLS = 25, ROWS = 15, WALL_H = 7;
const P = { gravity: 420, force: 1, chunks: 1.5, dust: 1, wind: 8 };   // physics feel, tuned in the sandbox
const LIMITS = { chunks: 700, dust: 600, sparks: 400 };                // particle caps keep the browser happy

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const hypot = Math.hypot;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const inMap = (tx, ty) => tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS;

const ground = document.createElement('canvas'); ground.width = W; ground.height = H;
const gctx = ground.getContext('2d');   // terrain + baked rubble and scorch marks live here forever

let walls = [];                          // walls[ty][tx] = null | { bricks, alive, total }
let chunks = [], dust = [], sparks = [], shots = [];
const juice = { shake: 0, hitstop: 0, flash: 0 };
let gameTime = 0;

// ===================== Terrain =====================
const coastX = y => (6.2 + Math.sin(y / T * 0.55) * 0.9 + Math.sin(y / T * 1.7 + 1) * 0.4) * T;
function terrainAt(x, y) {                // 0 water, 1 sand, 2 grass
  const c = coastX(y);
  return x < c ? 0 : x < c + 20 ? 1 : 2;
}
const isWaterTile = (tx, ty) => terrainAt(tx * T + 8, ty * T + 8) === 0;

function paintGround() {
  const img = gctx.createImageData(W, H), d = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = terrainAt(x, y), n = Math.random(), c = coastX(y);
    let r, g, b;
    if (t === 0) {
      if (x > c - 2) [r, g, b] = [220, 235, 240];                                              // surf line
      else if (Math.sin(x * 0.18 + y * 0.9) > 0.93 && n > 0.3) [r, g, b] = [70, 128, 175];     // wave glints
      else [r, g, b] = [22 + n * 8, 62 + n * 10, 108 + n * 12];
    } else if (t === 1) [r, g, b] = [204 + n * 24, 170 + n * 18, 102 + n * 14];
    else if (n > 0.975) [r, g, b] = [42, 92, 38];                                              // grass tufts
    else [r, g, b] = [72 + n * 16, 128 + n * 18, 54 + n * 12];
    const i = (y * W + x) * 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
  }
  gctx.putImageData(img, 0, 0);
}

// ===================== Walls (grid for gameplay, bricks for looks) =====================
function makeWall() {
  const bricks = [];
  for (let r = 0; r < 4; r++) {           // 4 courses, every other one offset by half a brick
    for (let x = r % 2 ? -4 : 0; x < T; x += 8) {
      const x0 = Math.max(0, x), x1 = Math.min(T, x + 8);
      bricks.push({ x: x0, y: r * 4, w: x1 - x0, h: 4, hp: 2, shade: rnd(-14, 14), crack: null });
    }
  }
  return { bricks, alive: bricks.length, total: bricks.length };
}
function clearWalls() { walls = Array.from({ length: ROWS }, () => Array(COLS).fill(null)); }
const wallAt = (x, y) => walls[Math.floor(y / T)]?.[Math.floor(x / T)] || null;

// Is there a standing brick at this ground-plane point? (holes in damaged walls let debris through)
function solidAt(x, y) {
  const w = wallAt(x, y); if (!w) return false;
  const lx = x - Math.floor(x / T) * T, ly = y - Math.floor(y / T) * T;
  for (const b of w.bricks) if (b.hp > 0 && lx >= b.x && lx < b.x + b.w && ly >= b.y && ly < b.y + b.h) return true;
  return false;
}
const groundZ = (x, y) => solidAt(x, y) ? WALL_H : 0;

function makeCrack(b) {                   // a little jagged pixel path across the brick
  const pts = []; let x = Math.floor(rnd(1, b.w - 1)), y = 0;
  while (y < b.h) { pts.push([x, y]); x = clamp(x + (Math.random() < 0.5 ? -1 : 1), 0, b.w - 1); y++; }
  return pts;
}

// ===================== Particles =====================
function addChunk(c) { if (chunks.length < LIMITS.chunks) chunks.push({ rot: rnd(0, 6.28), vr: rnd(-12, 12), fade: 1, ...c }); }
function addDust(x, y, z, n, col = [201, 191, 174], spread = 1) {
  for (let i = 0; i < n && dust.length < LIMITS.dust; i++) {
    const a = rnd(0, 6.28), s = rnd(5, 40) * spread;
    dust.push({ x, y, z: z + rnd(0, 4), vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6, vz: rnd(5, 30),
      r: rnd(2, 5), grow: rnd(4, 10), life: 0, max: rnd(0.9, 2.2), col });
  }
}
function addSparks(x, y, z, n, hot = true) {
  for (let i = 0; i < n && sparks.length < LIMITS.sparks; i++) {
    const a = rnd(0, 6.28), s = rnd(40, 170);
    sparks.push({ x, y, z, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7, vz: rnd(30, 160),
      life: 0, max: rnd(0.2, 0.6), col: hot ? (Math.random() < 0.5 ? '#ffd75e' : '#ff7a1a') : '#e8f6ff' });
  }
}
function addFire(x, y, size) {             // short-lived fireball blobs, drawn additively
  for (let i = 0; i < 6 * size && dust.length < LIMITS.dust; i++)
    dust.push({ x: x + rnd(-3, 3) * size, y: y + rnd(-2, 2) * size, z: rnd(0, 6), vx: rnd(-20, 20), vy: rnd(-12, 12), vz: rnd(10, 40),
      r: rnd(2, 4) * size, grow: -4, life: 0, max: rnd(0.15, 0.35), col: [255, 150 + rnd(0, 80), 40], fire: true });
}
function splashFx(x, y, big) {
  addSparks(x, y, 0, big ? 40 : 18, false);
  addDust(x, y, 0, big ? 14 : 6, [225, 240, 248], 0.6);
  sound.splash(big);
}
function scorch(x, y, r) {
  const g = gctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(25,18,10,.55)'); g.addColorStop(1, 'rgba(25,18,10,0)');
  gctx.fillStyle = g; gctx.beginPath(); gctx.arc(x, y, r, 0, 6.28); gctx.fill();
}
function rubblePile(px, py, n = 18) {      // baked into the ground, costs nothing per frame
  gctx.fillStyle = 'rgba(40,34,26,.45)'; gctx.fillRect(px + 1, py + 2, T - 2, T - 3);
  for (let i = 0; i < n; i++) {
    const s = rnd(-20, 20) | 0;
    gctx.fillStyle = `rgb(${120 + s},${113 + s},${100 + s})`;
    gctx.fillRect(px + rnd(1, T - 3) | 0, py + rnd(2, T - 3) | 0, rnd(1, 3.5) | 0, rnd(1, 3) | 0);
  }
}

// ===================== Impacts & destruction =====================
// Every shell (yours and theirs) lands here. game.js supplies hitShips / hitCannons / hitSheep / onBricksSmashed.
function impact(x, y, type, owner) {
  const big = type === 'mortar';
  const R = owner === 'enemy' ? 11 : big ? 22 : 13, F = (big ? 1.6 : 1) * P.force;
  juice.shake = Math.min(9, juice.shake + (owner === 'enemy' ? 2.5 : big ? 6 : 3.5));
  juice.hitstop = big ? 0.07 : 0.03; juice.flash = owner === 'enemy' ? 0.12 : 0.25;

  hitCannons(x, y, R, owner);
  hitSheep(x, y, R);
  if (hitShips(x, y, R, big ? 2 : 1, owner)) {
    addFire(x, y, 1.2); addSparks(x, y, 2, 14); addDust(x, y, 2, 6, [90, 82, 74]); sound.boom(big); return;
  }
  const onWall = wallAt(x, y + WALL_H);
  if (!onWall && terrainAt(x, y) === 0) { splashFx(x, y, big); return; }
  sound.boom(big);

  let removed = 0;
  const tx0 = Math.floor((x - R) / T), tx1 = Math.floor((x + R) / T);
  const ty0 = Math.floor((y + WALL_H - R) / T), ty1 = Math.floor((y + WALL_H + R) / T);
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    const w = walls[ty]?.[tx]; if (!w) continue;
    const px = tx * T, py = ty * T;
    for (const b of w.bricks) {
      if (b.hp <= 0) continue;
      const d = hypot(px + b.x + b.w / 2 - x, py - WALL_H + b.y + b.h / 2 - y);
      if (d > R) continue;
      const k = 1 - d / R;
      b.hp -= k > 0.55 ? 2 : Math.random() < k * 1.6 ? 1 : 0;   // centre shatters, edges crack
      if (b.hp === 1 && !b.crack) b.crack = makeCrack(b);
      if (b.hp <= 0) { w.alive--; removed++; brickChunks(b, px, py, x, y, k, F); }
    }
    if (w.alive < w.total * 0.4) collapse(tx, ty);
  }
  onBricksSmashed(removed);

  if (!onWall) scorch(x, y, R * 0.8);
  const z = onWall ? WALL_H : 0, gy = y + z;
  addFire(x, gy, big ? 1.6 : 1);
  addSparks(x, gy, z, (big ? 26 : 12) + removed);
  addDust(x, gy, z, Math.round(((big ? 14 : 7) + removed * 2.5) * P.dust), undefined, big ? 1.5 : 1);
}
function brickChunks(b, px, py, ex, ey, k, F) {
  const cx = px + b.x + b.w / 2, cy = py - WALL_H + b.y + b.h / 2;   // brick centre in screen space
  const col = [168 + b.shade, 160 + b.shade, 144 + b.shade];
  const base = Math.atan2(cy - ey, cx - ex), d = hypot(cx - ex, cy - ey);
  const pieces = 1 + Math.round(P.chunks * rnd(1.5, 3.5));
  for (let i = 0; i < pieces; i++) {
    const big = i === 0, a = (d < 1 ? rnd(0, 6.28) : base) + rnd(-0.7, 0.7);
    const sp = (30 + 130 * F * k) * rnd(0.5, 1.2) * (big ? 0.7 : 1);
    addChunk({ x: cx, y: cy + WALL_H, z: WALL_H, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7,
      vz: rnd(50, 150) * F * (0.5 + k) * (big ? 0.8 : 1), vr: rnd(-14, 14),
      w: big ? Math.min(b.w, rnd(3, 5)) : rnd(1, 2.2), h: big ? rnd(2, 3.5) : rnd(1, 2), col });
  }
}
function collapse(tx, ty) {
  const w = walls[ty][tx], px = tx * T, py = ty * T;
  for (const b of w.bricks) {
    if (b.hp <= 0) continue;
    addChunk({ x: px + b.x + b.w / 2, y: py + b.y + b.h / 2, z: rnd(2, WALL_H), vx: rnd(-35, 35), vy: rnd(-20, 30), vz: rnd(0, 70),
      vr: rnd(-8, 8), w: Math.min(b.w, rnd(3, 5)), h: rnd(2, 3.5), col: [150 + b.shade, 143 + b.shade, 128 + b.shade] });
  }
  rubblePile(px, py);
  walls[ty][tx] = null;
  addDust(px + T / 2, py + T / 2, 2, Math.round(22 * P.dust), undefined, 1.3);
  juice.shake = Math.min(9, juice.shake + 2.5);
  sound.rumble();
  onWallCollapsed(tx, ty);
}

// ===================== Particle update =====================
function bounceOffWall(c, axis) {         // chunk hit the side of a wall: reflect, lose energy, puff a little
  const v = axis === 'x' ? 'vx' : 'vy', speed = Math.abs(c[v]);
  c[v] *= -0.45; c.vr *= -0.6;
  if (speed > 40 && c.w > 2) addDust(c.x, c.y, c.z, 1, undefined, 0.3);
}
function updateParticles(dt) {
  for (let i = chunks.length - 1; i >= 0; i--) {
    const c = chunks[i];
    if (c.settled) { c.fade -= dt * 1.5; if (c.fade <= 0) chunks.splice(i, 1); continue; }
    c.vz -= P.gravity * dt; c.z += c.vz * dt; c.rot += c.vr * dt;
    // Move one axis at a time so a chunk can slide along a wall after bouncing off it.
    // Only chunks lower than the wall top collide, and only when entering a brick from outside.
    const nx = c.x + c.vx * dt, ny = c.y + c.vy * dt, low = c.z < WALL_H - 0.5, inside = solidAt(c.x, c.y);
    if (low && !inside && solidAt(nx, c.y)) bounceOffWall(c, 'x'); else c.x = nx;
    if (low && !inside && solidAt(c.x, ny)) bounceOffWall(c, 'y'); else c.y = ny;
    if (c.x < -10 || c.x > W + 10 || c.y < -10 || c.y > H + 20) { chunks.splice(i, 1); continue; }
    let gz = groundZ(c.x, c.y);
    if (gz > 0 && c.z < gz - 2) gz = 0;           // already below the wall top: it's beside the wall
    if (c.z <= gz) {
      if (gz === 0 && terrainAt(c.x, c.y) === 0) {   // plop
        if (c.w > 2.5) addSparks(c.x, c.y, 0, 3, false);
        chunks.splice(i, 1); continue;
      }
      c.z = gz; c.vz *= -0.35; c.vx *= 0.55; c.vy *= 0.55; c.vr *= 0.5;
      if (Math.abs(c.vz) < 18 && hypot(c.vx, c.vy) < 10) {
        if (gz === 0) { drawChunk(gctx, c, 0.85); chunks.splice(i, 1); }   // bake into ground forever
        else c.settled = true;                                              // resting on a wall top: fade
      }
    }
  }
  for (let i = dust.length - 1; i >= 0; i--) {
    const p = dust[i]; p.life += dt;
    if (p.life >= p.max) { dust.splice(i, 1); continue; }
    p.vx += (P.wind - p.vx) * dt * 0.8; p.vy *= 1 - dt * 1.5; p.vz *= 1 - dt * 2;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r = Math.max(0.5, p.r + p.grow * dt);
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i]; p.life += dt;
    p.vz -= P.gravity * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.life >= p.max || p.z < 0) sparks.splice(i, 1);
  }
  juice.shake = Math.max(0, juice.shake - dt * 28); juice.flash = Math.max(0, juice.flash - dt * 3);
}

// Shared with render.js and used to bake rubble into the ground canvas
function drawChunk(c2, c, dark = 1) {
  const [r, g, b] = c.col;
  c2.fillStyle = `rgb(${r * dark | 0},${g * dark | 0},${b * dark | 0})`;
  const sx = c.x, sy = c.y - c.z;
  if (c.w < 3) { c2.fillRect(Math.round(sx), Math.round(sy), Math.ceil(c.w), Math.ceil(c.h)); return; }
  c2.save(); c2.translate(sx, sy); c2.rotate(c.rot);
  c2.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
  c2.fillStyle = 'rgba(255,255,255,.25)'; c2.fillRect(-c.w / 2, -c.h / 2, c.w, 1);
  c2.restore();
}
