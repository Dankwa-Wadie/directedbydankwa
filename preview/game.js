// FINAL CUT: an opt-in boss fight against the eye of a fallen god, played on the portfolio itself.
// Your page is the level: text, buttons and project cards are platforms and cover. Esc leaves, and the page rebuilds itself.
(() => {
const btn = document.getElementById('fight-btn');
const coarse = matchMedia('(pointer: coarse)').matches;
const ANSI = { red: '#cd3131', bred: '#f14c4c', grn: '#0dbc79', yel: '#e5e510', byel: '#f5f543', blu: '#2472c8', mag: '#bc3fbc', cyn: '#11a8cd', bcyn: '#29b8db', wht: '#e5e5e5' };
const BONE = '#ece6dc', BLOOD = '#b3262d', SAND = '#d8c9b0', BAR = 46;
const best = () => +localStorage.getItem('finalcut-best') || 0;

let AC, noise;
function sfx(k) {
  try { if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); noise = AC.createBuffer(1, AC.sampleRate * 0.4, AC.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } } catch (e) { return; }
  const now = AC.currentTime, gn = AC.createGain(); gn.connect(AC.destination);
  if (k === 'boom' || k === 'crack' || k === 'ink') { const n = AC.createBufferSource(), f = AC.createBiquadFilter(); n.buffer = noise;
    f.type = k === 'boom' ? 'lowpass' : 'highpass'; f.frequency.value = k === 'boom' ? 400 : k === 'ink' ? 2500 : 900;
    const v = k === 'boom' ? 0.7 : k === 'ink' ? 0.06 : 0.3, d = k === 'boom' ? 0.6 : k === 'ink' ? 0.05 : 0.25;
    gn.gain.setValueAtTime(v, now); gn.gain.exponentialRampToValueAtTime(0.001, now + d); n.connect(f).connect(gn); n.start(now); n.stop(now + d); return; }
  const o = AC.createOscillator(), [type, f0, f1, v, d] = { thump: ['sine', 60, 38, 0.5, 0.35], hurt: ['sawtooth', 220, 70, 0.15, 0.3], creak: ['sawtooth', 90, 140, 0.08, 0.55], flash: ['square', 1400, 300, 0.08, 0.2], jet: ['triangle', 70, 60, 0.03, 0.08] }[k];
  o.type = type; o.frequency.setValueAtTime(f0, now); o.frequency.exponentialRampToValueAtTime(f1, now + d * 0.8);
  gn.gain.setValueAtTime(0.0001, now); gn.gain.linearRampToValueAtTime(v, now + 0.02); gn.gain.exponentialRampToValueAtTime(0.001, now + d); o.connect(gn); o.start(now); o.stop(now + d + 0.05);
}
let cv, g, W, H, F = null, keys = {}, mouse = { x: 0, y: 0, down: false }, raf = 0, last = 0;
const FIGHT = (window.FIGHT = { active: false });

// ---------- entering and leaving ----------
function start() {
  if (coarse) { btn.textContent = '⚔ Fight on a computer: it needs a keyboard and mouse'; return; }
  if (F) return;
  scrollTo(0, 0);
  setTimeout(() => {
    cv = document.createElement('canvas'); cv.id = 'game'; document.body.appendChild(cv);
    W = innerWidth; H = innerHeight; const r = devicePixelRatio || 1; cv.width = W * r; cv.height = H * r; g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0);
    document.documentElement.classList.add('fighting');
    const take = (+localStorage.getItem('finalcut-takes') || 12) + 1; localStorage.setItem('finalcut-takes', take);
    F = {
      t: 0, take, state: 'intro', stateT: 0,
      p: { x: 120, y: H - BAR - 40, vx: 0, vy: 0, w: 18, h: 34, ground: false, hp: 100, fuel: 1, ink: 1, face: 1, hurt: 0, shield: 0 },
      weapon: 0, cool: 0, heat: 0, ammo: [Infinity, 6, Infinity, 3, 1],
      plats: collectPlatforms(), drawn: [], stroke: null, shots: [], parts: [], beam: null, tears: [],
      eye: { x: W / 2, y: H * 0.36, R: Math.min(W * 0.28, H * 0.42), hp: 1000, open: 0, gx: 0, gy: 0, rage: 0, stun: 0, wide: 0, nextBlink: 3, blinkT: -1, nextBeam: 3.5, nextTear: 2 },
      flash: 0, shake: 0, panel: null,
    };
    Object.assign(FIGHT, { active: true });
    addEventListener('keydown', onKey, true); addEventListener('keyup', onKeyUp, true);
    cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerdown', onDown); addEventListener('pointerup', onUp);
    cv.addEventListener('contextmenu', (e) => e.preventDefault()); cv.addEventListener('wheel', (e) => { F.weapon = (F.weapon + (e.deltaY > 0 ? 1 : 4)) % 5; }, { passive: true });
    last = performance.now(); raf = requestAnimationFrame(loop);
  }, 120);
}
function stop() {
  if (!F) return;
  cancelAnimationFrame(raf); F.plats.forEach((p) => p.el && (p.el.style.visibility = '')); cv.remove();
  document.documentElement.classList.remove('fighting'); F = null; FIGHT.active = false; keys = {};
  removeEventListener('keydown', onKey, true); removeEventListener('keyup', onKeyUp, true); removeEventListener('pointerup', onUp);
}
btn && btn.addEventListener('click', start);
let typed = '';
addEventListener('keydown', (e) => { if (F || e.key.length !== 1) return; typed = (typed + e.key.toLowerCase()).slice(-5); if (typed === 'fight') start(); });

