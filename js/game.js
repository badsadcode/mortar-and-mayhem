'use strict';
/* Mortar & Mayhem - game rules: phases, wall pieces, territory, cannons, ships, sheep... and jokes.
   Round loop:  ARM (place cannons) -> BATTLE (sink ships) -> REPAIR (place wall pieces) -> check castles -> ARM ...
   A castle counts as yours when all its tiles are enclosed by walls. No castles at the end of REPAIR = game over. */

// ===================== Jokes (the most important data in the codebase) =====================
const TXT = {
  phase: {
    arm: ['ARM!', ['Place your cannons. Pointy end towards the enemy.', 'Cannons: because diplomacy never worked.',
      'Health & Safety has left the building.', 'Cannons are like sheep, but louder.']],
    battle: ['BATTLE!', ['Fire at will. Will has been warned.', 'Aim for the boats. Not the sheep. Ideally.',
      'They brought boats. We brought rocks on fire.', 'Remember: the pointy end goes towards the enemy.']],
    build: ['REPAIR!', ['The architect quit. Congratulations on your promotion.', 'Enclose your castle. Gaps are a lifestyle choice.',
      'Building codes do not apply in this kingdom.', 'Measure once, cut never, panic twice.']],
  },
  shipNames: ['HMS Questionable', 'The Soggy Biscuit', 'SS Tax Audit', 'Unsinkable II', 'The Mildly Armed Kayak',
    'HMS Overcompensation', 'The Damp Regret', 'Boaty McSiegeface', 'SS Probably Fine', 'The Leaky Ambition', 'HMS Mondays'],
  taunts: ['Your walls are mostly vibes!', 'Nice moat. Is that a puddle?', 'I\'ve seen sturdier sandcastles!',
    'My nan sinks better than you!', 'Is that a castle or a garden shed?', 'Surrender and we only take the sheep!',
    'We have snacks. Do you have snacks?', 'Ahoy! That\'s all the sailing we know.', 'Your aim is a rumour!',
    'Is this the way to the beach?', 'We\'re not lost, we\'re invading!'],
  shipHit: ['Ow! My hull!', 'That\'s coming out of your deposit!', 'We\'re fine! Mostly fine!', 'Bail! BAIL!',
    'Who ordered the extra hole?', 'Rude!', 'That\'s the snack cabin!'],
  shipSink: ['Tell my rubber duck I loved it...', 'Worth it.', 'I regret nothing! (I regret everything.)', 'Glub.',
    'Sheep and children first!', 'This was a rental...', 'I knew I should\'ve been a farmer.'],
  baa: ['BAAA?!', 'Baa! (rude)', 'MEEEH!', 'Baa-rrel roll!', 'I can see my field from here!', 'Baaaaaaa!'],
  sheepSplash: ['glub... baa', 'Baa-ptised!', 'Sheep overboard!', 'Wool shrinks in water!'],
  sheepLand: ['...baa.', 'Baa. (dizzy)', 'I meant to do that.', 'Again! Again!'],
  sheepBump: ['Baa! Personal space!', 'Rude!', 'I was eating that!', 'I live here now.'],
  cannonLost: ['Cannon: deceased.', 'That was the good one!', 'We need a bigger receipt.', 'Cannon has left the chat.'],
  friendly: ['Friendly fire! HR has been notified.', 'Whose side are you on?!', 'Oops.'],
  collapse: ['Structural integrity: no.', 'That wall had a family.', 'Load-bearing? Was.', 'Brick-xit.', 'Wall: retired.'],
  reload: ['Reloading!', 'Still reloading!', 'Patience, my lord!', 'They\'re hot, give them a sec!'],
  noCannons: ['No working cannons! Try shouting at them.', 'Your cannons are outside the walls. They\'re on strike.'],
  over: ['The pigeons send their regards.', 'Your castle is now a charming seaside ruin.', 'History will remember you. Briefly.',
    'The sheep have formed a new government.', 'On the bright side, the view is great now.'],
  newSheep: ['A new sheep wanders in. It seems confident.', 'More sheep have arrived. Nobody asked.', 'Sheep reinforcements! Useless, but fluffy.'],
  secure: ['secure. Mostly.', 'still standing. Somehow.', 'yours. Congratulations?'],
  lost: ['pigeons have moved in.', 'now open-plan.', 'technically a ruin.'],
  pause: ['The enemy is also on a tea break.', 'The sheep are waiting.', 'Even siege engines need a breather.'],
  ranks: [[0, 'Assistant to the Regional Lord'], [600, 'Lord of a Moderately Sized Pile'], [1500, 'Duke of Damp'],
    [3000, 'Baron von Bricks'], [6000, 'Supreme Mortarch'], [10000, 'Emperor of Mayhem']],
};
const rankFor = score => TXT.ranks.filter(([s]) => score >= s).pop()[1];

