'use strict';
/* Mortar & Mayhem - rendering. Everything is drawn at 400x240 and scaled up with crisp pixels.
   Draw order: ground -> territory glow -> shadows -> ships -> rows back-to-front (walls, castles, cannons, sheep)
   -> flying stuff (chunks, shells, dust, sparks) -> flash -> cursor (ghost piece / ghost cannon / reticle). */
const cv = document.getElementById('game'), ctx = cv.getContext('2d');

function render() {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(Math.round(rnd(-1, 1) * juice.shake), Math.round(rnd(-1, 1) * juice.shake));
  ctx.drawImage(ground, 0, 0);
  drawTerritory();
  drawShadows();
  for (const s of G.ships) drawShip(s);
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) if (walls[ty][tx]) drawWallTile(walls[ty][tx], tx * T, ty * T);
    for (const c of CASTLES) if (c.ty + 1 === ty) drawCastle(c);
    for (const c of G.cannons) if (c.ty === ty) drawCannon(c);
    for (const s of G.sheep) if (!s.flying && Math.floor(s.y / T) === ty) drawSheep(s);
  }
  for (const s of G.sheep) if (s.flying) drawSheep(s);
  for (const c of chunks) { ctx.globalAlpha = c.fade; drawChunk(ctx, c); }
  ctx.globalAlpha = 1;
  drawShells(); drawDust();
  ctx.restore();
  if (juice.flash > 0) { ctx.fillStyle = `rgba(255,230,180,${juice.flash * 0.35})`; ctx.fillRect(0, 0, W, H); }
  drawCursor();
}

function drawTerritory() {
  if (G.phase === 'title') return;
  ctx.fillStyle = G.phase === 'build' || G.phase === 'arm' ? 'rgba(255,214,120,.2)' : 'rgba(255,214,120,.08)';
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) if (inTerritory(tx, ty)) ctx.fillRect(tx * T, ty * T, T, T);
}
function drawShadows() {
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  for (const c of chunks) if (c.z > 1) ctx.fillRect(Math.round(c.x - 1), Math.round(c.y), Math.ceil(c.w), 1);
  for (const s of shots) { const p = shellPos(s); ctx.fillRect(p.x - 2, p.y, 4, 2); }
  for (const s of G.sheep) ctx.fillRect(Math.round(s.x - 4), Math.round(s.y), 8, 1);
}

// ---------- Walls ----------
function drawWallTile(w, px, py) {
  const top = py - WALL_H;
  ctx.fillStyle = '#3d382f'; ctx.fillRect(px, top, T, T);          // dark core shows through holes
  for (const b of w.bricks) {                                       // front face: bottom course only
    if (b.y !== 12) continue;
    const s = b.shade, fx = px + b.x;
    if (b.hp > 0) {
      ctx.fillStyle = `rgb(${110 + s},${103 + s},${90 + s})`; ctx.fillRect(fx, py + T - WALL_H, b.w, WALL_H);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(fx, py + T - WALL_H + 3, b.w, 1); ctx.fillRect(fx + b.w - 1, py + T - WALL_H, 1, WALL_H);
    } else { ctx.fillStyle = '#4a443a'; ctx.fillRect(fx, py + T - 3, b.w, 3); }
  }
  for (const b of w.bricks) {
    if (b.hp <= 0) continue;
    const s = b.shade, bx = px + b.x, by = top + b.y;
    ctx.fillStyle = `rgb(${178 + s},${170 + s},${152 + s})`; ctx.fillRect(bx, by, b.w, b.h);
    ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(bx, by, b.w, 1);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(bx + b.w - 1, by, 1, b.h); ctx.fillRect(bx, by + b.h - 1, b.w, 1);
    if (b.crack) { ctx.fillStyle = '#2b2620'; for (const [cx, cy] of b.crack) ctx.fillRect(bx + cx, by + cy, 1, 1); }
  }
}

