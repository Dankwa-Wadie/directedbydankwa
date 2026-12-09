// FINAL CUT: an opt-in boss fight against the eye of a fallen god, played on the portfolio itself.
// The whole page is the level (the camera follows you down to the footer): text, buttons and cards are platforms and cover.
// Portals link places on the page and also carry lasers, so the god's own gaze can be turned back on it. Esc leaves.
(() => {
const btn = document.getElementById('fight-btn');
const coarse = matchMedia('(pointer: coarse)').matches;
const ANSI = { red: '#cd3131', bred: '#f14c4c', grn: '#0dbc79', yel: '#e5e510', byel: '#f5f543', blu: '#2472c8', mag: '#bc3fbc', cyn: '#11a8cd', bcyn: '#29b8db', wht: '#e5e5e5' };
const BONE = '#ece6dc', BLOOD = '#b3262d', SAND = '#d8c9b0', BAR = 46, PR = 24;
const best = () => +localStorage.getItem('finalcut-best') || 0;

// sound, after Curse of Stillness's procedural Web Audio (heartbeat thump, noise crack, creak)
let AC, noise;
function sfx(k) {
  try { if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); noise = AC.createBuffer(1, AC.sampleRate * 0.4, AC.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } } catch (e) { return; }
  const now = AC.currentTime, gn = AC.createGain(); gn.connect(AC.destination);
  if (k === 'boom' || k === 'crack' || k === 'ink') { const n = AC.createBufferSource(), f = AC.createBiquadFilter(); n.buffer = noise;
    f.type = k === 'boom' ? 'lowpass' : 'highpass'; f.frequency.value = k === 'boom' ? 400 : k === 'ink' ? 2500 : 900;
    const v = k === 'boom' ? 0.7 : k === 'ink' ? 0.06 : 0.3, d = k === 'boom' ? 0.6 : k === 'ink' ? 0.05 : 0.25;
    gn.gain.setValueAtTime(v, now); gn.gain.exponentialRampToValueAtTime(0.001, now + d); n.connect(f).connect(gn); n.start(now); n.stop(now + d); return; }
  const o = AC.createOscillator(), [type, f0, f1, v, d] = { thump: ['sine', 60, 38, 0.5, 0.35], hurt: ['sawtooth', 220, 70, 0.15, 0.3], creak: ['sawtooth', 90, 140, 0.08, 0.55], flash: ['square', 1400, 300, 0.08, 0.2], warp: ['sine', 300, 1200, 0.12, 0.3] }[k];
  o.type = type; o.frequency.setValueAtTime(f0, now); o.frequency.exponentialRampToValueAtTime(f1, now + d * 0.8);
  gn.gain.setValueAtTime(0.0001, now); gn.gain.linearRampToValueAtTime(v, now + 0.02); gn.gain.exponentialRampToValueAtTime(0.001, now + d); o.connect(gn); o.start(now); o.stop(now + d + 0.05);
}

let cv, g, W, H, F = null, keys = {}, mouse = { x: 0, y: 0, down: false }, raf = 0, last = 0;
const FIGHT = (window.FIGHT = { active: false, kill: () => F && F.state === 'fight' && (F.eye.hp = 0, true), peek: () => F && { state: F.state, x: F.p.x, dash: F.p.dash } });   // kill: test hook for the ending
const mx = () => mouse.x, my = () => mouse.y + (F ? F.cam : 0);   // the mouse in page (world) coordinates

// ---------- entering and leaving ----------
function start() {
  if (coarse) { btn.textContent = '⚔ Fight on a computer: it needs a keyboard and mouse'; return; }
  if (F) return;
  scrollTo({ top: 0, behavior: 'instant' });   // not smooth: everything below is measured from the top of the page
  setTimeout(() => {
    cv = document.createElement('canvas'); cv.id = 'game'; document.body.appendChild(cv);
    W = innerWidth; H = innerHeight; const r = devicePixelRatio || 1; cv.width = W * r; cv.height = H * r; g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0);
    document.documentElement.classList.add('fighting');
    const take = (+localStorage.getItem('finalcut-takes') || 12) + 1; localStorage.setItem('finalcut-takes', take);
    document.querySelectorAll('.reveal').forEach((el) => { el.style.transition = 'none'; el.classList.add('in'); });   // show every card now, so the platforms match where they'll be
    const h1 = document.querySelector('h1').getBoundingClientRect(), sx = h1.left + h1.width / 2, sy = h1.top;
    const docH = document.documentElement.scrollHeight, eot = document.getElementById('eot').getBoundingClientRect(), pill = document.querySelector('.dot').parentElement.getBoundingClientRect();
    F = {
      t: 0, take, state: 'intro', stateT: 0, cam: 0, docH,
      spawn: { x: sx, y: sy - 24 },
      p: { x: sx, y: sy, vx: 0, vy: 0, h: 42, ground: false, hp: 100, fuel: 1, ink: 1, face: 1, hurt: 0, shield: 0, warp: 0, scarf: Array.from({ length: 7 }, () => [sx, sy - 25]) },
      weapon: 0, cool: 0, heat: 0, ammo: [Infinity, 6, Infinity, 3, 1, Infinity, Infinity], rubble: [], load: 0,
      // a fixed pair joins the top of the page to its end; slots 2 and 3 are the pair you place with the portal gun
      portals: [{ x: pill.right + 60, y: pill.top + pill.height / 2, col: ANSI.bcyn, link: 1, label: '▼ TO THE END' }, { x: eot.left + 70, y: eot.top - 30, col: ANSI.bcyn, link: 0, label: '▲ BACK TO THE TOP' }],
      mine: 0,
      plats: collectPlatforms(), drawn: [], stroke: null, shots: [], parts: [], beam: null, tears: [], spot: null,
      eye: { x: W / 2, y: H * 0.36, R: Math.min(W * 0.28, H * 0.42), hp: 1000, open: 0, gx: 0, gy: 0, rage: 0, stun: 0, wide: 0, nextBlink: 3, blinkT: -1, nextBeam: 5, nextTear: 2 },
      tips: {}, guide: false, flash: 0, shake: 0, panel: null, blink: 0, slow: 1, stats: { shots: 0, warps: 0, burned: 0 },
    };
    FIGHT.active = true;
    addEventListener('keydown', onKey, true); addEventListener('keyup', onKeyUp, true);
    cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerdown', onDown); addEventListener('pointerup', onUp);
    cv.addEventListener('contextmenu', (e) => e.preventDefault()); cv.addEventListener('wheel', (e) => { F.weapon = (F.weapon + (e.deltaY > 0 ? 1 : 6)) % 7; }, { passive: true });
    mouse.x = W / 2; mouse.y = H / 2; cv.requestPointerLock?.()?.catch?.(() => {});   // lock the mouse: the red + is the only cursor
    last = performance.now(); raf = requestAnimationFrame(loop);
  }, 120);
}
function stop() {
  if (!F) return;
  if (document.pointerLockElement) document.exitPointerLock(); cancelAnimationFrame(raf); F.plats.forEach((p) => p.el && (p.el.style.visibility = '')); unburn(); shakeEl(null); cv.remove();
  document.documentElement.classList.remove('fighting'); F = null; FIGHT.active = false; keys = {};
  removeEventListener('keydown', onKey, true); removeEventListener('keyup', onKeyUp, true); removeEventListener('pointerup', onUp);
}
btn && btn.addEventListener('click', start);
let typed = '';
addEventListener('keydown', (e) => { if (F || e.key.length !== 1) return; typed = (typed + e.key.toLowerCase()).slice(-5); if (typed === 'fight') { window.goatcounter?.count?.({ path: 'fight-start-typed', event: true }); start(); } });