// ===================== World layout =====================
const CASTLES = [   // each castle covers 2x2 tiles
  { tx: 15, ty: 6, name: 'Castle Grumbleton', kind: 'keep' },
  { tx: 20, ty: 2, name: 'Fort Mediocre', kind: 'tower' },
  { tx: 20, ty: 11, name: 'The Shed', kind: 'shed' },
];
const castleAt = (tx, ty) => CASTLES.find(c => tx >= c.tx && tx < c.tx + 2 && ty >= c.ty && ty < c.ty + 2);
function buildStartingWalls() {
  clearWalls();
  for (let tx = 13; tx <= 18; tx++) { walls[4][tx] = makeWall(); walls[9][tx] = makeWall(); }
  for (let ty = 5; ty <= 8; ty++) { walls[ty][13] = makeWall(); walls[ty][18] = makeWall(); }
}

// Wall pieces. w = how often it turns up. Gerald is rare. Gerald is special.
const PIECES = [
  { name: 'The Sensible Square', w: 3, cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { name: 'An Absolutely Normal L', w: 4, cells: [[0, 0], [0, 1], [0, 2], [1, 2]] },
  { name: 'The Other L (Evil)', w: 4, cells: [[1, 0], [1, 1], [1, 2], [0, 2]] },
  { name: 'Long Boi', w: 3, cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },
  { name: 'Single Brick of Hope', w: 3, cells: [[0, 0]] },
  { name: 'The Domino', w: 4, cells: [[0, 0], [1, 0]] },
  { name: 'Snake (Do Not Feed)', w: 3, cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
  { name: 'T-Rex', w: 3, cells: [[0, 0], [1, 0], [2, 0], [1, 1]] },
  { name: 'Corner of Shame', w: 4, cells: [[0, 0], [1, 0], [0, 1]] },
  { name: 'Gerald', w: 1, cells: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]] },
  { name: 'Staircase to Nowhere', w: 1, cells: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]] },
];
const PHASE_TIME = { arm: 14, battle: 25, build: 22 };
const SHIP_TYPES = {
  rowboat: { hp: 1, len: 15, speed: 16, reload: [2.6, 4.2] },
  galleon: { hp: 3, len: 28, speed: 10, reload: [2.2, 3.4] },
  flagship: { hp: 5, len: 36, speed: 7, reload: [1.6, 2.6] },
};
const CANNON_RELOAD = 1.4;
// Enemy reload multiplier: round 1 is gentle (x1.5), every round gets 15% meaner, bottoming out at x0.7
const difficultyReload = () => Math.max(0.7, 1.65 - 0.15 * G.round);

// ===================== Game state =====================
const G = {
  phase: 'title', timer: 0, intro: 0, round: 0, score: 0, shipsSunk: 0, sheepLaunched: 0, bricks: 0,
  piece: null, next: null, toPlace: 0, territory: new Uint8Array(ROWS * COLS), claimed: [],
  cannons: [], ships: [], sheep: [], firing: false, fireCd: 0, calm: 0, paused: false, nagCd: 0,
};
const cursor = { x: 300, y: 120 };
const activePhase = () => G.phase === 'arm' || G.phase === 'battle' || G.phase === 'build';
const cannonAt = (tx, ty) => G.cannons.find(c => c.tx === tx && c.ty === ty);
const canBuild = (tx, ty) => inMap(tx, ty) && !isWaterTile(tx, ty) && !walls[ty][tx] && !castleAt(tx, ty) && !cannonAt(tx, ty);
const inTerritory = (tx, ty) => inMap(tx, ty) && G.territory[ty * COLS + tx] === 1;