// ---------- Castles: a proper keep, a disappointing tower, and a shed ----------
function flag(x, y, claimed) {
  ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x, y, 1, 12);
  ctx.fillStyle = claimed ? '#ff6a1a' : '#e8e4da';                    // white flag when not enclosed
  ctx.fillRect(x + 1, y + Math.round(Math.sin(gameTime * 6 + x)), 7, 4);
}
function drawCastle(c) {
  const x = c.tx * T, y = c.ty * T, claimed = G.claimed.includes(c);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(x + 4, y + 4, 2 * T - 2, 2 * T - 2);
  if (c.kind === 'keep') {
    const tall = 18, top = y + 2 * T - tall - 2 * T + 2;
    ctx.fillStyle = '#857c6c'; ctx.fillRect(x + 1, y + 2 * T - tall, 30, tall);
    ctx.fillStyle = '#b8ae99'; ctx.fillRect(x + 1, top, 30, 30);
    ctx.fillStyle = '#9b927f'; ctx.fillRect(x + 5, top + 4, 22, 22);
    ctx.fillStyle = '#c9c0ab'; for (let i = 0; i < 30; i += 6) { ctx.fillRect(x + 1 + i, top - 2, 3, 3); ctx.fillRect(x + 1 + i, top + 27, 3, 3); }
    ctx.fillStyle = '#2b2620'; ctx.fillRect(x + 13, y + 2 * T - 8, 6, 8);
    flag(x + 16, top - 12, claimed);
  } else if (c.kind === 'tower') {
    ctx.fillStyle = '#7f7666'; ctx.fillRect(x + 6, y + 12, 20, 18);
    ctx.fillStyle = '#aea48f'; ctx.fillRect(x + 6, y - 2, 20, 16);
    ctx.fillStyle = '#c4baa4'; for (let i = 0; i < 20; i += 5) ctx.fillRect(x + 6 + i, y - 4, 3, 3);
    ctx.fillStyle = '#2b2620'; ctx.fillRect(x + 14, y + 24, 4, 6); ctx.fillRect(x + 15, y + 15, 2, 4);
    flag(x + 16, y - 14, claimed);
  } else {                                                            // The Shed
    ctx.fillStyle = '#7a4e2a'; ctx.fillRect(x + 4, y + 14, 24, 14);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 4; i < 28; i += 4) ctx.fillRect(x + i, y + 14, 1, 14);
    ctx.fillStyle = '#8c3b2a'; ctx.fillRect(x + 2, y + 3, 28, 12);
    ctx.fillStyle = '#a5483a'; ctx.fillRect(x + 2, y + 3, 28, 2);
    ctx.fillStyle = '#3a2414'; ctx.fillRect(x + 13, y + 19, 6, 9);
    ctx.fillStyle = '#ffd75e'; ctx.fillRect(x + 17, y + 23, 1, 1);
    flag(x + 26, y - 8, claimed);
  }
}

// ---------- Cannons ----------
function drawCannon(c) {
  const usable = cannonActive(c);
  ctx.globalAlpha = usable ? 1 : 0.55;
  ctx.fillStyle = '#6b4424'; ctx.fillRect(c.x - 5, c.y - 5, 10, 6);
  ctx.fillStyle = '#2a2420'; ctx.fillRect(c.x - 5, c.y, 3, 2); ctx.fillRect(c.x + 2, c.y, 3, 2);
  ctx.save(); ctx.translate(c.x, c.y - 5); ctx.rotate(c.ang);
  ctx.fillStyle = '#26262b'; ctx.fillRect(-2, -2, 10, 4); ctx.fillStyle = '#5a5a63'; ctx.fillRect(-2, -2, 10, 1);
  ctx.restore();
  ctx.globalAlpha = 1;
  if (G.phase === 'battle' && usable && c.reload > 0) {
    ctx.fillStyle = '#000a'; ctx.fillRect(c.x - 5, c.y + 3, 10, 2);
    ctx.fillStyle = '#ffd75e'; ctx.fillRect(c.x - 5, c.y + 3, Math.round(10 * (1 - c.reload / CANNON_RELOAD)), 2);
  }
}

// ---------- Sheep ----------
function drawSheep(s) {
  ctx.save(); ctx.translate(Math.round(s.x), Math.round(s.y - s.z));
  if (s.flying) ctx.rotate(s.rot);
  ctx.scale(s.dir, 1);
  ctx.fillStyle = '#2b2622'; ctx.fillRect(-3, -1, 1, 2); ctx.fillRect(2, -1, 1, 2);       // legs
  ctx.fillStyle = '#f4f1e8'; ctx.fillRect(-4, -5, 8, 5);                                   // fluff
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-3, -6, 6, 1);
  ctx.fillStyle = '#2b2622'; ctx.fillRect(3, -5, 3, 3);                                    // face
  ctx.restore();
  if (s.dazed > 0) {                                                                         // little orbiting stars
    ctx.fillStyle = '#ffd75e';
    for (let k = 0; k < 2; k++) { const a = gameTime * 6 + k * Math.PI; ctx.fillRect(Math.round(s.x + Math.cos(a) * 5), Math.round(s.y - s.z - 8 + Math.sin(a) * 1.5), 1, 1); }
  }
}