// ---------- the whole page as a level (page coordinates) ----------
// only what a visitor can actually see is solid: not text folded away inside a closed brief, clipped off, or faded out
function seen(r, el) {
  for (let a = el; a && a !== document.body; a = a.parentElement) { const s = getComputedStyle(a);
    if (+s.opacity < 0.15 || s.visibility === 'hidden') return false;
    if (a !== el && s.overflow !== 'visible') { const c = a.getBoundingClientRect(); if (r.bottom <= c.top + 1 || r.top >= c.bottom - 1 || r.right <= c.left + 1 || r.left >= c.right - 1) return false; } }
  return true;
}
function hideLine(q) {   // a destroyed line of text: hide just those characters on the real page (the space stays, so nothing reflows)
  const y = q.y - scrollY + q.h / 2, rg = document.createRange(), cuts = [], w = document.createTreeWalker(q.el, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) { let a = -1, b = -1;
    for (let i = 0; i < n.length; i++) { rg.setStart(n, i); rg.setEnd(n, i + 1); const r = rg.getBoundingClientRect();
      if (r.height && r.top < y && r.bottom > y && r.right > q.x && r.left < q.x + q.w) { if (a < 0) a = i; b = i + 1; } }
    if (a >= 0) cuts.push([n, a, b]); }
  for (const [n, a, b] of cuts.reverse()) { rg.setStart(n, a); rg.setEnd(n, b); const s = document.createElement('span'); s.className = 'burnt'; s.style.visibility = 'hidden'; rg.surroundContents(s); }
}
const unburn = () => document.querySelectorAll('span.burnt').forEach((s) => { const p = s.parentNode; s.replaceWith(...s.childNodes); p.normalize(); });
function collectPlatforms() {   // like the original: every line of text is ground, plus buttons, badges and media
  const out = [], add = (r, el, hp, line) => { if (r.width >= 8 && r.height >= 6 && seen(r, el)) out.push({ x: r.left, y: r.top + scrollY, w: r.width, h: r.height, el, hp, line }); };
  document.querySelectorAll('.cta .btn, .proof li, main article video, main article .shots img, #fight-btn').forEach((el) => add(el.getBoundingClientRect(), el, 3, false));
  // ASCII art (the footer camera, the block-letter titles): only the drawn characters are solid, so you fall through the gaps
  const meter = document.createElement('canvas').getContext('2d');
  document.querySelectorAll('#camera, .ansi-title').forEach((el) => {
    const r = el.getBoundingClientRect(), rows = el.textContent.split('\n'); if (!r.width || !rows.length) return;
    meter.font = getComputedStyle(el).font; const cw = meter.measureText('M').width, lh = r.height / rows.length;
    rows.forEach((row, i) => { for (const m of row.matchAll(/\S+/g)) add({ left: r.left + m.index * cw, top: r.top + i * lh, width: m[0].length * cw, height: lh }, el, 2, true); });
  });
  const skip = 'script, style, canvas, #imagine, .ansi-title, #camera, .btn, .proof, [aria-hidden="true"]';
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.textContent.trim() && n.parentElement && n.parentElement.offsetParent !== null && !n.parentElement.closest(skip) ? 1 : 2) });
  const range = document.createRange();
  for (let n; (n = walk.nextNode());) { range.selectNodeContents(n); for (const r of range.getClientRects()) add(r, n.parentElement, 1, true); }
  return out;
}
const solids = () => F.plats.filter((p) => p.hp > 0).concat(F.drawn.filter((d) => !d.net));

// ---------- input ----------
function onKey(e) {
  if (!F) return;
  if (e.key === 'Escape') { e.preventDefault(); stop(); return; }
  if (F.guide) { F.guide = false; last = performance.now(); e.preventDefault(); return; }   // any key closes the guide
  if (e.key.toLowerCase() === 'h' && F.state === 'fight') { F.guide = true; return; }
  if ((F.state === 'won' || F.state === 'lost') && e.key.toLowerCase() === 'r') { stop(); start(); return; }
  if (/^[1-7]$/.test(e.key)) F.weapon = +e.key - 1;
  if ([' ', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault();
  if (!e.repeat) FC.tapDash(F.p, e.key.toLowerCase(), F.state === 'fight');   // double-tap A/D: dash, as in the reels
  keys[e.key.toLowerCase()] = true; e.stopPropagation();
}
function onKeyUp(e) { if (!F) return; keys[e.key.toLowerCase()] = false; if (e.key === 'Shift') finishStroke(); }
function onMove(e) { if (document.pointerLockElement === cv) { mouse.x = Math.max(0, Math.min(W, mouse.x + e.movementX)); mouse.y = Math.max(0, Math.min(H, mouse.y + e.movementY)); } else { mouse.x = e.clientX; mouse.y = e.clientY; } if (F && F.stroke) F.stroke.push([mx(), my()]); }
function onDown(e) {
  if (F && F.guide) { F.guide = false; last = performance.now(); return; }
  mouse.down = true; if (F && F.state !== 'lost' && document.pointerLockElement !== cv) cv.requestPointerLock?.()?.catch?.(() => {});   // Esc releases the lock; a click takes it back
  if (!F || F.state !== 'fight') return;
  if (e.button === 2 && F.weapon === 6) rebuild();   // right click with the collector: build with rubble
  else if (e.button === 2) fire(1, true);   // right click: quick reel bomb
  else if (keys.shift) F.stroke = [[mx(), my()]];
  else if (F.weapon === 5) fire(5);    // portals are placed one per click
}
function onUp() { mouse.down = false; if (F && F.stroke) finishStroke(); }

// ---------- drawing creates objects: a line is a platform or wall, a circle is a shield ----------
function finishStroke() {
  const s = F && F.stroke; if (!s) return; F.stroke = null;
  const r = FC.shape(s); if (!r) return; if (F.p.ink < r.cost) return say('OUT OF INK');
  F.p.ink -= r.cost; const rect = FC.applyShape(r, F.p, F.parts); if (rect) F.drawn.push(rect);
}

// ---------- weapons ----------
const WEAPONS = [{ name: 'INK', cool: 0.09 }, { name: 'REEL', cool: 0.6 }, { name: 'SPOT', cool: 0 }, { name: 'FLASH', cool: 0.8 }, { name: 'APPLE', cool: 1 }, { name: 'PORTAL', cool: 0.2 }, { name: 'COLLECT', cool: 0 }];
const GUNCOL = [BONE, SAND, ANSI.byel, ANSI.wht, ANSI.bred, ANSI.mag];
function fire(w = F.weapon, quick = false) {
  const p = F.p, ox = p.x, oy = p.y - 25, a = Math.atan2(my() - oy, mx() - ox);
  if (F.cool > 0 && !quick) return; if (F.ammo[w] <= 0) return say(WEAPONS[w].name + ' EMPTY');
  if (w === 2) return;   // the spotlight is a held beam, handled every frame
  F.ammo[w]--; F.cool = WEAPONS[w].cool; F.stats.shots++; p.face = Math.cos(a) >= 0 ? 1 : -1;
  if (w === 5) { const i = 2 + F.mine; F.portals[i] = { x: mx(), y: my(), col: i === 2 ? ANSI.mag : ANSI.grn, link: i === 2 ? 3 : 2 }; F.mine ^= 1; sfx('warp'); return; }
  sfx(w === 3 ? 'flash' : w === 0 ? 'ink' : 'creak');
  if (w === 0) F.shots.push({ k: 'ink', x: ox, y: oy, vx: Math.cos(a) * 950, vy: Math.sin(a) * 950, g: 0, life: 1.2 });
  if (w === 1) F.shots.push({ k: 'reel', x: ox, y: oy, vx: Math.cos(a) * 620, vy: Math.sin(a) * 620, g: 1100, life: 1.4 });
  if (w === 4) F.shots.push({ k: 'apple', x: ox, y: oy, vx: Math.cos(a) * 760, vy: Math.sin(a) * 760, g: 500, life: 2 });
  if (w === 3) {   // flash bulb: if the eye can see you, it's blinded
    F.flash = 0.25; const e = F.eye;
    if (e.open > 0.4 && !blocked(e.x, e.y, ox, oy)) { e.stun = 2; e.wide = 0; say('BLINDED'); } else say('IT LOOKED AWAY');
  }
}
// where the pupil is (matches the eye shader's gaze offset)
const iris = () => { const e = F.eye; return [e.x + e.gx * 0.3 * e.R, e.y + e.gy * 0.16 * e.R]; };
function hitEye(x, y, dmg, label) {
  const e = F.eye, [ix, iy] = iris();
  if (Math.abs(x - e.x) > e.R * 0.95 || Math.abs(y - e.y) > e.R * 0.45 * Math.max(0.15, e.open)) return false;
  const onIris = Math.hypot(x - ix, y - iy) < e.R * 0.29 && e.open > 0.5;
  e.hp = Math.max(0, e.hp - dmg * (!onIris ? 0.6 : e.wide > 0 ? 3 : 1));
  if (onIris && e.wide > 0 && dmg) burst(x, y, 10, [ANSI.bred, ANSI.red, BLOOD], '*+x#');
  if (label && onIris) panel(label);
  return true;
}
function explode(x, y, r, dmg) {
  sfx('boom'); burst(x, y, 70, [ANSI.yel, ANSI.byel, ANSI.red, ANSI.bred, ANSI.wht], '*+x#@%░▒▓'); F.shake = 0.3;
  hitEye(x, y, dmg);
  F.plats.forEach((p) => { if (p.hp > 0 && x > p.x - r && x < p.x + p.w + r && y > p.y - r && y < p.y + p.h + r) damagePlat(p, 3); });
  const p = F.p; if (Math.hypot(p.x - x, p.y - 21 - y) < r) hurt(8);
}
function damagePlat(p, d) {
  if (p.drawn || p.hp <= 0) return; p.hp -= d;
  if (p.hp <= 0) { p.dead = F.t; if (p.line && p.el) hideLine(p); if (!p.line && p.el) p.el.style.visibility = 'hidden'; crumble(p); sfx('crack'); }   // a destroyed text line is blacked out in render()
}
function rebuild() {   // spend 25 rubble: a ledge of packed ASCII where you point
  if (F.load < 25) return say('NEED 25 RUBBLE');
  F.load -= 25; const x = mx(), y = my(); F.plats.push({ x: x - 55, y, w: 110, h: 12, hp: 4, rub: true }); sfx('thump'); burst(x, y + 6, 25, [BONE, SAND], '#%@&');
}
function crumble(p) {   // the element turns to ANSI dust
  const n = Math.min(160, (p.w * p.h) / 180);
  for (let i = 0; i < n; i++) F.parts.push({ x: p.x + Math.random() * p.w, y: p.y + Math.random() * p.h, vx: 40 + Math.random() * 120, vy: -30 - Math.random() * 90, g: 120, life: 0.8 + Math.random() * 0.8, t: 0,
    ch: '░▒▓.:*'[Math.floor(Math.random() * 6)], c: [BONE, SAND, ANSI.wht, ANSI.cyn][Math.floor(Math.random() * 4)] });
  // what's left floats around as rubble you can push through and collect
  for (let i = 0; i < Math.min(40, n / 3) && F.rubble.length < 700; i++) F.rubble.push({ x: p.x + Math.random() * p.w, y: p.y + Math.random() * p.h, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, ph: Math.random() * 6.3,
    ch: (() => { const s = '#%@&$*+=~?<>{}[]/|░▒'; return s[Math.floor(Math.random() * s.length)]; })(), c: [BONE, SAND, '#8a8378', ANSI.cyn, ANSI.bred][Math.floor(Math.random() * 5)] });
}
function burst(x, y, n, cols, chars) {
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = 80 + Math.random() * 380;
    F.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 300, life: 0.3 + Math.random() * 0.6, t: 0, ch: chars[Math.floor(Math.random() * chars.length)], c: cols[Math.floor(Math.random() * cols.length)] }); }
}
function hurt(d) { const p = F.p; if (p.hurt > 0 || p.dash > 0) return; if (p.shield > 0) { p.shield = 0; burst(p.x, p.y - 21, 30, [ANSI.cyn, BONE], 'o○'); say('SHIELD BROKE'); return; }
  sfx('hurt'); p.hp -= d; p.hurt = 1; F.shake = 0.2; if (p.hp <= 0) { F.state = 'lost'; F.stateT = 0; if (document.pointerLockElement) document.exitPointerLock(); } }   // defeated: give the mouse back
