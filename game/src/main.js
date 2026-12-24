// Emberfall Vale — Lantern Courier
// An open-world delivery game: cross a whole valley on foot or by ember cart,
// deliver five lanterns before full dark, gather fireflies, and keep the
// shadow wisps off your light. WASD/arrows move · Shift sprint · E ride/talk ·
// Space lantern pulse · M map · P pause · R restart.
import { WORLD, LANDMARKS, landmarkById, ROAD, SPURS, riverX, BRIDGE, inRiver, inLake, buildScenery, NPCS, seededRandom } from './worldMap.js';
import { DELIVERIES, SHIFT_SECONDS, distanceLabel, compassWord } from './questRoute.js';
import { unlockSound, sfx } from './soundLantern.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let W = 1280, H = 720;
function resize() {
  W = canvas.width = Math.min(innerWidth, 1920);
  H = canvas.height = Math.min(innerHeight, 1200);
}
addEventListener('resize', resize); resize();
if (SHOT) { W = canvas.width = 1280; H = canvas.height = 480; }

const scenery = buildScenery();
const rnd = seededRandom(777);
const fireflies = Array.from({ length: 90 }, () => {
  let x, y; do { x = 80 + rnd() * (WORLD.w - 160); y = 80 + rnd() * (WORLD.h - 160); } while (inRiver(x, y));
  return { x, y, got: false, ph: rnd() * 6.28 };
});
const npcs = NPCS.map(n => { const h = landmarkById(n.home);
  return { ...n, x: h.x + (rnd() - .5) * 220, y: h.y + (rnd() - .5) * 160, tx: h.x, ty: h.y, wait: rnd() * 3, hue: rnd() }; });

const S = {};
function reset() {
  const start = landmarkById('harbor');
  Object.assign(S, {
    mode: 'title', t: 0, stage: 0, score: 0, shards: 0, hearts: 5,
    timeLeft: SHIFT_SECONDS, toast: '', toastT: 0, shake: 0, pulseCd: 0, hurtCd: 0,
    px: start.x, py: start.y + 60, vx: 0, vy: 0, face: 1, walkPh: 0, riding: false,
    cart: { x: start.x + 90, y: start.y + 95 }, wisps: [], spawnT: 6, bigMap: false,
    camX: start.x, camY: start.y, deliveredAt: [], finalScore: 0,
  });
  fireflies.forEach(f => f.got = false);
}
reset();

const keys = {};
addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true;
  if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(e.key.toLowerCase())) e.preventDefault();
  unlockSound();
  if (S.mode === 'title' && (e.key === 'Enter' || e.key === ' ')) startGame();
  else if ((S.mode === 'win' || S.mode === 'lose') && e.key.toLowerCase() === 'r') { reset(); startGame(); }
  else if (S.mode === 'play') {
    if (e.key.toLowerCase() === 'm') S.bigMap = !S.bigMap;
    if (e.key.toLowerCase() === 'p') S.mode = 'pause';
    if (e.key.toLowerCase() === 'e') interact();
    if (e.key === ' ') pulse();
  } else if (S.mode === 'pause' && e.key.toLowerCase() === 'p') S.mode = 'play';
});
addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
canvas.addEventListener('pointerdown', e => {
  unlockSound();
  const r = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) * W / r.width, my = (e.clientY - r.top) * H / r.height;
  if (S.mode === 'title' && hit(mx, my, W / 2 - 130, H * 0.62, 260, 56)) startGame();
  else if ((S.mode === 'win' || S.mode === 'lose') && hit(mx, my, W / 2 - 130, H * 0.66, 260, 56)) { reset(); startGame(); }
  else if (S.mode === 'play') { if (mx > W - 250 && my < 210) S.bigMap = !S.bigMap; else pulse(); }
});
const hit = (x, y, a, b, w, h) => x >= a && x <= a + w && y >= b && y <= b + h;
function startGame() { S.mode = 'play'; toast('Deliver the festival lanterns to Ember Market!'); }
function toast(msg) { S.toast = msg; S.toastT = 4.2; }
const target = () => S.stage < DELIVERIES.length ? landmarkById(DELIVERIES[S.stage].to) : null;

