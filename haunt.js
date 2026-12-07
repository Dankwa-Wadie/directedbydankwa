// "Something on the set": a title card, then a watcher that only shows itself to visitors who linger.
(() => {
const RAMP = ' .`:-=+*#%@';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };
const cl = (x) => Math.max(0, Math.min(1, x));
const fit = (cv) => { const r = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
  cv.width = w * r; cv.height = h * r; const g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); return [g, w, h]; };

// ---------- title card: DIRECTED BY DANKWA in film grain, clapstick snaps shut once ----------
const tc = document.getElementById('title');
let T = null;
function buildTitle() {
  const [g, w, h] = fit(tc), cw = w < 600 ? 4 : 6, ch = w < 600 ? 6 : 9;   // fine cells, or DIRECTED BY is too few rows tall to read
  const m = document.createElement('canvas'); m.width = w; m.height = h; const mg = m.getContext('2d');
  mg.fillStyle = '#fff'; mg.textAlign = 'center'; mg.textBaseline = 'middle';
  mg.font = `900 ${Math.min(h * 0.27, w / 10.5)}px "Arial Black",Impact,sans-serif`; mg.fillText("DIRECTED  BY", w / 2, h * 0.36);
  mg.font = `900 ${Math.min(h * 0.42, w * 0.17)}px "Arial Black",Impact,sans-serif`; mg.fillText('DANKWA', w / 2, h * 0.74);
  const cols = Math.floor(w / cw), rows = Math.floor(h / ch), s = document.createElement('canvas'); s.width = cols; s.height = rows;
  const sg = s.getContext('2d'); sg.drawImage(m, 0, 0, cols, rows);   // downscale = average coverage per cell
  const d = sg.getImageData(0, 0, cols, rows).data, mask = new Float32Array(cols * rows);
  for (let i = 0; i < mask.length; i++) mask[i] = cl(d[i * 4 + 3] / 255 * 1.6);
  T = { g, w, h, cw, ch, cols, rows, mask, t0: performance.now() };
}
function drawTitle(now) {
  const { g, w, h, cw, ch, cols, rows, mask, t0 } = T, t = (now - t0) / 1000, f = Math.floor(t * 12);
  const snap = calm ? 1 : cl((t - 0.5) / 0.35) ** 3, flash = !calm && t > 0.85 && t < 0.95;
  g.fillStyle = flash ? '#d8d2c8' : '#060606'; g.fillRect(0, 0, w, h); g.font = `${ch - 1}px Menlo,monospace`; g.textBaseline = 'top';
  // clapstick: striped bar hinged at the left, rotates from open to shut
  const ang = (1 - snap) * -0.45, bx = w * 0.18, by = h * 0.1, bl = w * 0.64, bh = h * 0.07;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = (c + .5) * cw, y = (r + .5) * ch, gr = hash(c + f * 7, r + f * 13);
    let a = mask[r * cols + c], col = 'rgba(236,230,220,';
    const dx = x - bx, dy = y - by, u = dx * Math.cos(-ang) - dy * Math.sin(-ang), v = dx * Math.sin(-ang) + dy * Math.cos(-ang);
    if (u > 0 && u < bl && v > -bh && v < 0) a = Math.floor((u + v) / (bh * 1.1)) % 2 ? 0.95 : 0.12;
    else if (x > bx && x < bx + bl && y > by + 2 && y < by + bh * 1.2) a = Math.max(a, Math.floor((x - bx + (y - by)) / (bh * 1.1)) % 2 ? 0.12 : 0.85);
    const lum = a * (0.75 + 0.25 * gr) + (gr > 0.985 ? 0.25 : 0) - (Math.abs(r - ((f * 3) % (rows * 4))) < 1 ? 0.3 : 0);
    if (a > 0.45 && !flash) { g.fillStyle = `rgba(236,230,220,${0.13 * a})`; g.fillRect(c * cw, r * ch, cw, ch); }   // faint solid backing keeps the words legible
    if (lum < 0.06) continue;
    if (a > 0.5 && gr > 0.97) col = 'rgba(179,38,45,';
    g.fillStyle = flash ? 'rgba(6,6,6,1)' : col + cl(lum) + ')';
    g.fillText(RAMP[Math.min(RAMP.length - 1, Math.floor(cl(lum) * RAMP.length))], c * cw, r * ch);
  }
}
buildTitle();
if (calm) { drawTitle(performance.now() + 9e9); return; }