let sayT = 0, sayText = ''; function say(t, d = 1.2) { sayText = t; sayT = d; }
function tip(k, t) { if (F.tips[k]) return; F.tips[k] = 1; say(t, 2.6); }   // a one-time hint, the first time something happens
function panel(text) { F.panel = { text, t: 0 }; }

// ---------- the eye and the page ----------
function stare() {   // its pupil opens and the two lines of text nearest it are torn off the page
  if (F.eye.hp > 660) return;   // phase II only
  const [ix, iy] = iris(), R = F.eye.R;
  const near = F.plats.filter((q) => q.hp > 0 && q.line && Math.hypot(q.x + q.w / 2 - ix, q.y + q.h / 2 - iy) < R * 0.8).sort((a, b) => Math.hypot(a.x + a.w / 2 - ix, a.y - iy) - Math.hypot(b.x + b.w / 2 - ix, b.y - iy)).slice(0, 2);
  near.forEach((q) => { damagePlat(q, 9); for (let i = 0; i < 14; i++) F.parts.push({ x: q.x + Math.random() * q.w, y: q.y, vx: (ix - q.x - q.w / 2) * 0.6 + (Math.random() - 0.5) * 80, vy: -120 - Math.random() * 160, g: 60, life: 1.2, t: 0, ch: 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)], c: BONE }); });
  if (near.length) tip('stare', 'ITS STARE TEARS THE PAGE APART');
}
function behind(s, p) {   // is the player just past the thing the beam hit, on the same line? (hiding behind it)
  const dx = s.x1 - s.x0, dy = s.y1 - s.y0, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, px = p.x - s.x0, py = p.y - 21 - s.y0, along = px * ux + py * uy;
  return along > L && along < L + 160 && Math.abs(px * uy - py * ux) < 40;
}
let shaken = null;
function shakeEl(q) {   // the target trembles: real elements jitter on the page, lines of text get a trembling red bracket in render()
  if (shaken && shaken !== q && shaken.el && !shaken.line) shaken.el.style.translate = '';
  shaken = q; if (q && q.el && !q.line) q.el.style.translate = `${(Math.random() - 0.5) * 4}px ${(Math.random() - 0.5) * 3}px`;
}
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
// a beam that goes through portals: in one, out of its twin, same direction. Returns its segments.
function trace(x, y, a, depth = 0, out = []) {
  const c = Math.cos(a), s = Math.sin(a), [hit, t] = firstHit(x, y, x + c * 4000, y + s * 4000);
  let L = 4000 * t, via = null;
  for (const po of F.portals) { const q = po && F.portals[po.link]; if (!q) continue;
    const dx = po.x - x, dy = po.y - y, proj = dx * c + dy * s;
    if (proj > 10 && proj < L && Math.abs(dx * s - dy * c) < PR) { L = proj; via = q; } }
  out.push({ x0: x, y0: y, x1: x + c * L, y1: y + s * L, hit: via ? null : hit, depth });
  if (via && depth < 3) trace(via.x + c * (PR + 4), via.y + s * (PR + 4), a, depth + 1, out);
  return out;
}
function segDist(px, py, s) { const dx = s.x1 - s.x0, dy = s.y1 - s.y0, L2 = dx * dx + dy * dy || 1, k = Math.max(0, Math.min(1, ((px - s.x0) * dx + (py - s.y0) * dy) / L2));
  return Math.hypot(px - s.x0 - dx * k, py - s.y0 - dy * k); }