// ===================== Territory: flood-fill from the outside =====================
// Everything the "outside" (map border + sea) can reach without crossing a wall is not yours.
function computeTerritory() {
  const outside = new Uint8Array(ROWS * COLS), queue = [];
  const visit = (tx, ty) => {
    if (!inMap(tx, ty) || walls[ty][tx]) return;
    const i = ty * COLS + tx; if (outside[i]) return;
    outside[i] = 1; queue.push(tx, ty);
  };
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++)
    if (tx === 0 || ty === 0 || tx === COLS - 1 || ty === ROWS - 1 || isWaterTile(tx, ty)) visit(tx, ty);
  while (queue.length) {
    const ty = queue.pop(), tx = queue.pop();
    visit(tx + 1, ty); visit(tx - 1, ty); visit(tx, ty + 1); visit(tx, ty - 1);
  }
  for (let i = 0; i < ROWS * COLS; i++) G.territory[i] = !outside[i] && !walls[Math.floor(i / COLS)][i % COLS] ? 1 : 0;
  G.claimed = CASTLES.filter(c => inTerritory(c.tx, c.ty) && inTerritory(c.tx + 1, c.ty) && inTerritory(c.tx, c.ty + 1) && inTerritory(c.tx + 1, c.ty + 1));
}

// ===================== Pieces (REPAIR phase) =====================
function randomPiece() {
  let r = rnd(0, PIECES.reduce((a, p) => a + p.w, 0));
  const p = PIECES.find(p => (r -= p.w) < 0) || PIECES[0];
  return { name: p.name, cells: p.cells.map(c => [...c]) };
}
function normalise(cells) {
  const mx = Math.min(...cells.map(c => c[0])), my = Math.min(...cells.map(c => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my]);
}
function rotatePiece() {
  if (G.phase !== 'build' || !G.piece) return;
  G.piece.cells = normalise(G.piece.cells.map(([x, y]) => [-y, x])); sound.tick();
}
const cursorTile = (lift = WALL_H) => [Math.floor(cursor.x / T), Math.floor((cursor.y + lift) / T)];
function pieceCells() {                     // the piece's tiles, centred on the tile under the cursor
  const [tx, ty] = cursorTile(), cs = G.piece.cells;
  const ox = Math.floor(Math.max(...cs.map(c => c[0])) / 2), oy = Math.floor(Math.max(...cs.map(c => c[1])) / 2);
  return cs.map(([x, y]) => [tx + x - ox, ty + y - oy]);
}
function tryPlacePiece() {
  if (!G.piece) return;
  const cells = pieceCells();
  if (!cells.every(([x, y]) => canBuild(x, y))) { sound.nope(); return; }
  for (const [x, y] of cells) { walls[y][x] = makeWall(); addDust(x * T + 8, y * T + 10, 1, 3, undefined, 0.5); bumpSheep(x, y); }
  sound.clunk();
  if (G.piece.name === 'Gerald') floatText('Gerald is happy.', cursor.x, cursor.y - 12, 'float good');
  const before = G.claimed.length;
  G.piece = G.next; G.next = randomPiece();
  computeTerritory();
  if (G.claimed.length > before) { sound.fanfare(); for (const c of G.claimed) floatText('Enclosed!', c.tx * T + T, c.ty * T - 10, 'float good'); }
}

// ===================== Cannons =====================
function tryPlaceCannon() {
  const [tx, ty] = cursorTile(4);
  if (G.toPlace <= 0 || !canBuild(tx, ty) || !inTerritory(tx, ty)) { sound.nope(); return; }
  G.cannons.push({ tx, ty, x: tx * T + 8, y: ty * T + 11, reload: 0, ang: Math.PI });
  bumpSheep(tx, ty); addDust(tx * T + 8, ty * T + 10, 1, 4, undefined, 0.5); sound.clunk();
  if (--G.toPlace <= 0) G.timer = Math.min(G.timer, 0.8);
}
const cannonActive = c => inTerritory(c.tx, c.ty);
function launchShot(x0, y0, x1, y1, type, owner) {
  const dist = hypot(x1 - x0, y1 - y0), big = type === 'mortar';
  shots.push({ x0, y0, x1, y1, t: 0, type, owner, dur: (0.35 + dist / 380) * (big ? 1.6 : 1), peak: dist * (big ? 0.7 : 0.25) + 10 });
}
function playerFire() {
  if (G.fireCd > 0) return;
  const usable = G.cannons.filter(cannonActive), ready = usable.filter(c => c.reload <= 0);
  if (!ready.length) {
    if (G.nagCd <= 0) { G.nagCd = 2.5; toast(pick(usable.length ? TXT.reload : TXT.noCannons)); }
    return;
  }
  const d = c => hypot(c.x - cursor.x, c.y - cursor.y);
  const c = ready.reduce((a, b) => d(a) < d(b) ? a : b);   // nearest ready cannon takes the shot
  launchShot(c.x, c.y - 6, cursor.x + rnd(-1.5, 1.5), cursor.y + rnd(-1.5, 1.5), 'cannon', 'player');
  c.reload = CANNON_RELOAD; G.fireCd = 0.12;
  addDust(c.x + Math.cos(c.ang) * 7, c.y - 5 + Math.sin(c.ang) * 7, 4, 3, [230, 225, 215], 0.4);
  sound.fire(false);
}