// ---------- the page as a level ----------
function collectPlatforms() {
  const out = [];
  document.querySelectorAll('h1, .role, .lede, .cta .btn, .proof li, .ansi-title, main article, .info > div, #camera, footer .contact a').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.bottom < BAR || r.top > H - BAR || r.width < 20) return;
    out.push({ x: r.left, y: r.top, w: r.width, h: r.height, el, hp: el.matches('main article') ? 6 : 3 });
  });
  return out;
}
const solids = () => F.plats.filter((p) => p.hp > 0).concat(F.drawn);

// ---------- input ----------
function onKey(e) {
  if (!F) return;
  if (e.key === 'Escape') { e.preventDefault(); stop(); return; }
  if ((F.state === 'won' || F.state === 'lost') && e.key.toLowerCase() === 'r') { stop(); start(); return; }
  if (/^[1-5]$/.test(e.key)) F.weapon = +e.key - 1;
  if ([' ', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault();
  keys[e.key.toLowerCase()] = true; e.stopPropagation();
}
function onKeyUp(e) { if (!F) return; keys[e.key.toLowerCase()] = false; if (e.key === 'Shift') finishStroke(); }
function onMove(e) { mouse.x = e.clientX; mouse.y = e.clientY; if (F && F.stroke) F.stroke.push([mouse.x, mouse.y]); }
function onDown(e) {
  mouse.down = true;
  if (!F || F.state !== 'fight') return;
  if (e.button === 2) fire(1, true);   // right click: quick reel bomb
  else if (keys.shift) F.stroke = [[mouse.x, mouse.y]];
}
function onUp() { mouse.down = false; if (F && F.stroke) finishStroke(); }

// ---------- drawing creates objects: a line is a platform or wall, a circle is a shield ----------
function finishStroke() {
  const s = F && F.stroke; if (!s) return; F.stroke = null;
  if (s.length < 4) return;
  let len = 0; for (let i = 1; i < s.length; i++) len += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
  const cx = s.reduce((a, p) => a + p[0], 0) / s.length, cy = s.reduce((a, p) => a + p[1], 0) / s.length;
  let sweep = 0; for (let i = 1; i < s.length; i++) { let d = Math.atan2(s[i][1] - cy, s[i][0] - cx) - Math.atan2(s[i - 1][1] - cy, s[i - 1][0] - cx); sweep += Math.atan2(Math.sin(d), Math.cos(d)); }
  const closed = Math.hypot(s[0][0] - s[s.length - 1][0], s[0][1] - s[s.length - 1][1]) < len * 0.25;
  if (Math.abs(sweep) > 5 && closed) {
    if (F.p.ink < 0.35) return say('OUT OF INK');
    F.p.ink -= 0.35; F.p.shield = 5; burst(F.p.x, F.p.y - 17, 30, [ANSI.cyn, ANSI.bcyn, BONE], 'o○◯'); return;
  }
  const cost = Math.min(0.6, len / 1400); if (F.p.ink < cost) return say('OUT OF INK');
  F.p.ink -= cost;
  const xs = s.map((p) => p[0]), ys = s.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (x1 - x0 >= y1 - y0) F.drawn.push({ x: x0, y: cy - 5, w: x1 - x0, h: 10, life: 6, drawn: true });
  else F.drawn.push({ x: cx - 6, y: y0, w: 12, h: y1 - y0, life: 6, drawn: true });
}

// ---------- weapons ----------
const WEAPONS = [
  { name: 'INK', cool: 0.09 }, { name: 'REEL', cool: 0.6 }, { name: 'SPOT', cool: 0 }, { name: 'FLASH', cool: 0.8 }, { name: 'APPLE', cool: 1 }];
function fire(w = F.weapon, quick = false) {
  const p = F.p, ox = p.x, oy = p.y - 22, a = Math.atan2(mouse.y - oy, mouse.x - ox);
  if (F.cool > 0 && !quick) return; if (F.ammo[w] <= 0) return say(WEAPONS[w].name + ' EMPTY');
  if (w === 2) return;   // the spotlight is a held beam, handled every frame
  F.ammo[w]--; F.cool = WEAPONS[w].cool; p.face = Math.cos(a) >= 0 ? 1 : -1;
  sfx(w === 3 ? 'flash' : w === 0 ? 'ink' : 'creak');
  if (w === 0) F.shots.push({ k: 'ink', x: ox, y: oy, vx: Math.cos(a) * 950, vy: Math.sin(a) * 950, g: 0, life: 1.2 });
  if (w === 1) F.shots.push({ k: 'reel', x: ox, y: oy, vx: Math.cos(a) * 620, vy: Math.sin(a) * 620, g: 1100, life: 1.4 });
  if (w === 4) F.shots.push({ k: 'apple', x: ox, y: oy, vx: Math.cos(a) * 760, vy: Math.sin(a) * 760, g: 500, life: 2, spin: 0 });
  if (w === 3) {   // flash bulb: if the eye can see you, it's blinded
    F.flash = 0.25; const e = F.eye;
    if (e.open > 0.4 && !blocked(e.x, e.y, ox, oy)) { e.stun = 2; e.wide = 0; say('BLINDED'); } else say('IT LOOKED AWAY');
  }
}
// where the pupil actually is on screen (matches the eye shader's gaze offset)
const iris = () => { const e = F.eye; return [e.x + e.gx * 0.3 * e.R, e.y + e.gy * 0.16 * e.R]; };
function hitEye(x, y, dmg, label) {
  const e = F.eye, [ix, iy] = iris();
  if (Math.abs(x - e.x) > e.R * 0.95 || Math.abs(y - e.y) > e.R * 0.45 * Math.max(0.15, e.open)) return false;
  const onIris = Math.hypot(x - ix, y - iy) < e.R * 0.29 && e.open > 0.5;
  const mult = !onIris ? 0.15 : e.wide > 0 ? 3 : 1;
  const d = dmg * mult; e.hp = Math.max(0, e.hp - d);
  if (onIris && e.wide > 0) burst(x, y, 10, [ANSI.bred, ANSI.red, BLOOD], '*+x#');
  if (label && onIris) panel(label);
  return true;
}
function explode(x, y, r, dmg) {
  sfx('boom'); burst(x, y, 70, [ANSI.yel, ANSI.byel, ANSI.red, ANSI.bred, ANSI.wht], '*+x#@%░▒▓'); F.shake = 0.3;
  hitEye(x, y, dmg);
  F.plats.forEach((p) => { if (p.hp > 0 && x > p.x - r && x < p.x + p.w + r && y > p.y - r && y < p.y + p.h + r) damagePlat(p, 3); });
  const p = F.p; if (Math.hypot(p.x - x, p.y - 17 - y) < r) hurt(12);
}
function damagePlat(p, d) {
  if (p.drawn || p.hp <= 0) return; p.hp -= d;
  if (p.hp <= 0) { p.el.style.visibility = 'hidden'; crumble(p); sfx('crack'); }
}
function crumble(p) {   // the element turns to ANSI dust
  const n = Math.min(160, (p.w * p.h) / 180);
  for (let i = 0; i < n; i++) F.parts.push({ x: p.x + Math.random() * p.w, y: p.y + Math.random() * p.h, vx: 40 + Math.random() * 120, vy: -30 - Math.random() * 90, g: 120, life: 0.8 + Math.random() * 0.8, t: 0,
    ch: '░▒▓.:*'[Math.floor(Math.random() * 6)], c: [BONE, SAND, ANSI.wht, ANSI.cyn][Math.floor(Math.random() * 4)] });
}
function burst(x, y, n, cols, chars) {
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = 80 + Math.random() * 380;
    F.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 300, life: 0.3 + Math.random() * 0.6, t: 0, ch: chars[Math.floor(Math.random() * chars.length)], c: cols[Math.floor(Math.random() * cols.length)] }); }
}
function hurt(d) { const p = F.p; if (p.hurt > 0) return; if (p.shield > 0) { p.shield = 0; burst(p.x, p.y - 17, 30, [ANSI.cyn, BONE], 'o○'); say('SHIELD BROKE'); return; }
  sfx('hurt'); p.hp -= d; p.hurt = 0.6; F.shake = 0.2; if (p.hp <= 0) { F.state = 'lost'; F.stateT = 0; } }