// ---------- the loop ----------
function loop(now) {
  const dt = Math.min(0.033, (now - last) / 1000) * (F.slow || 1); last = now;
  if (!F.guide) update(dt); render(); raf = requestAnimationFrame(loop);
}
function update(dt) {
  F.t += dt; F.stateT += dt; sayT -= dt; F.flash -= dt; F.shake -= dt; F.cool -= dt; F.blink -= dt;
  const e = F.eye, p = F.p;
  e.y = F.cam + H * 0.36;   // the god hangs over wherever you are on the page
  if (F.state === 'intro') { e.open = Math.min(1, F.stateT / 1.6); if (F.stateT > 2.2) { F.guide = true; F.state = 'fight'; F.stateT = 0; F.p.vx = 120; sfx('warp'); burst(F.spawn.x, F.spawn.y, 30, [ANSI.bcyn, BONE], '@%*.'); } }
  // eye behaviour: tracks you, blinks, then its pupil is wide for a moment (that's when it's vulnerable)
  if (F.state === 'fight') {
    const tx = Math.max(-1, Math.min(1, (p.x - e.x) / (W * 0.4))), ty = Math.max(-1, Math.min(1, (p.y - e.y) / (H * 0.4)));
    e.gx += (tx - e.gx) * dt * 3; e.gy += (ty - e.gy) * dt * 3;
    e.wide -= dt; e.stun -= dt; e.nextBlink -= dt; e.nextBeam -= dt; e.nextTear -= dt;
    if (e.stun > 0) e.open = Math.max(0, e.open - dt * 6);
    else if (e.blinkT >= 0) { e.blinkT += dt; e.open = e.blinkT < 0.15 ? 1 - e.blinkT / 0.15 : Math.min(1, (e.blinkT - 0.15) / 0.15); if (e.blinkT > 0.3) { e.blinkT = -1; e.wide = 1.6; stare(); sfx('thump'); } }
    else { const wasClosed = e.open < 0.9; e.open = Math.min(1, e.open + dt * 3); if (wasClosed && e.open >= 1 && e.wide <= 0) { e.wide = 2.5; stare(); } }
    if (e.nextBlink <= 0 && e.stun <= 0) { e.blinkT = 0; e.nextBlink = 4 + Math.random() * 2.5; }
    e.rage += ((e.wide > 0 ? 1 : 0) - e.rage) * dt * 6;
    const phase = e.hp > 660 ? 1 : 2; if (phase === 2) tip('tears', 'PHASE II: TEARS. GET UNDER COVER'); if (e.wide > 0) tip('wide', 'PUPIL OPEN: HIT IT NOW');
    // gaze beam: a warning flicker, then it sweeps across you. Portals carry it, so it can be sent back into the eye.
    if (!F.beam && e.nextBeam <= 0 && e.open > 0.8) { const [ix, iy] = iris(), a = Math.atan2(p.y - 21 - iy, p.x - ix), dir = Math.random() < 0.5 ? -1 : 1;
      tip('beam', 'ITS GAZE IS COMING: MOVE OR HIDE'); F.beam = { t: 0, a0: a - 0.45 * dir, a1: a + 0.45 * dir }; e.nextBeam = phase === 1 ? 7 : 5; }
    if (F.beam) { const b = F.beam; b.t += dt; b.segs = null;
      if (b.t > 0.8 && e.open > 0.5) { const [ix, iy] = iris(), segs = (b.segs = trace(ix, iy, b.a0 + (b.a1 - b.a0) * Math.min(1, (b.t - 0.8) / 1.5)));
        const end = segs[segs.length - 1]; if (end.hit) { const hid = behind(end, p); damagePlat(end.hit, dt * (hid ? 5 : 2.2)); if (hid) tip('cover', 'IT SEES YOU BEHIND THAT. IT WILL BURN THROUGH'); }
        let back = false;
        for (const s of segs) { if (segDist(p.x, p.y - 21, s) < 16) hurt(10); if (s.depth > 0 && segDist(ix, iy, s) < e.R * 0.3) back = true; }
        if (back) { const d = dt * (e.wide > 0 ? 260 : 150); F.stats.burned += d; e.hp = Math.max(0, e.hp - d); e.rage = 1; burst(ix, iy, 3, [ANSI.bred, ANSI.byel], '*#'); if (!b.told) { b.told = true; panel('IT SEES ITSELF'); } } }
      if (b.t <= 0.8) { const [ix, iy] = iris(); b.warn = firstHit(ix, iy, ix + Math.cos(b.a0) * 4000, iy + Math.sin(b.a0) * 4000)[0]; } else b.warn = null;
      shakeEl(b.warn); if (b.t > 2.3 || e.stun > 0) { F.beam = null; shakeEl(null); } }
    // tears: phase two rains red spikes
    if (phase === 2 && e.nextTear <= 0 && e.open > 0.6) { for (let i = 0; i < 5; i++) F.tears.push({ x: e.x + (Math.random() - 0.5) * e.R * 1.6, y: e.y + e.R * 0.3, vy: 120 + Math.random() * 120 }); e.nextTear = 1.6; }
    if (e.hp <= 0) { F.state = 'won'; F.stateT = 0; F.time = F.t; if (!best() || F.time < best()) localStorage.setItem('finalcut-best', F.time.toFixed(1));
      F.beam = null; F.tears.forEach((t) => burst(t.x, t.y, 4, [ANSI.bred], '.*')); F.tears = []; panel('CUT!'); sfx('thump'); }
  } else if (F.state === 'won') death(dt);
  F.tears = F.tears.filter((t) => { t.vy += 600 * dt; t.y += t.vy * dt; if (FC.netHit(F.drawn, t.x, t.y)) { burst(t.x, t.y, 5, [ANSI.mag, ANSI.bred], '*.'); return false; } if (Math.abs(t.x - p.x) < 12 && Math.abs(t.y - (p.y - 21)) < 22) { hurt(6); return false; }
    const [hit] = firstHit(t.x, t.y - 8, t.x, t.y + 8); if (hit) { damagePlat(hit, 0.4); return false; } return t.y < F.cam + H; });
  Object.assign(FIGHT, { x: e.x, y: e.y - F.cam, R: e.R, open: e.open, gx: e.gx, gy: e.gy, rage: Math.min(1, e.rage + (F.state === 'won' ? 1 : 0)) });
  if (F.state === 'intro' || F.state === 'lost') { stepParts(dt); return; }

  // player: run, jump, jetpack (hold jump in the air)
  const left = keys.a || keys.arrowleft, right = keys.d || keys.arrowright, jump = keys.w || keys[' '] || keys.arrowup;
  p.vx += ((right ? 1 : 0) - (left ? 1 : 0)) * 5200 * dt; p.vx *= Math.pow(p.ground ? 0.82 : 0.94, dt * 60); p.vx = Math.max(-380, Math.min(380, p.vx));   // friction per second, not per frame: the same speed on a 120 Hz screen (matches reels 2 and 3)
  const press = jump && !p.held; p.held = jump; if (p.ground) p.flipped = 0;
  if (press) { if (p.ground) { p.vy = -560; p.ground = false; } else if ((p.flipped || 0) < 2) { p.flipped = (p.flipped || 0) + 1; p.vy = p.flipped === 2 ? -640 : -560; p.flip = p.flipped === 2 ? 0.5 : 0.35; } }   // tap: jump, tap again: double jump, a third time: triple jump (higher, bigger flip)
  p.holdT = jump ? (p.holdT || 0) + dt : 0; p.flip = (p.flip || 0) - dt;
  p.jet = jump && !p.ground && p.holdT > 0.18;   // hold: jetpack, unlimited
  if (p.jet) { p.vy -= 2700 * dt; for (let i = 0; i < 3; i++) F.parts.push({ x: p.x - p.face * 13, y: p.y - 12, vx: (Math.random() - 0.5) * 60, vy: 160 + Math.random() * 120, g: 0, life: 0.35, t: 0, ch: '░▒▓*'[Math.floor(Math.random() * 4)], c: [ANSI.yel, ANSI.byel, ANSI.red, '#666'][Math.floor(Math.random() * 4)] }); }
  p.vy += 1700 * dt; p.vy = Math.max(-520, Math.min(900, p.vy));
  FC.dashStep(p, dt, F.parts); const air0 = !p.ground, vy0 = p.vy; const prev = p.y; p.x += p.vx * dt; p.y += p.vy * dt; p.ground = false;
  if (p.vy >= 0 && !keys.s && !keys.arrowdown) for (const s of solids()) if (p.x > s.x - 6 && p.x < s.x + s.w + 6 && prev <= s.y + 1 && p.y >= s.y) { p.y = s.y; p.vy = 0; p.ground = true; }
  const floor = F.docH - BAR - 2; if (p.y >= floor) { p.y = floor; p.vy = 0; p.ground = true; }
  p.land = (p.land || 0) - dt; if (p.ground && air0 && vy0 > 250) { p.land = 0.2; sfx('thump'); for (let i = 0; i < 12; i++) F.parts.push({ x: p.x, y: p.y - 2, vx: (i % 2 ? 1 : -1) * (60 + Math.random() * 120), vy: -Math.random() * 60, g: 200, life: 0.4, t: 0, ch: '░.,'[i % 3], c: '#a89c8c' }); }   // landing: squash, dust, thud
  if (p.y - p.h < BAR) { p.y = BAR + p.h; p.vy = Math.max(0, p.vy); }
  p.x = Math.max(10, Math.min(W - 10, p.x));
  if (p.ground) p.fuel = Math.min(1, p.fuel + dt * 0.8);
  p.ink = Math.min(1, p.ink + dt * 0.1); if (p.hurt < -2) p.hp = Math.min(100, p.hp + dt * 4);   // easy first level: health creeps back after 3 s without a hit p.hurt -= dt; p.shield -= dt; p.warp -= dt; if (Math.abs(p.vx) > 20 && !mouse.down) p.face = Math.sign(p.vx);
  if (mouse.down && !keys.shift) p.face = mx() >= p.x ? 1 : -1;
  // portals: step into one, come out of its twin with your speed kept
  if (p.lastOut && Math.hypot(p.x - p.lastOut.x, p.y - 21 - p.lastOut.y) > PR + 8) p.lastOut = null;
  if (p.warp <= 0) for (const po of F.portals) { const q = po && F.portals[po.link];
    if (q && po !== p.lastOut && Math.hypot(p.x - po.x, p.y - 21 - po.y) < PR) { burst(po.x, po.y, 25, [po.col, BONE], '@%*.'); p.x = q.x; p.y = q.y + 21; p.warp = 0.6; const fl = solids().filter((s) => p.x > s.x - 6 && p.x < s.x + s.w + 6 && s.y >= q.y - 10 && s.y - q.y < 140).sort((a, b) => a.y - b.y)[0]; if (fl) { p.y = fl.y; p.vy = 400; } else p.vy = Math.max(0, p.vy); p.lastOut = q; /* arrive on the nearest surface below the exit */ F.stats.warps++; burst(q.x, q.y, 25, [q.col, BONE], '@%*.'); sfx('warp'); break; } }
  // camera follows you down the page; the real page scrolls under the game
  const target = Math.max(0, Math.min(F.docH - H, p.y - H * 0.55));
  F.cam += (target - F.cam) * Math.min(1, dt * 6); scrollTo(0, Math.round(F.cam));
  // scarf: a little chain that trails behind you
  const sc = p.scarf; sc[0] = [p.x - p.face * 5, p.y - 25];
  for (let i = 1; i < sc.length; i++) { const q = sc[i], pr = sc[i - 1]; q[0] += -p.vx * dt * 0.5 - p.face * 0.5 + Math.sin(F.t * 9 + i) * 0.4; q[1] += 0.6 + (p.jet ? 1.2 : 0);
    const dx = q[0] - pr[0], dy = q[1] - pr[1], d = Math.hypot(dx, dy) || 1; q[0] = pr[0] + dx / d * 5; q[1] = pr[1] + dy / d * 5; }
  if (F.blink <= -3) F.blink = 0.12;
  if (keys.shift && F.stroke === null && mouse.down) F.stroke = [[mx(), my()]];
  // weapons
  if (mouse.down && !keys.shift && !F.stroke && F.weapon !== 2 && F.weapon !== 5 && F.weapon !== 6) fire();
  F.spot = null;
  if (mouse.down && !keys.shift && F.weapon === 2 && F.heat < 1) {   // the spotlight goes through portals too
    const ox = p.x, oy = p.y - 25, segs = trace(ox, oy, Math.atan2(my() - oy, mx() - ox));
    let onEye = false;
    for (let i = 0; i < segs.length && !onEye; i++) { const s = segs[i], L = Math.hypot(s.x1 - s.x0, s.y1 - s.y0);
      for (let k = 0; k < L; k += 8) { const x = s.x0 + (s.x1 - s.x0) * k / L, y = s.y0 + (s.y1 - s.y0) * k / L; if (hitEye(x, y, 70 * dt)) { s.x1 = x; s.y1 = y; segs.length = i + 1; onEye = true; break; } } }
    const end = segs[segs.length - 1]; if (!onEye && end.hit) damagePlat(end.hit, dt * 1.5);
    F.spot = segs; F.heat += dt * 0.45; if (F.heat >= 1) say('OVERHEATED');
  } else F.heat = Math.max(0, F.heat - dt * 0.35);
  // the collector: hold to vacuum up rubble, let go to throw it all back at the cursor
  const suck = mouse.down && !keys.shift && F.weapon === 6, gx = p.x + p.face * 14, gy = p.y - 25;
  F.rubble = F.rubble.filter((r) => {
    const dx = r.x - p.x, dy = r.y - p.y + 20, d = Math.hypot(dx, dy);
    if (d < 30) { r.vx += dx / (d || 1) * 300 * dt * 10 + p.vx * dt * 4; r.vy += dy / (d || 1) * 300 * dt * 10 + p.vy * dt * 4; }   // you wade through it
    if (suck) { const ex = gx - r.x, ey = gy - r.y, e = Math.hypot(ex, ey); if (e < 260) { r.vx += ex / e * 2400 * dt; r.vy += ey / e * 2400 * dt; if (e < 16) { F.load = Math.min(300, F.load + 1); return false; } } }
    r.ph += dt; r.vx *= 1 - 2 * dt; r.vy *= 1 - 2 * dt; r.x += r.vx * dt; r.y += (r.vy + Math.sin(r.ph * 1.7) * 8) * dt; return true; });
  if (suck && F.rubble.length && Math.random() < 0.15) sfx('ink');
  if (F.sucking && !suck && F.load > 0) {   // release: the glyph storm
    const a = Math.atan2(my() - gy, mx() - gx), n = F.load; F.load = 0; sfx('boom'); F.shake = 0.15 + Math.min(0.3, n / 600); F.stats.shots++;
    for (let i = 0; i < n; i++) { const s = a + (Math.random() - 0.5) * 0.35, v = 700 + Math.random() * 500; F.shots.push({ k: 'glyph', x: gx, y: gy, vx: Math.cos(s) * v, vy: Math.sin(s) * v, g: 0, life: 1.4, ch: '#%@&$*+=?/'[i % 10] }); }
    if (n >= 60) panel('GLYPH STORM');
  }
  F.sucking = suck;
  // projectiles
  F.shots = F.shots.filter((s) => {
    s.life -= dt; s.vy += s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    for (const po of F.portals) { const q = po && F.portals[po.link]; if (q && !(s.warp > 0) && Math.hypot(s.x - po.x, s.y - po.y) < PR) { const v = Math.hypot(s.vx, s.vy) || 1; s.x = q.x + s.vx / v * (PR + 6); s.y = q.y + s.vy / v * (PR + 6); s.warp = 0.15; break; } } s.warp = (s.warp || 0) - dt;   // shots go through portals
    if (s.k === 'glyph' && hitEye(s.x, s.y, 2)) { burst(s.x, s.y, 2, [BONE, ANSI.bred], '.*'); return false; }
    if (s.k === 'ink' && hitEye(s.x, s.y, 9)) { burst(s.x, s.y, 4, [BONE, ANSI.wht], '.*'); return false; }
    if (s.k === 'apple' && hitEye(s.x, s.y, 0)) { const [ix, iy] = iris(), onPupil = Math.hypot(s.x - ix, s.y - iy) < F.eye.R * 0.29 && F.eye.open > 0.5;
      F.eye.hp = Math.max(0, F.eye.hp - (onPupil ? (F.eye.wide > 0 ? 520 : 300) : 60)); explode(s.x, s.y, 60, 0); panel(onPupil ? 'CUT!' : 'MISSED THE PUPIL'); return false; }
    const [hit] = firstHit(s.x - s.vx * dt, s.y - s.vy * dt, s.x, s.y);
    if (hit) { if (s.k === 'glyph') { damagePlat(hit, 0.05); return false; } if (s.k === 'ink') { damagePlat(hit, 0.15); burst(s.x, s.y, 3, [SAND], '.'); return false; } if (s.k === 'apple') { explode(s.x, s.y, 60, 40); return false; } s.vy *= -0.4; s.vx *= 0.6; }
    if (s.k === 'reel' && (s.life <= 0 || hitEye(s.x, s.y, 0))) { explode(s.x, s.y, 95, 70); return false; }
    return s.life > 0 && s.x > -50 && s.x < W + 50 && s.y < F.docH + 50 && s.y > F.cam - 400;
  });
  F.drawn = F.drawn.filter((d) => (d.life -= dt) > 0);
  stepParts(dt);
}
function stepParts(dt) {
  F.parts = F.parts.filter((q) => { q.t += dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; return q.t < q.life; });
  if (F.panel) F.panel.t += dt;
}