// ---------- Ships ----------
function drawShip(s) {
  ctx.save();
  ctx.translate(s.x, s.y + Math.sin(gameTime * 2 + s.len) * 0.8);
  if (s.sinking) { ctx.globalAlpha = Math.max(0, 1 - s.sinking / 2.4); ctx.rotate(s.sinking * 0.3); ctx.scale(1 - s.sinking * 0.15, 1 - s.sinking * 0.15); }
  ctx.rotate(s.ang);
  const L = s.len, Wd = Math.max(6, L * 0.38);
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(-L / 2 + 2, -Wd / 2 + 2, L, Wd);
  ctx.fillStyle = s.hurt > 0 ? '#e0563a' : '#6b4424';
  ctx.beginPath(); ctx.moveTo(-L / 2, -Wd / 2); ctx.lineTo(L / 2 - 4, -Wd / 2); ctx.lineTo(L / 2, 0); ctx.lineTo(L / 2 - 4, Wd / 2); ctx.lineTo(-L / 2, Wd / 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9a6a3a'; ctx.fillRect(-L / 2 + 1.5, -Wd / 2 + 1.5, L - 6, Wd - 3);
  ctx.fillStyle = 'rgba(0,0,0,.2)'; for (let i = -L / 2 + 4; i < L / 2 - 5; i += 4) ctx.fillRect(i, -Wd / 2 + 1.5, 1, Wd - 3);
  if (s.type === 'rowboat') {
    const row = Math.sin(gameTime * 5) * 2;
    ctx.fillStyle = '#4a2e16'; ctx.fillRect(-1 + row, -Wd / 2 - 3, 1, Wd + 6);
    ctx.fillStyle = '#e9c8a0'; ctx.fillRect(-2, -1.5, 3, 3);
  } else {
    const n = s.type === 'flagship' ? 3 : 2;
    for (let k = 1; k <= n; k++) {
      const mx = -L / 2 + k * L / (n + 1);
      ctx.fillStyle = '#efe6d2'; ctx.fillRect(mx - 1.5, -Wd / 2 - 3, 3, Wd + 6);
      ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(mx + 0.5, -Wd / 2 - 3, 1, Wd + 6);
    }
    ctx.fillStyle = '#3a2a5a'; ctx.fillRect(-L / 2 - 4, -1.5, 4, 3);                       // enemy colours
  }
  ctx.restore();
  if (!s.sinking && s.hp < s.max) {                                                        // hull damage pips
    for (let k = 0; k < s.max; k++) { ctx.fillStyle = k < s.hp ? '#9dff8a' : '#552222'; ctx.fillRect(Math.round(s.x - s.max * 1.5 + k * 3), Math.round(s.y + s.len * 0.3 + 4), 2, 2); }
  }
}

// ---------- Shells, dust, sparks ----------
function shellPos(s) { return { x: s.x0 + (s.x1 - s.x0) * s.t, y: s.y0 + (s.y1 - s.y0) * s.t, z: 4 * s.peak * s.t * (1 - s.t) }; }
function drawShells() {
  for (const s of shots) {
    const p = shellPos(s);
    ctx.fillStyle = s.owner === 'enemy' ? '#3a1d1d' : '#111';
    ctx.beginPath(); ctx.arc(p.x, p.y - p.z, s.type === 'mortar' ? 2.5 : 1.6, 0, 6.28); ctx.fill();
    ctx.fillStyle = '#888'; ctx.fillRect(p.x - 1, p.y - p.z - 1, 1, 1);
  }
}
function drawDust() {
  for (const p of dust) {
    const k = 1 - p.life / p.max;
    ctx.globalCompositeOperation = p.fire ? 'lighter' : 'source-over';
    ctx.fillStyle = `rgba(${p.col[0]},${p.col[1]},${p.col[2]},${(p.fire ? 0.9 : 0.45) * k})`;
    ctx.beginPath(); ctx.arc(p.x, p.y - p.z, p.r, 0, 6.28); ctx.fill();
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const p of sparks) { ctx.fillStyle = p.col; ctx.fillRect(Math.round(p.x), Math.round(p.y - p.z), 1, 1); }
  ctx.globalCompositeOperation = 'source-over';
}

// ---------- Cursor: depends on the phase ----------
function drawCursor() {
  if (G.paused || !activePhase()) return;
  if (G.phase === 'build' && G.piece) {
    const cells = pieceCells(), ok = cells.every(([x, y]) => canBuild(x, y));
    for (const [x, y] of cells) {
      ctx.fillStyle = ok ? 'rgba(150,255,150,.5)' : 'rgba(255,90,70,.5)';
      ctx.fillRect(x * T, y * T - WALL_H, T, T);
      ctx.fillStyle = ok ? 'rgba(80,170,80,.55)' : 'rgba(170,50,40,.55)';
      ctx.fillRect(x * T, y * T + T - WALL_H, T, WALL_H);
    }
  } else if (G.phase === 'arm' && G.toPlace > 0) {
    const [tx, ty] = cursorTile(4), ok = canBuild(tx, ty) && inTerritory(tx, ty);
    ctx.strokeStyle = ok ? '#9dff8a' : '#ff6a5a'; ctx.strokeRect(tx * T + 0.5, ty * T + 0.5, T - 1, T - 1);
    ctx.globalAlpha = 0.6; drawCannon({ tx, ty, x: tx * T + 8, y: ty * T + 11, reload: 0, ang: Math.PI }); ctx.globalAlpha = 1;
  } else if (G.phase === 'battle') {
    const ready = G.cannons.some(c => cannonActive(c) && c.reload <= 0);
    ctx.strokeStyle = ready ? 'rgba(255,106,26,.8)' : 'rgba(180,180,180,.5)'; ctx.setLineDash([2, 2]);
    ctx.beginPath(); ctx.arc(cursor.x, cursor.y, 8, 0, 6.28); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#fff';
    ctx.fillRect(cursor.x - 5, cursor.y, 3, 1); ctx.fillRect(cursor.x + 3, cursor.y, 3, 1);
    ctx.fillRect(cursor.x, cursor.y - 5, 1, 3); ctx.fillRect(cursor.x, cursor.y + 3, 1, 3);
  }
}