// ===================== Hooks called by core.js impact() =====================
function hitCannons(x, y, R, owner) {
  for (let i = G.cannons.length - 1; i >= 0; i--) {
    const c = G.cannons[i];
    if (hypot(c.x - x, c.y - 4 - y) > R * 0.6 + 4) continue;
    G.cannons.splice(i, 1);
    for (let k = 0; k < 7; k++) addChunk({ x: c.x, y: c.y, z: 4, vx: rnd(-70, 70), vy: rnd(-50, 50), vz: rnd(80, 170),
      w: rnd(2, 4), h: rnd(1.5, 3), col: k < 3 ? [58, 58, 64] : [120, 80, 44] });
    gctx.fillStyle = 'rgba(30,26,22,.6)'; gctx.fillRect(c.tx * T + 3, c.ty * T + 5, 10, 8);
    addFire(c.x, c.y, 1.3);
    floatText(pick(owner === 'player' ? TXT.friendly : TXT.cannonLost), c.x, c.y - 12, 'float bad');
    sound.clang();
  }
}
function hitShips(x, y, R, dmg, owner) {
  if (owner !== 'player') return false;
  let hit = false;
  for (const s of G.ships) {
    if (s.sinking || hypot(s.x - x, s.y - y) > R * 0.5 + s.len * 0.35) continue;
    hit = true; s.hp -= dmg; s.hurt = 0.25;
    for (let k = 0; k < 6; k++) addChunk({ x: s.x, y: s.y, z: 3, vx: rnd(-60, 60), vy: rnd(-40, 40), vz: rnd(60, 140),
      w: rnd(1.5, 4), h: rnd(1, 2), col: [130 + rnd(-15, 15), 86, 46] });
    if (s.hp <= 0) {
      s.sinking = 0.001; G.shipsSunk++;
      const pts = 100 * s.max; G.score += pts;
      floatText('+' + pts, s.x, s.y - 14, 'float good');
      say(s, pick(TXT.shipSink), 2.6); sound.sink();
    } else { G.score += 25; say(s, pick(TXT.shipHit), 1.8); }
  }
  return hit;
}
function hitSheep(x, y, R) {
  for (const sh of G.sheep) {
    const d = hypot(sh.x - x, sh.y - sh.z - y);
    if (d < R * 1.6) launchSheep(sh, x, y, 1 - d / (R * 1.6));
  }
}
function onBricksSmashed(n) { G.bricks += n; }
function onWallCollapsed(tx, ty) {
  if (Math.random() < 0.35) floatText(pick(TXT.collapse), tx * T + 8, ty * T - 6);
  if (G.phase === 'build') computeTerritory();
}

