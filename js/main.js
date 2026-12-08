'use strict';
/* Mortar & Mayhem - UI (HUD, banners, menus), input and the main loop. */
const $ = id => document.getElementById(id);

// ===================== HUD & overlays =====================
function showBanner(title, sub) {
  const b = $('banner');
  b.querySelector('h2').textContent = title; b.querySelector('p').textContent = sub;
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');   // restart the CSS animation
}
function toast(text) {
  const t = $('toast'); t.textContent = text;
  t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
}
function showMenu(kind) {
  const card = $('menuCard');
  if (kind === 'title') {
    card.innerHTML = `<h2>Mortar <em>&amp;</em> Mayhem</h2>
      <p>The ships want your castle. The sheep want to be left alone.<br>Only one of them will get their wish.</p>
      <button class="go" id="mGo">Start the siege</button>`;
  } else if (kind === 'over') {
    const stats = [['Rounds survived', G.round - 1], ['Ships sunk', G.shipsSunk], ['Sheep launched', G.sheepLaunched],
      ['Bricks smashed', G.bricks], ['Score', G.score], ['Best', G.best]];
    card.innerHTML = `<h2>Kingdom <em>lost</em></h2><p>${pick(TXT.over)}</p>
      <div class="stats">${stats.map(([k, v]) => `<span>${k}</span><b>${v}</b>`).join('')}</div>
      <p class="rank">Rank: ${rankFor(G.score)}</p>
      <button class="go" id="mGo">Try again</button>`;
  } else {
    card.innerHTML = `<h2>Paused</h2><p>${pick(TXT.pause)}</p><button class="go" id="mGo">Resume</button>`;
  }
  $('menu').hidden = false;
  $('mGo').onclick = () => { sound.unlock(); kind === 'pause' ? togglePause() : startGame(); };
  $('mGo').focus({ preventScroll: true });
}
function hideMenu() { $('menu').hidden = true; }

const PHASE_LABEL = { title: 'Ready', arm: 'Arm', battle: 'Battle', build: 'Repair', over: 'Game over' };
let hudCache = '';
function updateHud() {
  let info = '';
  if (G.phase === 'arm') info = `Cannons to place: ${G.toPlace}`;
  else if (G.phase === 'battle') info = `Ships: ${G.ships.filter(s => !s.sinking).length} · Sheep: ${G.sheep.length}`;
  else if (G.phase === 'build' && G.piece) info = `Piece: ${G.piece.name} · Next: ${G.next.name}`;
  else if (G.phase === 'title') info = 'Press start. The sheep are watching.';
  const time = activePhase() ? Math.ceil(Math.max(0, G.timer)) + 's' : '';
  const key = [G.phase, info, time, G.round, G.score].join('|');
  if (key !== hudCache) {
    hudCache = key;
    $('hPhase').textContent = PHASE_LABEL[G.phase]; $('hTimer').textContent = time; $('hInfo').textContent = info;
    $('hRound').textContent = G.round || '-'; $('hScore').textContent = G.score;
  }
  $('hBar').style.width = activePhase() ? (100 * Math.max(0, G.timer) / PHASE_TIME[G.phase]) + '%' : '0';
}

// ===================== Buttons & keys =====================
function togglePause() {
  if (!activePhase()) return;
  G.paused = !G.paused; G.firing = false;
  $('bPause').setAttribute('aria-pressed', G.paused);
  G.paused ? showMenu('pause') : hideMenu();
}
function toggleSound() { $('bSound').setAttribute('aria-pressed', sound.toggle()); }
function toggleCrt() { $('bCrt').setAttribute('aria-pressed', $('screen').classList.toggle('crt')); }
$('bRotate').onclick = rotatePiece; $('bPause').onclick = togglePause; $('bSound').onclick = toggleSound; $('bCrt').onclick = toggleCrt;
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'r') rotatePiece(); else if (k === 'p' || k === 'escape') togglePause();
  else if (k === 'm') toggleSound(); else if (k === 'c') toggleCrt();
});

// ===================== Pointer input =====================
// On touch there is no hover, so the first tap moves the ghost piece and a second tap on the same spot places it.
let lastTouchTile = '';
function toCanvas(e) {
  const r = cv.getBoundingClientRect();
  cursor.x = clamp((e.clientX - r.left) / r.width * W, 0, W - 1);
  cursor.y = clamp((e.clientY - r.top) / r.height * H, 0, H - 1);
}
cv.addEventListener('pointermove', toCanvas);
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  toCanvas(e); sound.unlock();
  if (G.paused) return;
  if (e.button === 2) { rotatePiece(); return; }
  if (e.pointerType === 'touch' && (G.phase === 'build' || G.phase === 'arm')) {
    const tile = cursorTile(G.phase === 'build' ? WALL_H : 4).join(',');
    if (tile !== lastTouchTile) { lastTouchTile = tile; return; }
  }
  if (G.phase === 'build') tryPlacePiece();
  else if (G.phase === 'arm') tryPlaceCannon();
  else if (G.phase === 'battle') { G.firing = true; cv.setPointerCapture(e.pointerId); }
});
const stopFiring = () => { G.firing = false; };
cv.addEventListener('pointerup', stopFiring); cv.addEventListener('pointercancel', stopFiring);
cv.addEventListener('wheel', e => { if (G.phase === 'build') { e.preventDefault(); rotatePiece(); } }, { passive: false });

// ===================== Main loop =====================
let last = performance.now();
function frame(now) {
  let dt = Math.min(0.033, (now - last) / 1000); last = now;
  if (!G.paused) {
    if (juice.hitstop > 0) { juice.hitstop -= dt; dt = 0; }   // freeze a few frames on big hits: feels heavier
    gameTime += dt;
    updateGame(dt); updateParticles(dt); updateBubbles(dt);
  }
  render(); updateHud();
  requestAnimationFrame(frame);
}

// Title screen: the castle, some sheep and two ships already being rude.
setupWorld();
spawnShip('galleon', true); spawnShip('rowboat', true);
showMenu('title');
requestAnimationFrame(frame);