// ---------- the ending: slow motion, a last spinning beam, the eye bursts, the page rebuilds, credits roll ----------
function death(dt) {
  const e = F.eye, k = F.stateT, [ix, iy] = iris();
  F.slow = k < 2.6 ? 0.35 : 1;
  if (k < 2.6) {   // death throes: it thrashes, cracks and sweeps one last harmless beam round the page
    e.open = 0.6 + Math.random() * 0.4; e.rage = 1; e.gx = Math.sin(k * 23); e.gy = Math.cos(k * 17) * 0.6; F.shake = 0.1;
    F.beam = { t: 9, segs: k > 0.3 ? trace(ix, iy, k * 5) : null };
    if (Math.random() < 0.4) burst(ix + (Math.random() - 0.5) * e.R, iy + (Math.random() - 0.5) * e.R * 0.4, 6, [ANSI.bred, BLOOD, BONE], '╱╲┼*#');
    if (Math.random() < 0.06) sfx('crack');
  } else if (!F.burst) {   // it bursts
    F.burst = true; F.beam = null; e.open = 0; F.flash = 0.5; F.shake = 0.8; sfx('boom'); setTimeout(() => sfx('boom'), 180);
    burst(e.x, e.y, 700, [ANSI.red, ANSI.bred, BONE, ANSI.wht, ANSI.yel, BLOOD], '@#%*+=-:.░▒▓'); panel("THAT'S A WRAP.");
  }
  if (k > 3.4 && !F.rebuilt) {   // the page pulls itself back together out of the dust
    F.rebuilt = true;
    F.plats.forEach((q) => { if (q.hp > 0) return;
      for (let i = 0; i < Math.min(80, q.w * q.h / 300); i++) { const tx = q.x + Math.random() * q.w, ty = q.y + Math.random() * q.h, x = tx + (Math.random() - 0.5) * 500, y = ty + (Math.random() - 0.5) * 500;
        F.parts.push({ x, y, vx: (tx - x) / 0.9, vy: (ty - y) / 0.9, g: 0, life: 0.9, t: 0, ch: '░▒▓.:*'[i % 6], c: [BONE, SAND, ANSI.bcyn][i % 3] }); } });
    setTimeout(() => F && F.plats.forEach((q) => { if (q.hp <= 0 && q.el) { q.hp = 3; q.el.style.visibility = ''; } }) || unburn(), 900);
  }
  if (k > 11 && !F.twist) { F.twist = k; sfx('thump'); }
  if (F.twist) { const z = k - F.twist; e.open = Math.min(1, z / 1.5); e.rage = 1; e.gx = Math.max(-1, Math.min(1, (F.p.x - e.x) / (W * 0.4))); e.gy = 0.9; F.shake = 0.12;
    if (Math.random() < 0.08) sfx('crack');
    if (z > 4.5 && !F.gone) { F.gone = true; localStorage.setItem('finalcut-reel', Math.max(1, +localStorage.getItem('finalcut-reel') || 0)); location.href = new URL('finalcut/?twist=1', location.href).href; } }
}
const glitch = (s) => s.replace(/\S/g, (c) => (Math.random() < 0.18 ? '▓█▒░'[Math.floor(Math.random() * 4)] : c));
const CREDITS = () => ['F I N A L   C U T', '', 'written and directed by', 'NANA DANKWA ODURO-WADIE', '', 'starring', 'YOU', '', 'and', F.twist ? glitch('THE FALLEN GOD  is not finished') : 'THE FALLEN GOD  as itself', '',
  `take ${F.take} · ${F.time.toFixed(1)}s${best() ? ' · best ' + best() + 's' : ''}`, `${F.stats.shots} shots · ${F.stats.warps} portal jumps · ${Math.round(F.stats.burned)} burned by its own gaze`, '',
  'no websites were permanently harmed', '', 'thanks for watching', '', '▓ we never stopped recording ▓'];