// ---------- the watcher ----------
const hv = document.getElementById('haunt');
let H = null; const buildHaunt = () => { const [g, w, h] = fit(hv); H = { g, w, h }; };
buildHaunt(); addEventListener('resize', () => { buildTitle(); buildHaunt(); });

let eyeShown = false, last = performance.now(), open = 0, glow = 0, grain = 0, blink = 1, nextBlink = 0, rage = 0, rageUntil = 0;
let px = innerWidth / 2, py = innerHeight / 2, gx = 0, gy = 0, finale = 0, finaleAt = 0;
const eot = document.getElementById('eot');
const wake = () => { last = performance.now(); };
addEventListener('pointermove', (e) => { px = e.clientX; py = e.clientY; wake(); });
['scroll', 'keydown', 'pointerdown', 'touchstart', 'wheel'].forEach((ev) => addEventListener(ev, wake, { passive: true }));

// ---------- cursor trail: ASCII ash that drifts off the pointer, cooling from bone white to blood red ----------
const tcv = document.getElementById('trail'); let TR = fit(tcv); addEventListener('resize', () => (TR = fit(tcv)));
const ASH = '.:+*x%#@░▒▓', parts = []; let lastT = performance.now(), tx0 = null, ty0 = null;
let mode = null, modeUntil = 0, spell = 0;   // an Easter egg can take over the trail for a while
const ANSI = [[205,49,49],[13,188,121],[229,229,16],[36,114,200],[188,63,188],[17,168,205],[229,229,229],[241,76,76],[35,209,139],[245,245,67],[59,142,234],[214,112,214],[41,184,219]];
const nextCh = () => { if (mode === 'dankwa') return 'DIRECTEDBYDANKWA'[spell++ % 16]; if (mode === 'apple') return '@';
  if (mode === 'ansi') return '█▓▒░'[Math.floor(Math.random() * 4)]; const k = Math.random(); return ASH[Math.floor(k * k * ASH.length)]; };
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  const x = e.clientX, y = e.clientY, d = tx0 === null ? 0 : Math.hypot(x - tx0, y - ty0);
  for (let i = 0; i < Math.min(8, d / 6); i++) {
    if (parts.length > 320) parts.shift();
    const k = Math.random();
    parts.push({ x: x + (Math.random() - .5) * 8, y: y + (Math.random() - .5) * 8, vx: (Math.random() - .5) * 40 - (x - tx0) * .6, vy: (Math.random() - .5) * 40 - 25 - (y - ty0) * .6,
      life: 0, max: .5 + Math.random() * .9, ch: nextCh(), s: (mode === 'dankwa' ? 15 : 10) + Math.random() * 6, m: mode, c: ANSI[Math.floor(Math.random() * ANSI.length)] });
  }
  tx0 = x; ty0 = y;
});
function drawTrail(now) {
  const [g, w, h] = TR, dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
  g.clearRect(0, 0, w, h); g.textBaseline = 'middle'; g.textAlign = 'center';
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life += dt; if (p.life > p.max) { parts.splice(i, 1); continue; }
    const k = p.life / p.max; p.vx *= .94; p.vy = p.vy * .94 - 18 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (!p.m && Math.random() < .04) p.ch = ASH[Math.floor(Math.random() * ASH.length)];   // flickers as it burns out
    let r = Math.round(236 - 60 * k), gg = Math.round(230 - 200 * k), b = Math.round(220 - 185 * k);
    if (p.m === 'dankwa') [r, gg, b] = [232, 205, 150];
    if (p.m === 'apple') [r, gg, b] = [210, 40, 45];
    if (p.m === 'ansi') [r, gg, b] = p.c;
    if (p.m === 'shake') [r, gg, b] = [179, 38, 45];
    const a = (1 - k) ** 1.5 * .9; g.font = `${p.s * (1 - k * .4)}px Menlo,monospace`;
    g.fillStyle = `rgba(${r},${gg},${b},${a})`; g.fillText(p.ch, p.x, p.y);
    if (p.m === 'apple') { g.fillStyle = `rgba(60,170,70,${a})`; g.fillText('`', p.x + 2, p.y - p.s * .6); }   // stem
  }
  g.textAlign = 'start';
  if (mode && now > modeUntil) mode = null;
}