let sayT = 0, sayText = ''; function say(t) { sayText = t; sayT = 1.2; }
function panel(text) { F.panel = { text, t: 0 }; }

// line of sight: the first solid between two points (your projects are cover)
function firstHit(x0, y0, x1, y1) {
  let best = null, bt = 1;
  for (const p of solids()) {
    let t0 = 0, t1 = 1; const dx = x1 - x0, dy = y1 - y0, P = [-dx, dx, -dy, dy], Q = [x0 - p.x, p.x + p.w - x0, y0 - p.y, p.y + p.h - y0]; let ok = true;
    for (let i = 0; i < 4; i++) { if (P[i] === 0) { if (Q[i] < 0) { ok = false; break; } } else { const r = Q[i] / P[i]; if (P[i] < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); } }
    if (ok && t0 <= t1 && t0 < bt) { bt = t0; best = p; }
  }
  return [best, bt];
}
const blocked = (x0, y0, x1, y1) => !!firstHit(x0, y0, x1, y1)[0];

// ---------- the loop ----------
function loop(now) {
  const dt = Math.min(0.033, (now - last) / 1000); last = now;
  update(dt); render(); raf = requestAnimationFrame(loop);
}
function update(dt) {
  F.t += dt; F.stateT += dt; sayT -= dt; F.flash -= dt; F.shake -= dt; F.cool -= dt;
  const e = F.eye, p = F.p;
  if (F.state === 'intro') { e.open = Math.min(1, F.stateT / 1.6); if (F.stateT > 2.2) { F.state = 'fight'; F.stateT = 0; } }
  else if (F.state === 'won') { e.open = Math.max(0, e.open - dt * 2); }
  // eye behaviour: tracks you, blinks, then its pupil is wide for a moment (that's when it's vulnerable)
  if (F.state === 'fight') {
    const tx = Math.max(-1, Math.min(1, (p.x - e.x) / (W * 0.4))), ty = Math.max(-1, Math.min(1, (p.y - e.y) / (H * 0.4)));
    e.gx += (tx - e.gx) * dt * 3; e.gy += (ty - e.gy) * dt * 3;
    e.wide -= dt; e.stun -= dt; e.nextBlink -= dt; e.nextBeam -= dt; e.nextTear -= dt;
    if (e.stun > 0) e.open = Math.max(0, e.open - dt * 6);
    else if (e.blinkT >= 0) { e.blinkT += dt; e.open = e.blinkT < 0.15 ? 1 - e.blinkT / 0.15 : Math.min(1, (e.blinkT - 0.15) / 0.15); if (e.blinkT > 0.3) { e.blinkT = -1; e.wide = 1.6; sfx('thump'); } }
    else { const wasClosed = e.open < 0.9; e.open = Math.min(1, e.open + dt * 3); if (wasClosed && e.open >= 1 && e.wide <= 0) e.wide = 2.5; }
    if (e.nextBlink <= 0 && e.stun <= 0) { e.blinkT = 0; e.nextBlink = 4 + Math.random() * 2.5; }
    e.rage += ((e.wide > 0 ? 1 : 0) - e.rage) * dt * 6;
    const phase = e.hp > 660 ? 1 : 2;
    // gaze beam: a warning flicker, then it sweeps across you; anything solid in the way takes the hit
    if (!F.beam && e.nextBeam <= 0 && e.open > 0.8) { const [ix, iy] = iris(), a = Math.atan2(p.y - 17 - iy, p.x - ix), dir = Math.random() < 0.5 ? -1 : 1;
      F.beam = { t: 0, a0: a - 0.45 * dir, a1: a + 0.45 * dir }; e.nextBeam = phase === 1 ? 5 : 3.5; }
    if (F.beam) { const b = F.beam; b.t += dt;
      if (b.t > 0.8 && e.open > 0.5) { const k = Math.min(1, (b.t - 0.8) / 1.5), a = b.a0 + (b.a1 - b.a0) * k, [ix, iy] = iris();
        const x1 = ix + Math.cos(a) * 3000, y1 = iy + Math.sin(a) * 3000, [hit, t] = firstHit(ix, iy, x1, y1);
        b.end = [ix + (x1 - ix) * t, iy + (y1 - iy) * t]; b.a = a;
        if (hit) damagePlat(hit, dt * 2.2);
        const ex = b.end[0] - ix, ey = b.end[1] - iy, L = Math.hypot(ex, ey), px = p.x - ix, py = p.y - 17 - iy, proj = (px * ex + py * ey) / L;
        if (proj > 0 && proj < L && Math.abs(px * ey - py * ex) / L < 16) hurt(18); }
      if (b.t > 2.3 || e.stun > 0) F.beam = null; }
    // tears: phase two rains red spikes
    if (phase === 2 && e.nextTear <= 0 && e.open > 0.6) { for (let i = 0; i < 5; i++) F.tears.push({ x: e.x + (Math.random() - 0.5) * e.R * 1.6, y: e.y + e.R * 0.3, vy: 120 + Math.random() * 120 }); e.nextTear = 1.1; }
    if (e.hp <= 0) { F.state = 'won'; F.stateT = 0; const time = F.t; if (!best() || time < best()) localStorage.setItem('finalcut-best', time.toFixed(1));
      burst(e.x, e.y, 400, [ANSI.red, ANSI.bred, BONE, ANSI.wht, ANSI.yel], '@#%*+=-:.░▒▓'); panel('CUT. THAT\'S A WRAP.'); }
  }
  F.tears = F.tears.filter((t) => { t.vy += 600 * dt; t.y += t.vy * dt; if (Math.abs(t.x - p.x) < 12 && Math.abs(t.y - (p.y - 17)) < 20) { hurt(10); return false; }
    const [hit] = firstHit(t.x, t.y - 8, t.x, t.y + 8); if (hit) { damagePlat(hit, 0.4); return false; } return t.y < H; });
  Object.assign(FIGHT, { x: e.x, y: e.y, R: e.R, open: e.open, gx: e.gx, gy: e.gy, rage: Math.min(1, e.rage + (F.state === 'won' ? 1 : 0)) });
  if (F.state !== 'fight') { stepParts(dt); return; }

  // player: run, jump, jetpack (hold jump in the air)
  const left = keys.a || keys.arrowleft, right = keys.d || keys.arrowright, jump = keys.w || keys[' '] || keys.arrowup;
  p.vx += ((right ? 1 : 0) - (left ? 1 : 0)) * 2600 * dt; p.vx *= p.ground ? 0.82 : 0.94; p.vx = Math.max(-300, Math.min(300, p.vx));
  if (jump && p.ground) { p.vy = -560; p.ground = false; p.jetReady = false; }
  if (!jump) p.jetReady = true;
  p.jet = jump && !p.ground && p.jetReady && p.fuel > 0;
  if (p.jet) { p.vy -= 2700 * dt; p.fuel -= dt * 0.45; for (let i = 0; i < 3; i++) F.parts.push({ x: p.x - p.face * 6, y: p.y - 8, vx: (Math.random() - 0.5) * 60, vy: 160 + Math.random() * 120, g: 0, life: 0.35, t: 0, ch: '░▒▓*'[Math.floor(Math.random() * 4)], c: [ANSI.yel, ANSI.byel, ANSI.red, '#666'][Math.floor(Math.random() * 4)] }); }
  p.vy += 1700 * dt; p.vy = Math.max(-520, Math.min(900, p.vy));
  const prevBottom = p.y; p.x += p.vx * dt; p.y += p.vy * dt; p.ground = false;
  if (p.vy >= 0 && !keys.s && !keys.arrowdown) for (const s of solids()) if (p.x > s.x - 6 && p.x < s.x + s.w + 6 && prevBottom <= s.y + 1 && p.y >= s.y) { p.y = s.y; p.vy = 0; p.ground = true; }
  if (p.y >= H - BAR) { p.y = H - BAR; p.vy = 0; p.ground = true; }
  if (p.y - p.h < BAR) { p.y = BAR + p.h; p.vy = Math.max(0, p.vy); }
  p.x = Math.max(10, Math.min(W - 10, p.x));
  if (p.ground) p.fuel = Math.min(1, p.fuel + dt * 0.8);
  p.ink = Math.min(1, p.ink + dt * 0.1); p.hurt -= dt; p.shield -= dt; if (Math.abs(p.vx) > 20) p.face = Math.sign(p.vx);
  if (keys.shift && F.stroke === null && mouse.down) F.stroke = [[mouse.x, mouse.y]];
  // weapons
  if (mouse.down && !keys.shift && !F.stroke && F.weapon !== 2) fire();
  F.spot = null;
  if (mouse.down && !keys.shift && F.weapon === 2 && F.heat < 1) {
    const ox = p.x, oy = p.y - 22, a = Math.atan2(mouse.y - oy, mouse.x - ox), x1 = ox + Math.cos(a) * 3000, y1 = oy + Math.sin(a) * 3000;
    const [hit, t] = firstHit(ox, oy, x1, y1), ex = ox + (x1 - ox) * t, ey = oy + (y1 - oy) * t;
    // walk the beam; it stops at the eye if it reaches it before any cover
    let end = [ex, ey]; for (let s = 0; s < Math.hypot(ex - ox, ey - oy); s += 8) { const x = ox + Math.cos(a) * s, y = oy + Math.sin(a) * s; if (hitEye(x, y, 70 * dt)) { end = [x, y]; break; } }
    if (end[0] === ex && hit) damagePlat(hit, dt * 1.5);
    F.spot = [ox, oy, end[0], end[1]]; F.heat += dt * 0.45; if (F.heat >= 1) say('OVERHEATED');
  } else F.heat = Math.max(0, F.heat - dt * 0.35);
  // projectiles
  F.shots = F.shots.filter((s) => {
    s.life -= dt; s.vy += s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.spin = (s.spin || 0) + dt * 12;
    if (s.k === 'ink' && hitEye(s.x, s.y, 9)) { burst(s.x, s.y, 4, [BONE, ANSI.wht], '.*'); return false; }
    if (s.k === 'apple' && hitEye(s.x, s.y, 0)) { const [ix, iy] = iris(), onPupil = Math.hypot(s.x - ix, s.y - iy) < F.eye.R * 0.29 && F.eye.open > 0.5;
      F.eye.hp = Math.max(0, F.eye.hp - (onPupil ? (F.eye.wide > 0 ? 520 : 300) : 60)); explode(s.x, s.y, 60, 0); panel(onPupil ? 'CUT!' : 'MISSED THE PUPIL'); return false; }
    const [hit] = firstHit(s.x - s.vx * dt, s.y - s.vy * dt, s.x, s.y);
    if (hit) { if (s.k === 'ink') { damagePlat(hit, 0.15); burst(s.x, s.y, 3, [SAND], '.'); return false; } if (s.k === 'apple') { explode(s.x, s.y, 60, 40); return false; } s.vy *= -0.4; s.vx *= 0.6; }
    if (s.k === 'reel' && (s.life <= 0 || hitEye(s.x, s.y, 0))) { explode(s.x, s.y, 95, 70); return false; }
    return s.life > 0 && s.x > -50 && s.x < W + 50 && s.y < H + 50;
  });
  F.drawn = F.drawn.filter((d) => (d.life -= dt) > 0);
  stepParts(dt);
}
function stepParts(dt) {
  F.parts = F.parts.filter((q) => { q.t += dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; return q.t < q.life; });
  if (F.panel) F.panel.t += dt;
}