// ---------- the director: an ANSI half-block sprite (beret, coat, jetpack, scarf, aiming arm) ----------
const BER = { red: [ANSI.red, BLOOD], cyan: [ANSI.bcyn, ANSI.cyn], gold: [ANSI.byel, '#a89a1a'], bone: [BONE, '#9a9288'] }[localStorage.getItem('finalcut-beret')] || [ANSI.red, BLOOD];
const PAL = { R: BER[0], r: BER[1], K: '#0d0d0d', S: '#8a5a3c', s: '#6e4630', E: '#fff', C: '#2b2d3a', c: '#3d4152', W: BONE, M: '#7a7f8c', Y: ANSI.yel, B: '#151515' };
const HEAD = ['....RRRR....', '..RRRRRRRr..', '..rrSSSSSK..', '...SSSSEKS..', '...SSSSSSS..', '....sSSSs...'];
const TORSO = ['.MMCCWWCC...', '.MYCCWWCcC..', '.MMCCWWCcC..', '.MMCCCCCC...', '...CCCCCC...'];
const LEGS = { stand: ['...cc..cc...', '...cc..cc...', '...BB..BB...'], a: ['..cc....cc..', '.cc......cc.', '.BB......BB.'], b: ['....cccc....', '....cc.cc...', '....BB.BB...'], air: ['...cc..cc...', '..cc....cc..', '..BB....BB..'] };
const PX = 3;
// 8x8 pixel icons for the weapon slots: ink pen, film reel, spotlight, flash bulb, apple, portal gun
const IPAL = { W: BONE, w: '#888', C: ANSI.bcyn, S: SAND, Y: ANSI.byel, R: ANSI.bred, G: ANSI.grn, M: ANSI.mag };
const ICONS = [
  ['......WW', '.....WWW', '....WWW.', '...WWW..', '..WWW...', '.wWW....', '.Cw.....', 'C.......'],
  ['..SSSS..', '.S.SS.S.', 'SSS..SSS', 'S.S..S.S', 'S.S..S.S', 'SSS..SSS', '.S.SS.S.', '..SSSS..'],
  ['ww......', 'wwYY....', 'wwYYYY..', 'wwYYYYYY', 'wwYYYYYY', 'wwYYYY..', 'wwYY....', 'ww......'],
  ['..WWWW..', '.WYYYYW.', '.WYWWYW.', '.WYYYYW.', '..WYYW..', '...ww...', '...ww...', '...ww...'],
  ['....G...', '...wGG..', '.RRwRR..', 'RRRRRRR.', 'RWRRRRR.', 'RRRRRRR.', '.RRRRR..', '..R.R...'],
  ['..MMMM..', '.M....M.', 'M..GG..M', 'M.G..G.M', 'M.G..G.M', 'M..GG..M', '.M....M.', '..MMMM..'],
  ['C.C.....', '.C..wwww', 'C.C.wSSw', '...wwSSw', '..wwwwww', '.ww..ww.', 'ww......', 'w.......']];
function sprite(p) {
  const run = p.ground && Math.abs(p.vx) > 30, legs = !p.ground ? LEGS.air : run ? (Math.floor(F.t * 10) % 2 ? LEGS.a : LEGS.b) : LEGS.stand;
  const rows = HEAD.concat(TORSO, legs), x0 = p.x - 18, y0 = p.y - rows.length * PX, white = p.hurt > 0 && Math.floor(p.hurt * 20) % 2;
  rows.forEach((row, r) => { for (let c = 0; c < 12; c++) { let k = row[p.face > 0 ? c : 11 - c]; if (k === '.') continue;
    if (F.blink > 0 && (k === 'E' || k === 'K') && r === 3) k = 'S';
    g.fillStyle = white ? '#fff' : PAL[k]; g.fillRect(x0 + c * PX, y0 + r * PX, PX, PX - 0.6); } });   // the gap reads as ANSI scanlines
}

// ---------- drawing ----------
function txt(s, x, y, c, size = 12, align = 'left') { g.font = `bold ${size}px Menlo,monospace`; g.textAlign = align; g.fillStyle = c; g.fillText(s, x, y); }
function bar(x, y, n, k, on) { let s = ''; for (let i = 0; i < n; i++) s += i < Math.round(k * n) ? '▓' : '░'; txt(s, x, y, on); }
function beamSegs(segs, cols, ch, step) { for (const s of segs) { const L = Math.hypot(s.x1 - s.x0, s.y1 - s.y0);
  for (let k = 0; k < L; k += step) txt(ch[Math.floor(Math.random() * ch.length)], s.x0 + (s.x1 - s.x0) * k / L, s.y0 + (s.y1 - s.y0) * k / L, cols[Math.floor(Math.random() * cols.length)], 14, 'center'); } }