// ---------- Easter eggs ----------
const toastEl = document.createElement('div'); toastEl.id = 'toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl);
const found = new Set(JSON.parse(localStorage.getItem('eggs') || '[]')), TOTAL = 5;
function egg(id, msg, m, ms = 8000) {
  if (m) { mode = m; modeUntil = performance.now() + ms; }
  found.add(id); localStorage.setItem('eggs', JSON.stringify([...found]));
  let i = 0; const full = `${msg}   [${found.size}/${TOTAL} secrets]`; toastEl.textContent = ''; toastEl.classList.add('on');
  clearInterval(toastEl.t); toastEl.t = setInterval(() => { toastEl.textContent = full.slice(0, ++i); if (i >= full.length) { clearInterval(toastEl.t); setTimeout(() => toastEl.classList.remove('on'), 3500); } }, 28);
}
// typed words and the Konami code
let keys = '';
const KONAMI = 'ArrowUpArrowUpArrowDownArrowDownArrowLeftArrowRightArrowLeftArrowRightba';
addEventListener('keydown', (e) => {
  if (/input|textarea/i.test(e.target.tagName)) return;
  keys = (keys + (e.key.length === 1 ? e.key.toLowerCase() : e.key)).slice(-80);
  if (keys.endsWith('dankwa')) egg('dankwa', '> the director is in the building.', 'dankwa');
  else if (keys.endsWith('apple')) egg('apple', '> imagine the apple. now imagine twelve.', 'apple');
  else if (keys.endsWith(KONAMI)) egg('konami', '> ANSI MODE // 16 colours, no regrets.', 'ansi', 12000);
});
// drawing a circle summons the eye; shaking the mouse makes it angry
const pts = []; let flips = [], lastDx = 0;
addEventListener('pointermove', (e) => {
  const now = performance.now(); pts.push([e.clientX, e.clientY, now]); while (pts.length && now - pts[0][2] > 1400) pts.shift();
  const dx = e.movementX || 0; if (Math.abs(dx) > 6) { if (Math.sign(dx) !== Math.sign(lastDx)) flips.push(now); lastDx = dx; }
  flips = flips.filter((t) => now - t < 700);
  if (flips.length >= 8 && mode !== 'shake') { flips = []; rageUntil = now + 2500; egg('shake', '> calm down. it can see you.', 'shake', 2500); return; }
  if (pts.length > 25) {
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    let sweep = 0, rad = 0;
    for (let i = 1; i < pts.length; i++) { let d = Math.atan2(pts[i][1] - cy, pts[i][0] - cx) - Math.atan2(pts[i - 1][1] - cy, pts[i - 1][0] - cx);
      d = Math.atan2(Math.sin(d), Math.cos(d)); sweep += d; rad += Math.hypot(pts[i][0] - cx, pts[i][1] - cy); }
    if (Math.abs(sweep) > Math.PI * 3.6 && rad / pts.length > 30) { pts.length = 0; rageUntil = now + 3500; egg('circle', '> you drew the circle. it answered.'); }
  }
});

const atBottom = () => innerHeight + scrollY >= document.documentElement.scrollHeight - 4;