function interact() {
  const dCart = Math.hypot(S.cart.x - S.px, S.cart.y - S.py);
  if (S.riding) { S.riding = false; S.cart.x = S.px + 34; S.cart.y = S.py + 18; toast('You hop off the ember cart.'); return; }
  if (dCart < 80) { S.riding = true; sfx.ride(); toast('Riding the ember cart — twice as fast on roads!'); return; }
  const npc = npcs.find(n => Math.hypot(n.x - S.px, n.y - S.py) < 80);
  if (npc) toast(`${npc.name}: “${npc.line}”`);
}
function pulse() {
  if (S.pulseCd > 0) return;
  S.pulseCd = 2.2; sfx.pulse();
  for (const w of S.wisps) {
    const d = Math.hypot(w.x - S.px, w.y - S.py);
    if (d < 240) { w.stun = 2.4; w.x += (w.x - S.px) / (d || 1) * 130; w.y += (w.y - S.py) / (d || 1) * 130; S.score += 15; }
  }
}
function blocked(x, y) {
  if (x < 40 || y < 40 || x > WORLD.w - 40 || y > WORLD.h - 40) return true;
  if (inRiver(x, y) || inLake(x, y)) return true;
  for (const h of scenery.houses) if (Math.abs(x - h.x) < h.w / 2 + 12 && Math.abs(y - h.y) < h.h / 2 + 10) return true;
  for (const t of scenery.trees) if ((x - t.x) ** 2 + (y - t.y) ** 2 < 20 ** 2) return true;
  return false;
}
const onRoad = (x, y) => ROAD.concat(...SPURS).some(([rx, ry]) => (x - rx) ** 2 + (y - ry) ** 2 < 120 ** 2);

function update(dt) {
  S.t += dt;
  if (S.toastT > 0) S.toastT -= dt;
  for (const n of npcs) { // villagers amble around their district
    n.wait -= dt;
    if (n.wait <= 0) { const h = landmarkById(n.home);
      n.tx = h.x + (rnd() - .5) * 320; n.ty = h.y + (rnd() - .5) * 240; n.wait = 2 + rnd() * 4; }
    const d = Math.hypot(n.tx - n.x, n.ty - n.y);
    if (d > 6) { n.x += (n.tx - n.x) / d * 34 * dt; n.y += (n.ty - n.y) / d * 34 * dt; }
  }
  if (S.mode !== 'play') return;
  S.timeLeft -= dt;
  if (S.timeLeft <= 0) return endGame(false, 'Full dark fell over Emberfall Vale.');
  S.pulseCd = Math.max(0, S.pulseCd - dt);
  S.hurtCd = Math.max(0, S.hurtCd - dt);
  S.shake = Math.max(0, S.shake - dt * 3);

  let dx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  let dy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
  const sprint = keys.shift && !S.riding;
  let speed = S.riding ? (onRoad(S.px, S.py) ? 470 : 300) : sprint ? 330 : 215;
  if (dx || dy) {
    S.face = dx < 0 ? -1 : dx > 0 ? 1 : S.face;
    S.walkPh += dt * (S.riding ? 4 : 11);
    const nx = S.px + dx * speed * dt, ny = S.py + dy * speed * dt;
    if (!blocked(nx, S.py)) S.px = nx;
    if (!blocked(S.px, ny)) S.py = ny;
    if (S.riding) { S.cart.x = S.px; S.cart.y = S.py + 16; }
  }
  // fireflies
  for (const f of fireflies) if (!f.got && Math.hypot(f.x - S.px, f.y - S.py) < 42) {
    f.got = true; S.shards++; S.score += 25; sfx.pickup();
    if (S.shards % 10 === 0) toast(`${S.shards} fireflies gathered — your lantern burns brighter!`);
  }
  // delivery
  const tg = target();
  if (tg && Math.hypot(tg.x - S.px, tg.y - S.py) < 95) {
    const d = DELIVERIES[S.stage];
    S.score += d.reward + Math.round(S.timeLeft);
    S.deliveredAt.push(tg.name); S.stage++; sfx.deliver();
    if (S.stage >= DELIVERIES.length) return endGame(true, d.say);
    toast(`✔ ${d.say}  Next: ${DELIVERIES[S.stage].parcel} → ${landmarkById(DELIVERIES[S.stage].to).name}`);
    S.timeLeft += 25; // a little borrowed dusk for each delivery
  }
  // shadow wisps hunt the lantern, more of them as night deepens
  S.spawnT -= dt;
  const wantWisps = 2 + S.stage * 2 + (S.timeLeft < 120 ? 2 : 0);
  if (S.spawnT <= 0 && S.wisps.length < wantWisps) {
    S.spawnT = 5;
    const a = rnd() * 6.28;
    S.wisps.push({ x: S.px + Math.cos(a) * 620, y: S.py + Math.sin(a) * 620, stun: 0, ph: rnd() * 6.28 });
  }
  for (const w of S.wisps) {
    w.ph += dt * 3;
    if (w.stun > 0) { w.stun -= dt; continue; }
    const d = Math.hypot(S.px - w.x, S.py - w.y) || 1;
    const sp = 118 + S.stage * 14;
    w.x += (S.px - w.x) / d * sp * dt + Math.sin(w.ph) * 22 * dt;
    w.y += (S.py - w.y) / d * sp * dt + Math.cos(w.ph) * 22 * dt;
    if (d < 46 && S.hurtCd <= 0) {
      S.hearts--; S.hurtCd = 1.4; S.shake = 1; sfx.hurt();
      toast(S.hearts > 0 ? 'A shadow wisp snuffed part of your light! Space = lantern pulse.' : '');
      if (S.hearts <= 0) return endGame(false, 'The wisps drank the last of your light.');
    }
  }
  S.camX += (S.px - S.camX) * Math.min(1, dt * 5);
  S.camY += (S.py - S.camY) * Math.min(1, dt * 5);
}
function endGame(won, why) {
  S.mode = won ? 'win' : 'lose'; S.endWhy = why;
  S.finalScore = S.score + (won ? Math.round(S.timeLeft) * 5 + S.hearts * 100 : 0);
  won ? sfx.win() : sfx.lose();
}