function render() {
  const e = F.eye, p = F.p;
  g.save(); g.clearRect(0, 0, W, H);
  if (F.shake > 0) g.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
  g.translate(0, -F.cam); g.textBaseline = 'middle';
  // crumbled elements leave scorched outlines
  F.plats.forEach((q) => { if (q.hp > 0 && q.rub) for (let x = q.x; x < q.x + q.w; x += 7) txt('#%@&$▓'[Math.floor(x / 7) % 6], x + 3, q.y + 6, q.hp < 2 ? '#8a8378' : SAND, 12, 'center');
    if (q.hp > 0) return; const k = Math.max(0, 1 - (F.t - (q.dead || 0)) / 0.9);   // burnt away: painted out, edges glow for a moment then it's just gone
    if (k > 0) { g.strokeStyle = `rgba(241,120,60,${k * 0.7})`; g.lineWidth = 2; g.strokeRect(q.x, q.y, q.w, q.h); g.lineWidth = 1; } });
  // portals: rings of ANSI characters turning; a lone portal stays dim until its twin exists
  F.portals.forEach((po) => { if (!po) return; const live = !!F.portals[po.link]; g.globalAlpha = live ? 1 : 0.35;
    for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283 + F.t * 2.5; txt('@%#*+=-:'[(i + Math.floor(F.t * 8)) % 8], po.x + Math.cos(a) * 15, po.y + Math.sin(a) * PR, po.col, 12, 'center'); }
    for (let i = 0; i < 6; i++) { const a = -F.t * 4 + i; txt('·', po.x + Math.cos(a) * 6, po.y + Math.sin(a) * 10, BONE, 12, 'center'); }
    if (po.label) txt(po.label, po.x, po.y - PR - 12, po.col, 10, 'center'); g.globalAlpha = 1; });
  // drawn ink: platforms and walls made of ANSI blocks
  F.drawn.forEach((d) => FC.drawInk(g, d));
  if (F.stroke) F.stroke.forEach(([x, y], i) => i % 2 || txt('▒', x, y, ANSI.cyn, 12, 'center'));
  // the god's gaze
  if (F.beam && F.beam.warn) { const q = F.beam.warn, j = () => (Math.random() - 0.5) * 3; g.strokeStyle = `rgba(241,76,76,${0.5 + Math.random() * 0.4})`; g.lineWidth = 2; g.strokeRect(q.x - 3 + j(), q.y - 2 + j(), q.w + 6, q.h + 4); g.lineWidth = 1; }
  if (F.beam && F.beam.t <= 0.8) { const [ix, iy] = iris(); g.strokeStyle = `rgba(241,76,76,${Math.random() * 0.6})`; g.lineWidth = 1; g.beginPath(); g.moveTo(ix, iy); g.lineTo(ix + Math.cos(F.beam.a0) * 3000, iy + Math.sin(F.beam.a0) * 3000); g.stroke(); }
  if (F.beam && F.beam.segs) beamSegs(F.beam.segs, [ANSI.bred, BLOOD], '█▓▒', 9);
  F.tears.forEach((t) => txt('|', t.x, t.y, ANSI.bred, 16, 'center'));
  if (F.spot) beamSegs(F.spot, [ANSI.byel, ANSI.yel], '=', 8);
  // projectiles
  F.rubble.forEach((r) => txt(r.ch, r.x, r.y, r.c, 12, 'center'));
  if (F.load > 0) txt(`◆ ${F.load}`, F.p.x, F.p.y - 62, ANSI.bcyn, 11, 'center');
  F.shots.forEach((s) => { if (s.k === 'glyph') txt(s.ch, s.x, s.y, BONE, 13, 'center'); if (s.k === 'ink') txt('•', s.x, s.y, BONE, 14, 'center');
    if (s.k === 'reel') txt('◎', s.x, s.y, SAND, 18, 'center');
    if (s.k === 'apple') { txt('@', s.x, s.y, ANSI.bred, 20, 'center'); txt('`', s.x + 3, s.y - 12, ANSI.grn, 16, 'center'); } });
  // the spawn portal: opens during the intro, the director steps out, then it closes
  const sk = F.state === 'intro' ? Math.min(1, F.stateT / 0.8) : F.state === 'fight' ? Math.max(0, 1 - F.stateT / 0.6) : 0;
  if (sk > 0) for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283 + F.t * 3; txt('@%#*+=-:'[(i + Math.floor(F.t * 8)) % 8], F.spawn.x + Math.cos(a) * 15 * sk, F.spawn.y + Math.sin(a) * PR * sk, ANSI.bcyn, 12, 'center'); }
  // you
  if (F.state !== 'lost' && F.state !== 'intro') {
    for (let i = p.scarf.length - 1; i > 0; i--) { g.fillStyle = i % 2 ? ANSI.red : BLOOD; const [x, y] = p.scarf[i], s = 5 - i * 0.4; g.fillRect(x - s / 2, y - s / 2, s, s); }
    { const fk = Math.max(0, p.flip || 0) / 0.35; g.save(); if (p.land > 0) { const lk = p.land / 0.2; g.translate(p.x, p.y); g.scale(1 + 0.22 * lk, 1 - 0.22 * lk); g.translate(-p.x, -p.y); } if (fk > 0) { g.translate(p.x, p.y - 21); g.rotate(p.face * (1 - fk) * 6.283); g.translate(-p.x, -(p.y - 21)); } sprite(p); g.restore(); }
    const a = Math.atan2(my() - (p.y - 25), mx() - p.x);   // arm and the gun in it, pointing at the cursor
    FC.gun(g, p.x + p.face * 2, p.y - 25, a, F.weapon);
    if (p.shield > 0) { g.strokeStyle = ANSI.bcyn; g.globalAlpha = 0.5 + 0.3 * Math.sin(F.t * 12); g.beginPath(); g.arc(p.x, p.y - 21, 30, 0, 7); g.stroke(); g.globalAlpha = 1; }
  }
  F.parts.forEach((q) => { g.globalAlpha = Math.max(0, 1 - q.t / q.life); txt(q.ch, q.x, q.y, q.c, 12, 'center'); }); g.globalAlpha = 1;
  if (sayT > 0) txt(sayText, p.x, p.y - 60, ANSI.byel, 12, 'center');
  g.restore();
  txt('+', mouse.x, mouse.y, ANSI.bred, 16, 'center');
  if (F.flash > 0) { g.fillStyle = `rgba(255,255,255,${F.flash * 3})`; g.fillRect(0, 0, W, H); }
  // letterbox HUD
  g.fillStyle = '#000'; g.fillRect(0, 0, W, BAR); g.fillRect(0, H - BAR, W, BAR); g.textBaseline = 'middle';
  txt('THE FALLEN GOD', 20, BAR / 2, BLOOD, 13); bar(150, BAR / 2, 40, e.hp / 1000, ANSI.red); txt(e.hp > 660 ? 'PHASE I: THE GAZE' : 'PHASE II: TEARS', 510, BAR / 2, SAND, 11);
  if (e.wide > 0 && F.state === 'fight') txt('◉ PUPIL OPEN, HIT IT', W - 20, BAR / 2, ANSI.byel, 12, 'right');
  const y = H - BAR / 2;
  WEAPONS.forEach((wp, i) => { const x = 16 + i * 64, sel = i === F.weapon, am = F.ammo[i] === Infinity ? '' : F.ammo[i];
    g.strokeStyle = sel ? ANSI.byel : '#333'; g.lineWidth = sel ? 2 : 1; g.strokeRect(x, H - BAR + 4, 58, BAR - 8);
    g.globalAlpha = am === 0 ? 0.3 : 1; ICONS[i].forEach((row, r) => { for (let c = 0; c < 8; c++) if (row[c] !== '.') { g.fillStyle = IPAL[row[c]]; g.fillRect(x + 17 + c * 3, H - BAR + 11 + r * 3, 3, 2.6); } }); g.globalAlpha = 1;
    txt(String((i + 1) % 10), x + 4, H - BAR + 12, sel ? ANSI.byel : '#777', 10); if (am !== '') txt(String(am), x + 54, H - 12, BONE, 10, 'right');
    if (i === 2 && F.heat > 0) { g.fillStyle = ANSI.red; g.fillRect(x + 2, H - 7, 54 * Math.min(1, F.heat), 2); } });
  txt('♥', 474, y, ANSI.bred, 13); bar(488, y, 10, p.hp / 100, ANSI.bred);
  txt('INK', 594, y, '#888', 11); bar(624, y, 8, p.ink, ANSI.cyn); txt('H GUIDE', 700, y, '#777', 10);
  txt(`TAKE ${F.take} · ${(F.time || F.t).toFixed(1)}s${best() ? ' · BEST ' + best() + 's' : ''}`, W - 20, y, SAND, 11, 'right');
  if (F.guide) guideCard();
  if (F.state === 'intro') { txt(`SCENE 13 · TAKE ${F.take}`, W / 2, H * 0.72, SAND, 14, 'center'); txt('THE EYE OF THE FALLEN GOD', W / 2, H * 0.72 + 26, BLOOD, 22, 'center'); }
  if (F.panel && F.panel.t < 1.4) mangaPanel(F.panel.text, F.panel.t);
  if (F.state === 'won' && F.stateT > 4) { const L = CREDITS(), y0 = H - BAR - (F.stateT - 4) * 45;
    g.fillStyle = `rgba(0,0,0,${Math.min(0.72, (F.stateT - 4) * 0.5)})`; g.fillRect(W / 2 - 340, BAR, 680, H - 2 * BAR);
    L.forEach((l, i) => { const y = y0 + i * 26; if (y > BAR && y < H - BAR) txt(l, W / 2, y, i === 3 || i === 6 ? ANSI.byel : i === 0 ? BLOOD : SAND, i === 0 ? 22 : i === 3 || i === 6 ? 16 : 12, 'center'); });
    if (F.twist) { const z = F.stateT - F.twist; g.fillStyle = `rgba(0,0,0,${Math.min(1, z / 3.5)})`; g.fillRect(0, 0, W, H);
      if (z > 1.2) txt(glitch('YOU ARE GOING UNDER THE PAGE'), W / 2 + (Math.random() - 0.5) * 6, H * 0.5, BLOOD, 26, 'center'); }
    else if (y0 + L.length * 26 < H * 0.4) endCard(`CUT. THAT'S A WRAP.`, `${F.time.toFixed(1)}s · best take ${best()}s · fly around as long as you like`, ANSI.byel); }
  if (F.state === 'lost') endCard(`TAKE ${F.take + 1}`, 'the god kept watching', BLOOD);
}
function guideCard() {   // how to play, shown as six little looping scenes so nobody has to read much
  const T = performance.now() / 1000, cols = 3, gap = 10, w = Math.min(900, W - 40), tw = (w - 40 - gap * 2) / cols, th = Math.min(150, (H - 2 * BAR - 120) / 2), h = 62 + 2 * th + gap + 34, x = W / 2 - w / 2, y = H / 2 - h / 2;
  g.fillStyle = 'rgba(0,0,0,.96)'; g.fillRect(x, y, w, h); g.strokeStyle = BLOOD; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  txt('HOW TO SHOOT THIS SCENE', W / 2, y + 28, BLOOD, 16, 'center');
  const tiles = [[demoGoal, 'SHOOT THE PUPIL · WIDE OPEN = 3x', ANSI.byel], [demoMove, 'A D RUN · DOUBLE-TAP DASHES · W JUMP/FLY', BONE], [demoAim, 'MOUSE AIMS · CLICK SHOOTS · 1-7 WEAPONS', BONE],
    [demoPortal, 'PORTALS SEND ITS BEAM BACK AT IT', ANSI.mag], [demoPage, 'STAND ON TEXT · BREAK IT · HIDE BEHIND IT', SAND], [demoDraw, 'SHIFT + DRAG DRAWS A LEDGE', ANSI.bcyn]];
  tiles.forEach(([fn, cap, c], i) => { const tx = x + 20 + (i % cols) * (tw + gap), ty = y + 50 + Math.floor(i / cols) * (th + gap);
    g.fillStyle = '#0d0c0b'; g.fillRect(tx, ty, tw, th); g.strokeStyle = '#2a2724'; g.strokeRect(tx + 0.5, ty + 0.5, tw - 1, th - 1);
    g.save(); g.beginPath(); g.rect(tx, ty, tw, th - 22); g.clip(); fn(tx + tw / 2, ty + (th - 22) / 2, tw, th - 22, T); g.restore();
    g.textBaseline = 'middle'; txt(cap, tx + tw / 2, ty + th - 12, c, 10, 'center'); });
  txt('press any key or click to roll · H brings this back · ESC leave', W / 2, y + h - 16, '#888', 11, 'center');
}
// the little scenes: cx, cy = centre of the tile's picture, T = seconds
const miniEye = (cx, cy, R, open, wide, hit) => { g.strokeStyle = hit ? ANSI.bred : BONE; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, cy, R, R * 0.5 * open + 0.5, 0, 0, 7); g.stroke();
  if (open > 0.3) { g.fillStyle = BLOOD; g.beginPath(); g.arc(cx, cy, R * 0.42 * open, 0, 7); g.fill(); g.fillStyle = wide ? ANSI.byel : '#000'; g.beginPath(); g.arc(cx, cy, R * (wide ? 0.26 : 0.12) * open, 0, 7); g.fill(); } g.lineWidth = 1; };