function frame(now) {
  drawTitle(now);
  const idle = now - last, bottom = atBottom();
  const wantGrain = idle > 12000 ? 1 : 0;
  if (bottom && idle > 20000 && !finale) { finale = 1; finaleAt = now; eot.textContent = 'end of transmission. ▓ we never stopped recording.'; }
  if (finale === 1 && now - finaleAt > 4000) finale = 2;          // after its last look it returns to centre
  // always there: dim while you move so the text stays readable, brighter the longer you stay still
  const wantGlow = idle < 12000 ? 0.2 : idle < 30000 ? 0.6 : 0.85;   // stays dim while you read; only a long pause wakes it
  glow += (wantGlow - glow) * (wantGlow < glow ? 0.25 : 0.02);
  rage += ((now < rageUntil ? 1 : 0) - rage) * 0.06;
  grain += (wantGrain - grain) * (wantGrain ? 0.01 : 0.1);
  open += (1 - open) * (now > 1800 ? 0.015 : 0);                  // opens once, after the title card
  if (open > 0.6 && now > nextBlink) { blink = 0; nextBlink = now + 4000 + Math.random() * 3000; }
  blink += (1 - blink) * 0.18;
  const { g, w, h } = H; g.clearRect(0, 0, w, h);
  if (grain > 0.01) {     // film grain and static that drift in from the edges
    g.font = '11px Menlo,monospace'; g.textBaseline = 'top';
    for (let i = 0; i < 500 * grain; i++) { const x = Math.random() * w, y = Math.random() * h, edge = Math.max(Math.abs(x / w - .5), Math.abs(y / h - .5)) * 2;
      if (Math.random() > edge * edge) continue;
      g.fillStyle = `rgba(200,190,180,${0.25 * grain * Math.random()})`; g.fillText(RAMP[1 + Math.floor(Math.random() * 4)], x, y); }
    if (Math.random() < 0.04 * grain) { g.fillStyle = `rgba(220,210,200,${0.15 * grain})`; g.fillRect(Math.random() * w, 0, 1, h); }
  }
  const FX = window.FIGHT;
  if (FX && FX.active && window.EyeGL && FX.R) { EyeGL.draw(FX.x, FX.y, FX.R, FX.open, FX.gx, FX.gy, now / 1000, 0.95, FX.rage); eyeShown = true; requestAnimationFrame(frame); return; }
  if (open > 0.01 && window.EyeGL) {
    const tx = (px / w - 0.5) * 2, ty = (py / h - 0.5) * 2; gx += (tx - gx) * 0.08; gy += (ty - gy) * 0.08;
    const r = eot.getBoundingClientRect(), cy = finale === 1 ? r.top + r.height / 2 : h * 0.55;
    window.EYE_NOW = { x: w / 2, y: cy, R: Math.min(w * 0.46, h * 1.1), open: open * blink, gx, gy };   // where the eye is, for the cards that pass over it
    EyeGL.draw(w / 2, cy, Math.min(w * 0.46, h * 1.1), open * blink, gx, gy, now / 1000, Math.min(0.3, Math.max(glow, rage * 0.7)) * open, rage);   // behind text: never bright enough to wash it out
    eyeShown = true;
  } else { window.EYE_NOW = null; if (eyeShown && window.EyeGL) { EyeGL.clear(); eyeShown = false; } }
  drawTrail(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------- staring at one project too long ----------
const LINES = ['SCENE 01 — TAKE 13 — HE\'S STILL WATCHING', 'SCENE 02 — TAKE 13 — DON\'T LOOK AT THE CORNERS', 'SCENE 03 — TAKE 13 — WHO LEFT THE CAMERA ON',
  'SCENE 04 — TAKE 13 — IT FOLLOWS THE CURSOR', 'SCENE 05 — TAKE 13 — THE SNAIL IS CLOSER', 'SCENE 06 — TAKE 13 — THE OWL BLINKED FIRST'];
document.querySelectorAll('main article').forEach((card, i) => {
  const tag = document.createElement('div'); tag.className = 'take'; tag.textContent = LINES[i % LINES.length]; tag.setAttribute('aria-hidden', 'true'); card.prepend(tag);
  let timer;
  card.addEventListener('pointerenter', () => { timer = setTimeout(() => { card.classList.add('glitch'); setTimeout(() => card.classList.remove('glitch'), 650); }, 4000); });
  card.addEventListener('pointerleave', () => clearTimeout(timer));
});

// ---------- leaving the tab ----------
let away = false; const title = document.title;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { away = true; return; }
  if (away) { document.title = 'you left.'; setTimeout(() => (document.title = title), 1600); away = false; }
});
})();