// ===================== Sheep (morale officers) =====================
function spawnSheep(fromEdge) {
  for (let tries = 0; tries < 60; tries++) {
    const tx = Math.floor(rnd(fromEdge ? COLS - 3 : 9, COLS)), ty = Math.floor(rnd(0, ROWS));
    if (!canBuild(tx, ty) || terrainAt(tx * T + 8, ty * T + 8) !== 2) continue;
    G.sheep.push({ x: tx * T + rnd(4, 12), y: ty * T + rnd(5, 14), z: 0, vx: 0, vy: 0, vz: 0, rot: 0, vr: 0,
      flying: false, dir: Math.random() < 0.5 ? -1 : 1, walk: 0, t: rnd(1, 4), dazed: 0 });
    return true;
  }
  return false;
}
function launchSheep(sh, ex, ey, k) {
  const a = Math.atan2(sh.y - ey, sh.x - ex), sp = 40 + 90 * k;
  sh.vx = Math.cos(a) * sp; sh.vy = Math.sin(a) * sp * 0.7; sh.vz = 110 + 120 * k; sh.vr = rnd(-12, 12);
  sh.flying = true; G.sheepLaunched++;
  say(sh, pick(TXT.baa), 1.6); sound.baa();
}
function bumpSheep(tx, ty) {
  for (const s of G.sheep) if (!s.flying && Math.floor(s.x / T) === tx && Math.floor(s.y / T) === ty) {
    s.vz = 110; s.vx = rnd(-30, 30); s.vy = rnd(-20, 20); s.vr = rnd(-6, 6); s.flying = true;
    say(s, pick(TXT.sheepBump), 1.5); sound.baa();
  }
}
function updateSheep(dt) {
  for (let i = G.sheep.length - 1; i >= 0; i--) {
    const s = G.sheep[i];
    if (!s.flying && s.z > groundZ(s.x, s.y) + 0.5) { s.flying = true; s.vz = 0; }   // the wall under it vanished
    if (s.flying) {
      s.vz -= P.gravity * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.rot += s.vr * dt;
      if (s.x < -10 || s.x > W + 10 || s.y < -10 || s.y > H + 10) { G.sheep.splice(i, 1); continue; }
      let gz = groundZ(s.x, s.y); if (gz > 0 && s.z < gz - 2) gz = 0;
      if (s.z <= gz) {
        if (gz === 0 && terrainAt(s.x, s.y) === 0) { splashFx(s.x, s.y, false); floatText(pick(TXT.sheepSplash), s.x, s.y - 8); G.sheep.splice(i, 1); continue; }
        s.z = gz;
        if (s.vz < -60) { s.vz *= -0.3; s.vx *= 0.5; s.vy *= 0.5; }
        else { s.flying = false; s.vz = 0; s.rot = 0; s.dazed = 1.5; say(s, pick(TXT.sheepLand), 1.4); }
      }
      continue;
    }
    if (s.dazed > 0) { s.dazed -= dt; continue; }
    s.t -= dt;
    if (s.t <= 0) { s.walk = Math.random() < 0.5 ? rnd(0.5, 1.5) : 0; s.dir = Math.random() < 0.5 ? -1 : 1; s.vy = rnd(-5, 5); s.t = rnd(1.5, 4); }
    if (s.walk > 0 && s.z === 0) {
      s.walk -= dt;
      const nx = s.x + s.dir * 8 * dt, ny = s.y + s.vy * dt, tx = Math.floor(nx / T), ty = Math.floor(ny / T);
      if (inMap(tx, ty) && !walls[ty][tx] && !castleAt(tx, ty) && !cannonAt(tx, ty) && terrainAt(nx, ny) !== 0) { s.x = nx; s.y = ny; }
      else { s.dir *= -1; s.walk = 0; }
    }
    if (Math.random() < dt * 0.015) say(s, 'baa', 1);
  }
}