// ---------------- rendering ----------------
const cam = () => ({
  x: Math.max(W / 2, Math.min(WORLD.w - W / 2, S.camX + (S.shake ? (rnd() - .5) * 14 * S.shake : 0))),
  y: Math.max(H / 2, Math.min(WORLD.h - H / 2, S.camY)),
});
const sx = (x, c) => x - c.x + W / 2, sy = (y, c) => y - c.y + H / 2;
const visible = (x, y, c, m = 160) => Math.abs(x - c.x) < W / 2 + m && Math.abs(y - c.y) < H / 2 + m;
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function label(text, x, y, size = 15, color = '#fff8e7', align = 'center', bold = false) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px Georgia, serif`;
  ctx.textAlign = align; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,30,25,.75)';
  ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
}

function drawWorld(c) {
  // meadow with district tints
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#7fb069'); g.addColorStop(1, '#588157');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (const l of LANDMARKS) if (visible(l.x, l.y, c, 420)) {
    const rg = ctx.createRadialGradient(sx(l.x, c), sy(l.y, c), 20, sx(l.x, c), sy(l.y, c), 330);
    rg.addColorStop(0, l.color + '55'); rg.addColorStop(1, l.color + '00');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(sx(l.x, c), sy(l.y, c), 330, 0, 6.29); ctx.fill();
  }
  // crystal lake + river + bridge
  ctx.fillStyle = '#6ec1d8';
  ctx.beginPath(); ctx.ellipse(sx(1720, c), sy(1080, c), 330, 210, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#a8dadc';
  ctx.beginPath(); ctx.ellipse(sx(1660, c), sy(1030, c), 200, 110, -.3, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#5aa9c7'; ctx.lineCap = 'round';
  for (const [wd, col] of [[190, '#5aa9c7'], [150, '#6ec1d8'], [90, '#8fd0e4']]) {
    ctx.lineWidth = wd; ctx.strokeStyle = col; ctx.beginPath();
    for (let y = -80; y <= WORLD.h + 80; y += 60) { const X = sx(riverX(y), c), Y = sy(y, c); y === -80 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y); }
    ctx.stroke();
  }
  ctx.fillStyle = '#9c6644';
  rr(sx(BRIDGE.x, c) - BRIDGE.w / 2, sy(BRIDGE.y, c) - BRIDGE.h / 2, BRIDGE.w, BRIDGE.h, 14); ctx.fill();
  ctx.strokeStyle = '#7f5539'; ctx.lineWidth = 5;
  for (let i = -4; i <= 4; i++) { ctx.beginPath();
    ctx.moveTo(sx(BRIDGE.x, c) + i * 38, sy(BRIDGE.y, c) - BRIDGE.h / 2);
    ctx.lineTo(sx(BRIDGE.x, c) + i * 38, sy(BRIDGE.y, c) + BRIDGE.h / 2); ctx.stroke(); }
  label('Stone Bridge', sx(BRIDGE.x, c), sy(BRIDGE.y, c) - 62, 14, '#eaf6ff', 'center', true);
  // roads, then the glowing route ribbon to the current objective
  const drawPath = (pts, wd, col, dash) => { ctx.lineWidth = wd; ctx.strokeStyle = col; ctx.setLineDash(dash || []);
    ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(sx(x, c), sy(y, c)) : ctx.moveTo(sx(x, c), sy(y, c))); ctx.stroke(); ctx.setLineDash([]); };
  drawPath(ROAD, 46, '#cbb27a'); SPURS.forEach(p => drawPath(p, 34, '#c3a873'));
  drawPath(ROAD, 38, '#e0c48f'); SPURS.forEach(p => drawPath(p, 27, '#d8ba82'));
  const tg = target();
  if (tg && S.mode !== 'title') {
    ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(255,190,70,.95)';
    ctx.setLineDash([16, 14]); ctx.lineDashOffset = -S.t * 60;
    ctx.beginPath(); ctx.moveTo(sx(S.px, c), sy(S.py, c));
    ctx.quadraticCurveTo(sx((S.px + tg.x) / 2, c), sy(Math.min(S.py, tg.y) - 120, c), sx(tg.x, c), sy(tg.y, c));
    ctx.stroke(); ctx.setLineDash([]);
  }
  for (const f of scenery.flowers) if (visible(f.x, f.y, c, 20)) {
    ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(sx(f.x, c), sy(f.y, c), 3, 0, 6.29); ctx.fill(); }
  for (const r of scenery.rocks) if (visible(r.x, r.y, c)) {
    ctx.fillStyle = '#8d99ae'; ctx.beginPath();
    ctx.ellipse(sx(r.x, c), sy(r.y, c), r.r, r.r * .7, r.a, 0, 6.29); ctx.fill(); }
  // houses (sorted with trees by depth below)
  const drawables = [];
  for (const h of scenery.houses) if (visible(h.x, h.y, c, 220)) drawables.push({ y: h.y, fn: () => drawHouse(h, c) });
  for (const t of scenery.trees) if (visible(t.x, t.y, c, 120)) drawables.push({ y: t.y, fn: () => drawTree(t, c) });
  for (const l of LANDMARKS) if (visible(l.x, l.y, c, 320)) drawables.push({ y: l.y + 30, fn: () => drawLandmark(l, c) });
  for (const n of npcs) if (visible(n.x, n.y, c)) drawables.push({ y: n.y, fn: () => drawPerson(n.x, n.y, c, n.hue, n.name, false) });
  drawables.push({ y: S.cart.y, fn: () => drawCart(c) });
  drawables.push({ y: S.py + 1, fn: () => drawCourier(c) });
  drawables.sort((a, b) => a.y - b.y).forEach(d => d.fn());
  // lamps + fireflies glow
  for (const l of scenery.lamps) if (visible(l.x, l.y, c, 80)) {
    const X = sx(l.x, c), Y = sy(l.y, c);
    ctx.strokeStyle = '#4a3728'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X, Y - 34); ctx.stroke();
    const rg = ctx.createRadialGradient(X, Y - 40, 2, X, Y - 40, 42);
    rg.addColorStop(0, 'rgba(255,214,120,.95)'); rg.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(X, Y - 40, 42, 0, 6.29); ctx.fill();
  }
  for (const f of fireflies) if (!f.got && visible(f.x, f.y, c, 60)) {
    const bob = Math.sin(S.t * 2.4 + f.ph) * 6, X = sx(f.x, c), Y = sy(f.y, c) + bob;
    const rg = ctx.createRadialGradient(X, Y, 1, X, Y, 22);
    rg.addColorStop(0, 'rgba(255,240,160,1)'); rg.addColorStop(1, 'rgba(255,220,90,0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(X, Y, 22, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff7ae'; ctx.beginPath(); ctx.arc(X, Y, 3.4, 0, 6.29); ctx.fill();
  }
  for (const w of S.wisps) drawWisp(w, c);
  // dusk deepens as the shift timer runs down
  const dark = S.mode === 'title' ? .18 : Math.max(0, Math.min(.52, (1 - S.timeLeft / SHIFT_SECONDS) * .62));
  ctx.fillStyle = `rgba(24,22,64,${dark})`; ctx.fillRect(0, 0, W, H);
  const lg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 340 + S.shards * 4);
  lg.addColorStop(0, 'rgba(255,196,86,.30)'); lg.addColorStop(1, 'rgba(255,196,86,0)');
  ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
}
function drawHouse(h, c) {
  const X = sx(h.x, c), Y = sy(h.y, c);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(X, Y + h.h / 2, h.w * .62, 14, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = h.wall; rr(X - h.w / 2, Y - h.h / 2, h.w, h.h, 6); ctx.fill();
  ctx.fillStyle = h.roof; ctx.beginPath();
  ctx.moveTo(X - h.w / 2 - 10, Y - h.h / 2 + 6); ctx.lineTo(X, Y - h.h / 2 - 34); ctx.lineTo(X + h.w / 2 + 10, Y - h.h / 2 + 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5b3a29'; rr(X - 10, Y + 2, 20, h.h / 2 - 2, 4); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  rr(X - h.w / 2 + 10, Y - 8, 15, 15, 3); ctx.fill(); rr(X + h.w / 2 - 25, Y - 8, 15, 15, 3); ctx.fill();
  if (h.stall) { ctx.fillStyle = '#e63946';
    for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#f1fa8c' : '#e63946';
      ctx.fillRect(X - h.w / 2 + i * h.w / 5, Y + h.h / 2 - 4, h.w / 5, 12); } }
}
function drawTree(t, c) {
  const X = sx(t.x, c), Y = sy(t.y, c);
  ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.beginPath(); ctx.ellipse(X, Y + 8, t.r * .8, 9, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#6f4e37'; ctx.fillRect(X - 4, Y - 6, 8, 18);
  if (t.pine) { ctx.fillStyle = t.hue < .5 ? '#2d6a4f' : '#1b4332';
    for (let i = 0; i < 3; i++) { const w = t.r * (1.25 - i * .3), y = Y - 8 - i * t.r * .62;
      ctx.beginPath(); ctx.moveTo(X - w, y); ctx.lineTo(X, y - t.r * 1.15); ctx.lineTo(X + w, y); ctx.closePath(); ctx.fill(); } }
  else { ctx.fillStyle = t.hue < .4 ? '#40916c' : t.hue < .75 ? '#74c69d' : '#d9a441';
    for (const [ox, oy, r] of [[0,-t.r,t.r],[ -t.r*.6,-t.r*.55,t.r*.7],[t.r*.6,-t.r*.55,t.r*.7]]) {
      ctx.beginPath(); ctx.arc(X + ox, Y + oy, r, 0, 6.29); ctx.fill(); } }
}
function drawLandmark(l, c) {
  const X = sx(l.x, c), Y = sy(l.y, c), tg = target(), isTg = tg && tg.id === l.id && S.mode === 'play';
  if (isTg) { const p = 1 + Math.sin(S.t * 4) * .12;
    ctx.strokeStyle = '#ffcf56'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(X, Y, 78 * p, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#ffcf56'; ctx.beginPath();
    ctx.moveTo(X, Y - 118 + Math.sin(S.t * 4) * 8); ctx.lineTo(X - 15, Y - 146 + Math.sin(S.t * 4) * 8);
    ctx.lineTo(X + 15, Y - 146 + Math.sin(S.t * 4) * 8); ctx.closePath(); ctx.fill(); }
  // signature structure per district
  ctx.save(); ctx.translate(X, Y);
  if (l.id === 'tower') { ctx.fillStyle = '#8d99ae'; ctx.fillRect(-26, -150, 52, 150);
    ctx.fillStyle = '#6d597a'; ctx.beginPath(); ctx.moveTo(-40, -148); ctx.lineTo(0, -205); ctx.lineTo(40, -148); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.fillRect(-13, -132, 26, 30); }
  else if (l.id === 'mill') { ctx.fillStyle = '#e9d8a6'; ctx.fillRect(-42, -70, 84, 70);
    ctx.strokeStyle = '#7f5539'; ctx.lineWidth = 7;
    for (let i = 0; i < 4; i++) { const a = S.t * .5 + i * Math.PI / 2;
      ctx.beginPath(); ctx.moveTo(0, -88); ctx.lineTo(Math.cos(a) * 62, -88 + Math.sin(a) * 62); ctx.stroke(); }
    ctx.fillStyle = '#b5523c'; ctx.beginPath(); ctx.arc(0, -88, 11, 0, 6.29); ctx.fill(); }
  else if (l.id === 'shrine') { ctx.fillStyle = '#6c5849'; ctx.beginPath();
    ctx.moveTo(-110, 30); ctx.lineTo(0, -120); ctx.lineTo(110, 30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a7364'; ctx.beginPath(); ctx.moveTo(-60, 30); ctx.lineTo(0, -70); ctx.lineTo(60, 30); ctx.fill();
    const fl = 1 + Math.sin(S.t * 7) * .18;
    const rg = ctx.createRadialGradient(0, -58, 2, 0, -58, 58 * fl);
    rg.addColorStop(0, 'rgba(255,230,150,1)'); rg.addColorStop(.4, 'rgba(255,140,60,.8)'); rg.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, -58, 58 * fl, 0, 6.29); ctx.fill(); }
  else if (l.id === 'harbor') { ctx.fillStyle = '#7f5539'; ctx.fillRect(-120, 26, 240, 16);
    for (const bx of [-80, 30]) { ctx.fillStyle = '#4361ee'; ctx.beginPath();
      ctx.moveTo(bx - 42, 52); ctx.lineTo(bx + 42, 52); ctx.lineTo(bx + 26, 74); ctx.lineTo(bx - 26, 74); ctx.fill();
      ctx.strokeStyle = '#4a3728'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(bx, 52); ctx.lineTo(bx, -18); ctx.stroke();
      ctx.fillStyle = '#fff8e7'; ctx.beginPath(); ctx.moveTo(bx, -16); ctx.lineTo(bx + 34, 34); ctx.lineTo(bx, 34); ctx.fill(); } }
  else if (l.id === 'chapel') { ctx.fillStyle = '#b8c6db'; ctx.fillRect(-46, -84, 92, 92);
    ctx.fillStyle = '#5e7ca6'; ctx.beginPath(); ctx.moveTo(-58, -82); ctx.lineTo(0, -132); ctx.lineTo(58, -82); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(0, -104, 13, 0, 6.29); ctx.fill(); }
  else if (l.id === 'camp') { for (const ox of [-70, 0, 70]) { ctx.fillStyle = '#bc6c25';
    ctx.beginPath(); ctx.moveTo(ox - 42, 24); ctx.lineTo(ox, -44); ctx.lineTo(ox + 42, 24); ctx.fill();
    ctx.fillStyle = '#5b3a29'; ctx.beginPath(); ctx.moveTo(ox - 13, 24); ctx.lineTo(ox, -12); ctx.lineTo(ox + 13, 24); ctx.fill(); } }
  ctx.restore();
  // signpost with the district name — the map reads at a glance
  ctx.fillStyle = 'rgba(43,32,22,.88)';
  const tw = ctx.measureText(l.name).width;
  rr(X - Math.max(64, tw / 2 + 26), Y + 38, Math.max(128, tw + 52), 30, 15); ctx.fill();
  label(`${l.icon} ${l.name}`, X, Y + 59, 16, isTg ? '#ffdf8e' : '#fff8e7', 'center', true);
}
function drawPerson(x, y, c, hue, name, isPlayer) {
  const X = sx(x, c), Y = sy(y, c);
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(X, Y + 20, 17, 6, 0, 0, 6.29); ctx.fill();
  const coat = isPlayer ? '#e76f51' : `hsl(${hue * 360},45%,52%)`;
  ctx.fillStyle = coat; rr(X - 13, Y - 16, 26, 34, 10); ctx.fill();
  ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.arc(X, Y - 26, 12, 0, 6.29); ctx.fill();
  ctx.fillStyle = isPlayer ? '#264653' : '#4a3728';
  ctx.beginPath(); ctx.arc(X, Y - 31, 12.5, Math.PI, 0); ctx.fill();
  ctx.fillRect(X - 16, Y - 32, 32, 5);
  if (name) label(name, X, Y - 48, 12.5, '#ffffff');
}
function drawCourier(c) {
  if (S.riding) { drawPerson(S.px, S.py - 26, c, 0, '', true); }
  else {
    const bob = Math.abs(Math.sin(S.walkPh)) * 3;
    drawPerson(S.px, S.py - bob, c, 0, '', true);
  }
  // the lantern in hand
  const X = sx(S.px, c) + S.face * 24, Y = sy(S.py, c) - 6 + Math.sin(S.t * 5) * 2;
  const rg = ctx.createRadialGradient(X, Y, 2, X, Y, 54);
  rg.addColorStop(0, 'rgba(255,226,140,.95)'); rg.addColorStop(1, 'rgba(255,190,80,0)');
  ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(X, Y, 54, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#8c5a2b'; rr(X - 8, Y - 12, 16, 24, 5); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; rr(X - 5, Y - 8, 10, 15, 3); ctx.fill();
  if (S.pulseCd > 1.9) { ctx.strokeStyle = 'rgba(255,214,120,.8)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(sx(S.px, c), sy(S.py, c), (2.2 - S.pulseCd) * 620, 0, 6.29); ctx.stroke(); }
}
function drawCart(c) {
  const X = sx(S.cart.x, c), Y = sy(S.cart.y, c);
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(X, Y + 22, 44, 10, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#9c6644'; rr(X - 42, Y - 18, 84, 34, 9); ctx.fill();
  ctx.fillStyle = '#bc6c25'; rr(X - 42, Y - 30, 84, 16, 8); ctx.fill();
  for (const ox of [-28, 28]) { ctx.fillStyle = '#4a3728';
    ctx.beginPath(); ctx.arc(X + ox, Y + 18, 13, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#e0c48f'; ctx.beginPath(); ctx.arc(X + ox, Y + 18, 5, 0, 6.29); ctx.fill(); }
  for (let i = -1; i <= 1; i++) { const lx = X + i * 26;
    const rg = ctx.createRadialGradient(lx, Y - 34, 1, lx, Y - 34, 26);
    rg.addColorStop(0, 'rgba(255,220,140,.95)'); rg.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(lx, Y - 34, 26, 0, 6.29); ctx.fill(); }
  if (!S.riding && S.mode === 'play' && Math.hypot(S.cart.x - S.px, S.cart.y - S.py) < 130)
    label('E — ride the ember cart', X, Y - 56, 15, '#ffdf8e', 'center', true);
}
function drawWisp(w, c) {
  const X = sx(w.x, c), Y = sy(w.y, c) + Math.sin(w.ph) * 7;
  const rg = ctx.createRadialGradient(X, Y, 2, X, Y, 46);
  rg.addColorStop(0, w.stun > 0 ? 'rgba(150,140,220,.85)' : 'rgba(70,50,140,.92)');
  rg.addColorStop(1, 'rgba(40,25,90,0)');
  ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(X, Y, 46, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#2b2150'; ctx.beginPath(); ctx.arc(X, Y, 19, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#c9b8ff';
  ctx.beginPath(); ctx.arc(X - 7, Y - 3, 3.6, 0, 6.29); ctx.arc(X + 7, Y - 3, 3.6, 0, 6.29); ctx.fill();
  if (w.stun > 0) label('✦ ✦', X, Y - 30, 15, '#e6dcff');
}

// ---------------- HUD, minimap, screens ----------------
function panel(x, y, w, h) {
  ctx.fillStyle = 'rgba(24,34,28,.82)'; rr(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,140,.55)'; ctx.lineWidth = 2; rr(x, y, w, h, 14); ctx.stroke();
}
function drawMinimap(x, y, w, h, big) {
  panel(x - 8, y - 8, w + 16, h + 16);
  ctx.save(); rr(x, y, w, h, 10); ctx.clip();
  ctx.fillStyle = '#5c8a52'; ctx.fillRect(x, y, w, h);
  const mx = wx => x + wx / WORLD.w * w, my = wy => y + wy / WORLD.h * h;
  ctx.fillStyle = '#6ec1d8';
  ctx.beginPath(); ctx.ellipse(mx(1720), my(1080), 330 / WORLD.w * w, 210 / WORLD.h * h, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#6ec1d8'; ctx.lineWidth = Math.max(3, w / 90); ctx.beginPath();
  for (let wy = 0; wy <= WORLD.h; wy += 100) wy === 0 ? ctx.moveTo(mx(riverX(wy)), my(wy)) : ctx.lineTo(mx(riverX(wy)), my(wy));
  ctx.stroke();
  ctx.strokeStyle = '#e8d5a3'; ctx.lineWidth = Math.max(2.5, w / 130); ctx.beginPath();
  ROAD.forEach(([rx, ry], i) => i ? ctx.lineTo(mx(rx), my(ry)) : ctx.moveTo(mx(rx), my(ry))); ctx.stroke();
  const tg = target();
  if (tg) { ctx.strokeStyle = '#ffbe46'; ctx.lineWidth = 3; ctx.setLineDash([7, 6]); ctx.lineDashOffset = -S.t * 40;
    ctx.beginPath(); ctx.moveTo(mx(S.px), my(S.py)); ctx.lineTo(mx(tg.x), my(tg.y)); ctx.stroke(); ctx.setLineDash([]); }
  for (const l of LANDMARKS) {
    ctx.fillStyle = l.color; ctx.beginPath(); ctx.arc(mx(l.x), my(l.y), big ? 7 : 4.5, 0, 6.29); ctx.fill();
    if (big) label(`${l.icon} ${l.name}`, mx(l.x), my(l.y) - 13, 15, '#fff8e7', 'center', true);
  }
  if (tg) { ctx.strokeStyle = '#ffdf8e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(mx(tg.x), my(tg.y), (big ? 16 : 10) + Math.sin(S.t * 4) * 3, 0, 6.29); ctx.stroke(); }
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#e76f51'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(mx(S.px), my(S.py), big ? 8 : 5.5, 0, 6.29); ctx.fill(); ctx.stroke();
  ctx.restore();
  label(big ? '🗺 Emberfall Vale — M to close' : '🗺 VALE MAP · M', x + w / 2, y - 16, big ? 19 : 13.5, '#ffdf8e', 'center', true);
}
function drawHUD() {
  const tg = target();
  panel(16, 16, 430, 118);
  label('🏮 LANTERN COURIER', 36, 48, 21, '#ffdf8e', 'left', true);
  if (tg) {
    label(`Quest ${S.stage + 1}/5: deliver to ${tg.name}`, 36, 78, 17, '#fff8e7', 'left', true);
    label(`${distanceLabel(S.px, S.py, tg)} ${compassWord(S.px, S.py, tg)} · follow the golden route`, 36, 104, 15, '#cfe8c9', 'left');
    for (let i = 0; i < 5; i++) { ctx.fillStyle = i < S.stage ? '#ffcf56' : 'rgba(255,255,255,.25)';
      ctx.beginPath(); ctx.arc(370 + i * 0 + i * 0, 0, 0, 0, 6.29); ctx.fill();
      label(i < S.stage ? '🏮' : '·', 352 + i * 22, 50, 17); }
  } else label('All five lanterns delivered!', 36, 82, 18, '#fff8e7', 'left', true);
  panel(16, 146, 430, 52);
  const mm = Math.floor(Math.max(0, S.timeLeft) / 60), ss = String(Math.floor(Math.max(0, S.timeLeft) % 60)).padStart(2, '0');
  label(`⏳ ${mm}:${ss} to full dark`, 36, 180, 18, S.timeLeft < 60 ? '#ff9d9d' : '#fff8e7', 'left', true);
  label(`⭐ ${S.score}`, 238, 180, 18, '#ffdf8e', 'left', true);
  label(`✨ ${S.shards}`, 330, 180, 18, '#fff7ae', 'left', true);
  label('❤️'.repeat(Math.max(0, S.hearts)) + '🖤'.repeat(5 - Math.max(0, S.hearts)), 36, 228, 19, '#fff', 'left');
  if (S.riding) label('🛒 riding the ember cart', 196, 228, 16, '#ffdf8e', 'left', true);
  drawMinimap(W - 246, 46, 218, 160, false);
  if (S.bigMap) { ctx.fillStyle = 'rgba(10,16,20,.55)'; ctx.fillRect(0, 0, W, H);
    drawMinimap(W / 2 - 430, H / 2 - 300, 860, 600, true); }
  if (S.toastT > 0 && S.toast) {
    ctx.font = 'bold 19px Georgia, serif';
    const tw = Math.min(W - 80, ctx.measureText(S.toast).width + 56);
    panel(W / 2 - tw / 2, H - 108, tw, 52);
    label(S.toast, W / 2, H - 74, 19, '#fff3d6', 'center', true);
  }
  label('WASD move · Shift sprint · E ride/talk · Space pulse · M map · P pause', W / 2, H - 18, 14.5, 'rgba(255,248,231,.92)');
}
function button(cx, cy, text) {
  ctx.fillStyle = '#e76f51'; rr(cx - 130, cy - 28, 260, 56, 28); ctx.fill();
  ctx.strokeStyle = '#ffdf8e'; ctx.lineWidth = 3; rr(cx - 130, cy - 28, 260, 56, 28); ctx.stroke();
  label(text, cx, cy + 8, 23, '#fff8e7', 'center', true);
}
function drawTitle() {
  ctx.fillStyle = 'rgba(18,26,34,.42)'; ctx.fillRect(0, 0, W, H);
  label('🏮 EMBERFALL VALE 🏮', W / 2, H * 0.20, Math.min(64, W / 16), '#ffdf8e', 'center', true);
  label('— Lantern Courier —', W / 2, H * 0.20 + 46, 30, '#fff3d6', 'center', true);
  const lines = [
    'One valley, eight districts, five lanterns to deliver before full dark.',
    'Cross on foot or ride the ember cart. Follow the golden route, gather',
    'fireflies, talk to villagers — and pulse the shadow wisps off your light.',
  ];
  lines.forEach((l, i) => label(l, W / 2, H * 0.36 + i * 30, 20, '#eaf6e3'));
  button(W / 2, H * 0.62 + 28, '▶  Start the shift');
  label('WASD / arrows move · Shift sprint · E ride & talk · Space lantern pulse · M map', W / 2, H * 0.62 + 96, 16.5, '#cfe8c9');
  label('Harbor → Market → Mill → Crystal Lake → Watchtower → Ember Shrine', W / 2, H * 0.62 + 126, 16.5, '#ffdf8e', 'center', true);
}
function drawEnd() {
  ctx.fillStyle = 'rgba(14,18,30,.58)'; ctx.fillRect(0, 0, W, H);
  label(S.mode === 'win' ? '🌅 THE VALE GLOWS!' : '🌑 FULL DARK', W / 2, H * 0.26, 52, S.mode === 'win' ? '#ffdf8e' : '#c9b8ff', 'center', true);
  label(S.endWhy || '', W / 2, H * 0.26 + 48, 21, '#fff3d6');
  label(`Deliveries ${S.stage}/5   ·   Fireflies ✨ ${S.shards}   ·   Hearts left ${Math.max(0, S.hearts)}`, W / 2, H * 0.44, 21, '#eaf6e3');
  if (S.deliveredAt.length) label('Lit: ' + S.deliveredAt.join(' → '), W / 2, H * 0.44 + 36, 18, '#cfe8c9');
  label(`FINAL SCORE  ⭐ ${S.finalScore}`, W / 2, H * 0.56, 34, '#ffdf8e', 'center', true);
  button(W / 2, H * 0.66 + 28, '↻  Ride again (R)');
}
function draw() {
  const c = cam();
  drawWorld(c);
  if (S.mode === 'title') drawTitle();
  else { drawHUD(); if (S.mode === 'pause') { ctx.fillStyle = 'rgba(10,16,20,.5)'; ctx.fillRect(0, 0, W, H);
      label('⏸ Paused — P to resume', W / 2, H / 2, 36, '#ffdf8e', 'center', true); }
    if (S.mode === 'win' || S.mode === 'lose') drawEnd(); }
}
// deterministic screenshot scenes (?shot=1..4): real gameplay states, posed
function applyShot(n) {
  reset(); S.mode = 'play';
  const place = (x, y, stage, score, shards, hearts, timeLeft, riding) => {
    S.px = S.camX = x; S.py = S.camY = y; S.stage = stage; S.score = score;
    S.shards = shards; S.hearts = hearts; S.timeLeft = timeLeft; S.riding = riding;
    S.cart.x = riding ? x : x + 90; S.cart.y = riding ? y + 16 : y + 40;
    S.deliveredAt = DELIVERIES.slice(0, stage).map(d => landmarkById(d.to).name);
  };
  if (n === '1') { place(650, 1975, 0, 125, 6, 5, 282, false); toast('Deliver the festival lanterns to Ember Market!'); }
  if (n === '2') { place(1120, 1640, 1, 640, 17, 5, 228, true); toast('✔ Mabel waves from her stall. Next: Old Bramble Mill'); }
  if (n === '3') { place(1900, 1380, 3, 1480, 31, 4, 164, true);
    S.wisps = [{x:1720,y:1240,stun:0,ph:1},{x:2080,y:1520,stun:2,ph:3}];
    toast('Over the Stone Bridge — the Watchtower lens is due!'); }
  if (n === '4') { place(2760, 520, 4, 2310, 44, 4, 96, false);
    S.wisps = [{x:2620,y:430,stun:0,ph:2},{x:2900,y:640,stun:0,ph:4},{x:2700,y:680,stun:2,ph:0}];
    S.pulseCd = 2.0; toast('The First Lantern, almost home. Pulse the wisps!'); }
  if (n === 'map') { place(1500, 1200, 2, 980, 22, 5, 205, true); S.bigMap = true; }
}
if (SHOT) applyShot(SHOT);
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (!SHOT) update(dt); else { S.t += dt; }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