// ---------- drawing ----------
function txt(s, x, y, c, size = 12, align = 'left') { g.font = `bold ${size}px Menlo,monospace`; g.textAlign = align; g.fillStyle = c; g.fillText(s, x, y); }
function bar(x, y, n, k, on, off) { let s = ''; for (let i = 0; i < n; i++) s += i < Math.round(k * n) ? '▓' : '░'; txt(s, x, y, on); }
function render() {
  const e = F.eye, p = F.p;
  g.save(); g.clearRect(0, 0, W, H);
  if (F.shake > 0) g.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
  g.textBaseline = 'middle';
  // crumbled elements leave scorched outlines
  F.plats.forEach((q) => { if (q.hp <= 0) { g.strokeStyle = 'rgba(179,38,45,.25)'; g.setLineDash([3, 5]); g.strokeRect(q.x, q.y, q.w, q.h); g.setLineDash([]); } });
  // drawn ink: platforms and walls made of ANSI blocks
  F.drawn.forEach((d) => { const blink = d.life < 1 && Math.floor(d.life * 10) % 2; if (blink) return;
    g.font = 'bold 12px Menlo,monospace'; g.fillStyle = ANSI.bcyn;
    if (d.w >= d.h) for (let x = d.x; x < d.x + d.w; x += 7) g.fillText('▓', x, d.y + 5); else for (let y = d.y; y < d.y + d.h; y += 11) g.fillText('▓', d.x + 2, y + 5); });
  if (F.stroke) { g.fillStyle = ANSI.cyn; g.font = 'bold 12px Menlo,monospace'; F.stroke.forEach(([x, y], i) => i % 2 || g.fillText('▒', x - 3, y)); }
  // the god's gaze
  if (F.beam && F.beam.t <= 0.8) { const [ix, iy] = iris(); g.strokeStyle = `rgba(241,76,76,${Math.random() * 0.6})`; g.lineWidth = 1; g.beginPath(); g.moveTo(ix, iy); g.lineTo(ix + Math.cos(F.beam.a0) * 3000, iy + Math.sin(F.beam.a0) * 3000); g.stroke(); }
  if (F.beam && F.beam.end) { const [ix, iy] = iris(), [ex, ey] = F.beam.end; g.font = 'bold 14px Menlo,monospace';
    for (let s = 0, L = Math.hypot(ex - ix, ey - iy); s < L; s += 9) { g.fillStyle = Math.random() < 0.5 ? ANSI.bred : BLOOD; g.fillText('█▓▒'[Math.floor(Math.random() * 3)], ix + (ex - ix) * s / L - 4, iy + (ey - iy) * s / L); } }
  F.tears.forEach((t) => txt('|', t.x, t.y, ANSI.bred, 16, 'center'));
  // spotlight
  if (F.spot) { const [x0, y0, x1, y1] = F.spot, L = Math.hypot(x1 - x0, y1 - y0); for (let s = 0; s < L; s += 8) txt('=', x0 + (x1 - x0) * s / L, y0 + (y1 - y0) * s / L, Math.random() < 0.5 ? ANSI.byel : ANSI.yel, 13, 'center'); }
  // projectiles
  F.shots.forEach((s) => { if (s.k === 'ink') txt('•', s.x, s.y, BONE, 14, 'center');
    if (s.k === 'reel') txt('◎', s.x, s.y, SAND, 18, 'center');
    if (s.k === 'apple') { txt('@', s.x, s.y, ANSI.bred, 20, 'center'); txt('`', s.x + 3, s.y - 12, ANSI.grn, 16, 'center'); } });
  // you: a small ASCII director with a beret and a jetpack
  if (F.state !== 'lost' && !(p.hurt > 0 && Math.floor(p.hurt * 20) % 2)) {
    const run = p.ground && Math.abs(p.vx) > 30, legs = !p.ground ? '/ \\' : run ? (Math.floor(F.t * 10) % 2 ? '/ |' : '| \\') : '/ \\';
    const col = BONE, x = p.x, y = p.y;
    txt('▄', x, y - 40, ANSI.red, 12, 'center'); txt('o', x, y - 31, col, 14, 'center'); txt('/█\\', x, y - 19, col, 13, 'center'); txt(legs, x, y - 6, col, 13, 'center');
    txt('▐', x - p.face * 11, y - 19, '#888', 13, 'center');
    if (p.shield > 0) { g.strokeStyle = ANSI.bcyn; g.globalAlpha = 0.5 + 0.3 * Math.sin(F.t * 12); g.beginPath(); g.arc(x, y - 20, 28, 0, 7); g.stroke(); g.globalAlpha = 1; }
    const a = Math.atan2(mouse.y - (y - 22), mouse.x - x); txt('+', mouse.x, mouse.y, ANSI.bred, 16, 'center'); txt('-', x + Math.cos(a) * 16, y - 22 + Math.sin(a) * 16, SAND, 14, 'center');
  }
  F.parts.forEach((q) => { g.globalAlpha = Math.max(0, 1 - q.t / q.life); txt(q.ch, q.x, q.y, q.c, 12, 'center'); }); g.globalAlpha = 1;
  g.restore();
  if (F.flash > 0) { g.fillStyle = `rgba(255,255,255,${F.flash * 3})`; g.fillRect(0, 0, W, H); }
  // letterbox HUD
  g.fillStyle = '#000'; g.fillRect(0, 0, W, BAR); g.fillRect(0, H - BAR, W, BAR); g.textBaseline = 'middle';
  txt('THE FALLEN GOD', 20, BAR / 2, BLOOD, 13); bar(150, BAR / 2, 40, e.hp / 1000, ANSI.red); txt(e.hp > 660 ? 'PHASE I: THE GAZE' : 'PHASE II: TEARS', 510, BAR / 2, SAND, 11);
  if (e.wide > 0 && F.state === 'fight') txt('◉ PUPIL OPEN, HIT IT', W - 20, BAR / 2, ANSI.byel, 12, 'right');
  const y = H - BAR / 2;
  WEAPONS.forEach((wp, i) => { const sel = i === F.weapon, am = F.ammo[i] === Infinity ? (i === 2 ? '' : '∞') : F.ammo[i];
    txt(`${i + 1} ${wp.name}${am === '' ? '' : ' ' + am}`, 20 + i * 92, y, sel ? ANSI.byel : '#888', 12); });
  if (F.weapon === 2) bar(20 + 2 * 92, y + 14, 8, F.heat, ANSI.red);
  txt('♥', 500, y, ANSI.bred, 13); bar(514, y, 10, p.hp / 100, ANSI.bred);
  txt('JET', 610, y, '#888', 11); bar(640, y, 8, p.fuel, ANSI.yel);
  txt('INK', 720, y, '#888', 11); bar(750, y, 8, p.ink, ANSI.cyn);
  txt(`TAKE ${F.take} · ${F.t.toFixed(1)}s${best() ? ' · BEST ' + best() + 's' : ''}`, W - 20, y, SAND, 11, 'right');
  if (F.state === 'fight' && F.stateT < 6) txt('A/D run · W hold = jetpack · click shoot · right-click reel bomb · 1-5 weapons · hold SHIFT + drag to draw: line = platform, circle = shield · ESC leave', W / 2, BAR + 14, SAND, 11, 'center');
  if (sayT > 0) txt(sayText, p.x, p.y - 58, ANSI.byel, 12, 'center');
  if (F.state === 'intro') { txt(`SCENE 13 · TAKE ${F.take}`, W / 2, H * 0.72, SAND, 14, 'center'); txt('THE EYE OF THE FALLEN GOD', W / 2, H * 0.72 + 26, BLOOD, 22, 'center'); }
  if (F.panel && F.panel.t < 1.4) mangaPanel(F.panel.text, F.panel.t);
  if (F.state === 'won' && F.stateT > 1.5) endCard(`CUT. THAT'S A WRAP.`, `${F.t.toFixed(1)}s · best take ${best()}s`, ANSI.byel);
  if (F.state === 'lost') endCard(`TAKE ${F.take + 1}`, 'the god kept watching', BLOOD);
}
function mangaPanel(text, t) {   // a freeze-frame impact panel, like the imagination panel
  const k = Math.min(1, t * 6), w = 360 * k, h = 120 * k, x = W / 2 - w / 2, y = H * 0.62 - h / 2;
  g.save(); g.translate(W / 2, H * 0.62); g.rotate(-0.04); g.translate(-W / 2, -H * 0.62);
  g.fillStyle = '#f3efe6'; g.fillRect(x, y, w, h); g.strokeStyle = '#111';
  for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; g.lineWidth = 1 + (i % 3); g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * w * 0.25, H * 0.62 + Math.sin(a) * h * 0.25); g.lineTo(W / 2 + Math.cos(a) * w, H * 0.62 + Math.sin(a) * h); g.stroke(); }
  g.lineWidth = 4; g.strokeRect(x, y, w, h); g.restore();
  if (k >= 1) { g.textBaseline = 'middle'; g.font = '900 34px "Arial Black",Impact,sans-serif'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = '#fff'; g.strokeText(text, W / 2, H * 0.62); g.fillStyle = '#111'; g.fillText(text, W / 2, H * 0.62); }
}
function endCard(title, sub, col) {
  g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(0, H * 0.4, W, H * 0.22);
  txt(title, W / 2, H * 0.47, col, 30, 'center'); txt(sub, W / 2, H * 0.53, SAND, 13, 'center'); txt('[R] another take   [ESC] back to the portfolio', W / 2, H * 0.58, '#aaa', 12, 'center');
}
})();