// ===================== Ships =====================
function pickShipTarget(s) {
  s.ty = rnd(18, H - 18);
  s.tx = clamp(rnd(14, coastX(s.ty) - s.len * 0.7 - 4), 12, W);
}
function spawnShip(type, onScreen) {
  const st = SHIP_TYPES[type], top = Math.random() < 0.5;
  const used = new Set(G.ships.map(s => s.name));
  const s = { type, name: pick(TXT.shipNames.filter(n => !used.has(n))) || 'Another Boat', x: rnd(16, 56),
    y: onScreen ? rnd(40, H - 40) : top ? -20 : H + 20, hp: st.hp, max: st.hp, len: st.len, speed: st.speed,
    reload: rnd(...st.reload) + 1, ang: top ? Math.PI / 2 : -Math.PI / 2, sinking: 0, hurt: 0, tx: 0, ty: 0, talk: rnd(2, 7) };
  pickShipTarget(s); G.ships.push(s);
}
function updateShips(dt) {
  for (let i = G.ships.length - 1; i >= 0; i--) {
    const s = G.ships[i];
    if (s.sinking) {
      s.sinking += dt;
      if (Math.random() < dt * 14) addDust(s.x + rnd(-5, 5), s.y + rnd(-3, 3), 0, 1, [200, 230, 245], 0.3);
      if (s.sinking > 2.4) G.ships.splice(i, 1);
      continue;
    }
    s.hurt = Math.max(0, s.hurt - dt);
    const dx = s.tx - s.x, dy = s.ty - s.y;
    if (hypot(dx, dy) < 4) pickShipTarget(s);
    else {
      const turn = Math.atan2(Math.sin(Math.atan2(dy, dx) - s.ang), Math.cos(Math.atan2(dy, dx) - s.ang));
      s.ang += clamp(turn, -1.5 * dt, 1.5 * dt);
      s.x += Math.cos(s.ang) * s.speed * dt; s.y += Math.sin(s.ang) * s.speed * dt;
    }
    const lim = coastX(clamp(s.y, 0, H)) - s.len * 0.5 - 3;   // stay off the beach
    if (s.x > lim) { s.x = lim; pickShipTarget(s); }
    s.x = Math.max(8, s.x);
    if (Math.random() < dt * 1.5) addDust(s.x - Math.cos(s.ang) * s.len * 0.5, s.y - Math.sin(s.ang) * s.len * 0.5, 0, 1, [210, 235, 245], 0.1);
    if ((s.talk -= dt) <= 0) { s.talk = rnd(8, 15); if (s.y > 10 && s.y < H - 10) say(s, pick(TXT.taunts), 2.6); }
    if (G.phase === 'battle' && G.intro <= 0 && (s.reload -= dt) <= 0 && s.y > 8 && s.y < H - 8) {
      s.reload = rnd(...SHIP_TYPES[s.type].reload) * difficultyReload(); enemyFire(s);
    }
  }
}
function enemyFire(s) {
  // Ships prefer cannons and the walls that actually protect your territory.
  const targets = [];
  for (const c of G.cannons) targets.push([c.x, c.y - 4, 3]);
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
    if (!walls[ty][tx]) continue;
    const border = inTerritory(tx + 1, ty) || inTerritory(tx - 1, ty) || inTerritory(tx, ty + 1) || inTerritory(tx, ty - 1);
    targets.push([tx * T + 8, ty * T + 8 - WALL_H, border ? 3 : 1]);
  }
  if (!targets.length) return;
  let r = rnd(0, targets.reduce((a, t) => a + t[2], 0));
  const t = targets.find(t => (r -= t[2]) < 0) || targets[0];
  launchShot(s.x, s.y - 3, t[0] + rnd(-7, 7), t[1] + rnd(-7, 7), 'cannon', 'enemy');
  addDust(s.x, s.y, 3, 3, [230, 225, 215], 0.4); sound.fire(false, true);
}

// ===================== Phases =====================
function setupWorld() {          // also used behind the title screen
  chunks = []; dust = []; sparks = []; shots = [];
  paintGround(); buildStartingWalls();
  G.cannons = []; G.ships = []; G.sheep = [];
  for (let i = 0; i < 5; i++) spawnSheep(false);
  computeTerritory();
}
function startGame() {
  setupWorld();
  Object.assign(G, { round: 1, score: 0, shipsSunk: 0, sheepLaunched: 0, bricks: 0, paused: false, firing: false });
  hideMenu(); startPhase('arm');
}
function startPhase(p) {
  G.phase = p; G.intro = 1.6; G.timer = PHASE_TIME[p]; G.calm = 0;
  if (p === 'arm') {
    let free = 0;
    for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) if (inTerritory(tx, ty) && canBuild(tx, ty)) free++;
    G.toPlace = Math.min(free, G.round === 1 ? 2 : 1 + G.claimed.length);
    if (!G.toPlace) G.timer = 2;
  }
  if (p === 'battle') {
    const alive = G.ships.filter(s => !s.sinking).length, n = Math.min(6 - alive, 1 + G.round);
    for (let i = 0; i < n; i++) spawnShip(G.round >= 4 && i === 0 ? 'flagship' : G.round >= 2 && Math.random() < 0.5 ? 'galleon' : 'rowboat');
  }
  if (p === 'build') { G.piece = randomPiece(); G.next = randomPiece(); }
  const [title, subs] = TXT.phase[p];
  showBanner(p === 'arm' ? `ROUND ${G.round}: ${title}` : title, pick(subs));
  sound.horn();
}
function endPhase() {
  if (G.phase === 'arm') return startPhase('battle');
  if (G.phase === 'battle') { G.firing = false; return startPhase('build'); }
  // End of REPAIR: who owns what?
  G.piece = null; computeTerritory();
  for (const c of CASTLES) {
    const ok = G.claimed.includes(c);
    floatText(`${c.name}: ${pick(ok ? TXT.secure : TXT.lost)}`, c.tx * T + T, c.ty * T - 8, ok ? 'float good' : 'float bad', 3);
  }
  if (!G.claimed.length) return gameOver();
  G.score += G.territory.reduce((a, b) => a + b, 0) * 5 + G.claimed.length * 100;
  G.round++;
  let added = 0;
  while (G.sheep.length < 5 && added < 3 && spawnSheep(true)) added++;
  if (added) toast(pick(TXT.newSheep));
  startPhase('arm');
}
function gameOver() {
  G.phase = 'over'; G.firing = false;
  try { G.best = Math.max(+localStorage.getItem('mm.best') || 0, G.score); localStorage.setItem('mm.best', G.best); } catch (e) { G.best = G.score; }
  sound.trombone();
  setTimeout(() => showMenu('over'), 1400);
}