const mini = (x, y, face, run, air) => sprite({ x, y, face, ground: !air, vx: run ? 100 : 0, hurt: 0 });
const key = (x, y, k, on) => { const kw = Math.max(22, k.length * 8 + 8); g.fillStyle = on ? ANSI.byel : '#1c1a18'; g.fillRect(x - kw / 2, y - 11, kw, 22); g.strokeStyle = '#555'; g.strokeRect(x - kw / 2 + 0.5, y - 10.5, kw - 1, 21); txt(k, x, y + 1, on ? '#000' : BONE, 11, 'center'); };
function demoGoal(cx, cy, w, h, T) {
  const k = T % 3, wide = k > 1.6 && k < 2.6, ex = cx + w * 0.18;
  miniEye(ex, cy - 6, 34, 1, wide, wide && (T * 8 % 1) < 0.5);
  for (let i = 0; i < 3; i++) { const q = (T * 1.6 + i / 3) % 1; txt('•', cx - w * 0.38 + q * (ex - cx + w * 0.38), cy - 6, BONE, 14, 'center'); }
  if (wide) txt('3x', ex, cy + 30, ANSI.byel, 12, 'center');
}
function demoMove(cx, cy, w, h, T) {
  const k = T % 4, run = k < 3, dir = Math.floor(T / 2) % 2 ? -1 : 1, px = cx + Math.sin(T * Math.PI / 2) * w * 0.25, jump = Math.max(0, Math.sin((T % 2) * Math.PI)) * (k > 1 && k < 2 ? 28 : 0), ly = cy + 14;
  txt('Off the screen I prototype with', cx, ly + 7, '#6c665e', 10, 'center');
  mini(px, ly - jump, Math.cos(T * Math.PI / 2) >= 0 ? 1 : -1, run, jump > 2);
  key(cx - w * 0.36, cy - h * 0.3, 'A', Math.cos(T * Math.PI / 2) < 0); key(cx - w * 0.36 + 25, cy - h * 0.3, 'D', Math.cos(T * Math.PI / 2) >= 0); key(cx - w * 0.36 + 50, cy - h * 0.3, 'W', jump > 2);
}
function demoAim(cx, cy, w, h, T) {
  const ax = cx + w * 0.22 + Math.cos(T * 1.3) * 22, ay = cy - 10 + Math.sin(T * 1.7) * 16, px = cx - w * 0.3, py = cy + 26;
  const wn = Math.floor(T / 1.5) % 7, t = T % 1.5, ox = px + 2, oy = py - 25, L = (q) => [ox + (ax - ox) * q, oy + (ay - oy) * q];   // each weapon shows its own shot, as in the fight
  mini(px, py, 1, false, false); FC.gun(g, ox, oy, Math.atan2(ay - oy, ax - ox), wn);
  if (wn === 0) for (let i = 0; i < 3; i++) { const [x, y] = L((T * 2 + i / 3) % 1); txt('•', x, y, BONE, 13, 'center'); }   // ink: a fast stream
  if (wn === 1) { const q = (t % 0.75) / 0.75, [x, y] = L(q); if (q < 0.85) txt('◎', x, y - Math.sin(q * Math.PI) * 18, SAND, 16, 'center'); else txt('✶', ax, ay, ANSI.byel, 24, 'center'); }   // reel: lobbed, then it blows
  if (wn === 2) for (let q = 0.08; q < 1; q += 0.07) { const [x, y] = L(q); txt('▒', x, y, ANSI.byel, 11, 'center'); }   // spotlight: a held beam
  if (wn === 3) { const f = t % 0.75; if (f < 0.25) { g.fillStyle = `rgba(255,250,235,${0.5 * (1 - f / 0.25)})`; g.fillRect(cx - w / 2, cy - h / 2, w, h); } txt('*', ox + 14, oy, ANSI.wht, 22 - f * 12, 'center'); }   // flash: a blinding pop
  if (wn === 4) { const q = (t % 1) / 1, [x, y] = L(q); txt('@', x, y - Math.sin(q * Math.PI) * 14, ANSI.bred, 16, 'center'); txt('`', x + 2, y - Math.sin(q * Math.PI) * 14 - 9, ANSI.grn, 12, 'center'); }   // apple: thrown in an arc
  if (wn === 5) { ring(ax, ay, ANSI.mag, T); if (t > 0.75) ring(cx + w * 0.02, cy + h * 0.08, ANSI.grn, T); }   // portal gun: places a pair
  if (wn === 6) for (let i = 0; i < 4; i++) { const q = 1 - ((T * 1.2 + i / 4) % 1), [x, y] = L(q); txt('▓░▒#'[i], x, y, SAND, 11, 'center'); }   // collector: sucks rubble in
  if (wn !== 5) txt('+', ax, ay, ANSI.bred, 22, 'center');
  ICONS.forEach((ic, n) => { const on = n === wn; ic.forEach((row, r) => { for (let c = 0; c < 8; c++) if (row[c] !== '.') { g.fillStyle = IPAL[row[c]]; g.globalAlpha = on ? 1 : 0.35; g.fillRect(cx - w * 0.44 + n * 19 + c * 2, cy - h * 0.42 + r * 2, 2, 2); } }); }); g.globalAlpha = 1;
}
function ring(x, y, col, T) { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + T * 2.5; txt('@%#*'[i % 4], x + Math.cos(a) * 9, y + Math.sin(a) * 15, col, 10, 'center'); } }
function demoPortal(cx, cy, w, h, T) {
  const ex = cx, ey = cy, ax = cx - w * 0.33, bx = cx + w * 0.33, on = T % 3 > 0.6, hit = on && T % 3 > 1.0;
  miniEye(ex, ey, 26, 1, false, hit && (T * 8 % 1) < 0.5); ring(ax, ey, ANSI.mag, T); ring(bx, ey, ANSI.grn, T);
  const beam = (x0, x1) => { for (let x = Math.min(x0, x1); x < Math.max(x0, x1); x += 7) txt('█▓▒'[Math.floor(Math.random() * 3)], x, ey, (Math.random() < 0.5 ? ANSI.bred : BLOOD), 10, 'center'); };
  if (!on) { g.strokeStyle = 'rgba(241,76,76,.5)'; g.beginPath(); g.moveTo(ex - 12, ey); g.lineTo(ax + 10, ey); g.stroke(); }
  else { beam(ex - 12, ax + 10); const k = Math.min(1, (T % 3 - 0.6) / 0.4); beam(bx - 10, bx - 10 - k * (bx - 10 - (ex + 26))); }
  if (hit) txt('IT SEES ITSELF', cx, cy + 34, ANSI.byel, 10, 'center');
}
function demoPage(cx, cy, w, h, T) {
  const k = T % 4, L1 = cy - 2, L2 = cy + 34;   // two lines of the page; he stands on the first, a bomb breaks it, he drops to the second
  if (k < 1.4) txt('I design games and interactive work', cx, L1, '#8a8378', 10, 'center');
  else if (k < 2.2) for (let n = 0; n < 10; n++) txt('░▒▓.:'[n % 5], cx - 90 + ((n * 37 + Math.floor(T * 20)) % 180), L1 + (k - 1.4) * 22 * ((n % 3) + 1), SAND, 10, 'center');
  txt('end to end: the mechanics, the story', cx, L2, '#8a8378', 10, 'center');
  const fy = k < 1.4 ? L1 - 6 : Math.min(L2 - 6, L1 - 6 + (k - 1.4) * (k - 1.4) * 300);
  mini(cx + 40, fy, -1, false, fy < L2 - 6);
  if (k > 0.6 && k < 1.4) { const q = (k - 0.6) / 0.8; txt('◎', cx - w * 0.4 + q * (w * 0.4 - 20), cy - 44 + q * q * 42, SAND, 14, 'center'); }
  if (k > 1.35 && k < 1.6) txt('*', cx - 20, L1, ANSI.byel, 26, 'center');
}
function demoDraw(cx, cy, w, h, T) {
  const k = T % 3.5, L = w * 0.5, x0 = cx - L / 2, drawn = Math.min(1, k / 1.2), ly = cy + 10;
  for (let x = 0; x < L * drawn; x += 8) txt('▒', x0 + x, ly, ANSI.bcyn, 12, 'center');
  if (k < 1.2) txt('+', x0 + L * drawn, ly, ANSI.bred, 20, 'center');
  key(cx - w * 0.3, cy - h * 0.32, 'SHIFT', k < 1.2);
  const fall = k > 1.3 ? Math.min(ly - 6, cy - h * 0.45 + (k - 1.3) * (k - 1.3) * 260) : -999;
  if (fall > -999) mini(cx, fall, 1, false, fall < ly - 6);
}
function mangaPanel(text, t) {   // a freeze-frame impact panel, like the imagination panel
  const k = Math.min(1, t * 6), w = 360 * k, h = 120 * k, cx = W / 2, cy = H * 0.62, x = cx - w / 2, y = cy - h / 2;
  g.save(); g.translate(cx, cy); g.rotate(-0.04); g.translate(-cx, -cy);
  g.fillStyle = '#f3efe6'; g.fillRect(x, y, w, h); g.strokeStyle = '#111';
  for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; g.lineWidth = 1 + (i % 3); g.beginPath(); g.moveTo(cx + Math.cos(a) * w * 0.25, cy + Math.sin(a) * h * 0.25); g.lineTo(cx + Math.cos(a) * w, cy + Math.sin(a) * h); g.stroke(); }
  g.lineWidth = 4; g.strokeRect(x, y, w, h); g.restore();
  if (k >= 1) { g.textBaseline = 'middle'; g.font = '900 34px "Arial Black",Impact,sans-serif'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = '#fff'; g.strokeText(text, cx, cy); g.fillStyle = '#111'; g.fillText(text, cx, cy); }
}
function endCard(title, sub, col) {
  g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(0, H * 0.4, W, H * 0.22);
  txt(title, W / 2, H * 0.47, col, 30, 'center'); txt(sub, W / 2, H * 0.53, SAND, 13, 'center'); txt('[R] another take   [ESC] back to the portfolio', W / 2, H * 0.58, '#aaa', 12, 'center');
}
})();