// ===================== Per-frame game update =====================
function updateGame(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i]; s.t += dt / s.dur;
    if (s.t >= 1) { shots.splice(i, 1); impact(s.x1, s.y1, s.type, s.owner); }
  }
  updateShips(dt); updateSheep(dt);
  const live = G.ships.filter(s => !s.sinking);
  for (const c of G.cannons) {
    c.reload -= dt;
    let tx = cursor.x, ty = cursor.y;
    if (G.phase !== 'battle' && live.length) { const s = live.reduce((a, b) => hypot(a.x - c.x, a.y - c.y) < hypot(b.x - c.x, b.y - c.y) ? a : b); tx = s.x; ty = s.y; }
    c.ang = Math.atan2(ty - (c.y - 5), tx - c.x);
  }
  G.fireCd -= dt; G.nagCd -= dt;
  if (!activePhase()) return;
  if (G.intro > 0) { G.intro -= dt; return; }       // timer waits while the banner is up
  G.timer -= dt;
  if (G.phase === 'battle') {
    if (G.firing) playerFire();
    if (!live.length && !shots.length && (G.calm += dt) > 1.5) G.timer = 0;   // all sunk: skip ahead
  }
  if (G.timer <= 0) endPhase();
}

// ===================== Speech bubbles & floating text (DOM, so the text stays crisp) =====================
const bubbles = [], fxLayer = document.getElementById('fx');
function addBubble(o) {
  if (bubbles.length > 14) bubbles[0].t = bubbles[0].dur;
  const el = document.createElement('div'); el.className = o.cls; el.textContent = o.text;
  fxLayer.appendChild(el);
  bubbles.push({ ...o, el, t: 0 });
}
function say(ent, text, dur = 2) {
  for (const b of bubbles) if (b.ent === ent) b.t = b.dur;     // one bubble per speaker
  addBubble({ ent, text, dur, cls: 'bubble' });
}
function floatText(text, x, y, cls = 'float', dur = 1.8) { addBubble({ ent: null, x, y, text, dur, cls }); }
function updateBubbles(dt) {
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i]; b.t += dt;
    if (b.t >= b.dur) { b.el.remove(); bubbles.splice(i, 1); continue; }
    const x = b.ent ? b.ent.x : b.x, y = b.ent ? b.ent.y - (b.ent.z || 0) - (b.ent.len ? 7 : 8) : b.y - b.t * 10;
    // Keep the whole bubble on screen: clamp its centre by its own width (in screen pixels)
    const fw = fxLayer.clientWidth, fh = fxLayer.clientHeight, half = b.el.offsetWidth / 2 + 4;
    b.el.style.left = clamp(x / W * fw, half, Math.max(half, fw - half)) + 'px';
    b.el.style.top = clamp(y / H * fh, b.el.offsetHeight + 4, fh) + 'px';
    b.el.style.opacity = b.t > b.dur - 0.3 ? (b.dur - b.t) / 0.3 : 1;
  }
}
