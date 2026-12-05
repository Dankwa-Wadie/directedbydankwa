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
  const [g, w, h] = fit(tc), cw = w < 600 ? 6 : 8, ch = w < 600 ? 10 : 13;
  const m = document.createElement('canvas'); m.width = w; m.height = h; const mg = m.getContext('2d');
  mg.fillStyle = '#fff'; mg.textAlign = 'center'; mg.textBaseline = 'middle';
  mg.font = `900 ${h * 0.15}px "Arial Black",Impact,sans-serif`; mg.fillText('DIRECTED  BY', w / 2, h * 0.39);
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

let last = performance.now(), eyeAfter = 15000, open = 0, grain = 0, blink = 1, nextBlink = 0;
let px = innerWidth / 2, py = innerHeight / 2, gx = 0, gy = 0, moved = 0, finale = 0, finaleAt = 0;
const eot = document.getElementById('eot');
const wake = () => { if (open > 0.15) eyeAfter = Math.max(4000, eyeAfter * 0.6); last = performance.now(); moved = 0; };
addEventListener('pointermove', (e) => { const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY;
  moved += Math.hypot(dx, dy); if (open < 0.15 || moved > 40) wake(); });   // small twitches don't scare it off, it follows them
['scroll', 'keydown', 'pointerdown', 'touchstart', 'wheel'].forEach((ev) => addEventListener(ev, wake, { passive: true }));

const atBottom = () => innerHeight + scrollY >= document.documentElement.scrollHeight - 4;

function eye(g, cx, cy, R, op, now) {
  const cw = 6, ch = 10, t = now / 1000, ic = [gx * 0.3, gy * 0.16], irisR = 0.3, pupilR = 0.11 + 0.015 * Math.sin(t * 0.7);
  g.font = `${ch}px Menlo,monospace`; g.textBaseline = 'top';
  const c0 = Math.floor((cx - R) / cw), c1 = Math.ceil((cx + R) / cw), r0 = Math.floor((cy - R * 0.55) / ch), r1 = Math.ceil((cy + R * 0.55) / ch);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const u = (c * cw + cw / 2 - cx) / R, v = (r * ch + ch / 2 - cy) / R;
    if (Math.abs(u) >= 1) continue;
    const lid = 0.5 * (1 - u * u) ** 0.85, top = -lid * op * (1 - 0.08 * u), bot = lid * 0.8 * op;
    if (v < top || v > bot) {   // skin around the opening: faint folds so the socket reads in the dark
      const fold = Math.exp(-(((v - (-lid * 1.25)) / 0.03) ** 2)) * (1 - Math.abs(u)) * 0.35;
      if (fold > 0.05) { g.fillStyle = `rgba(160,150,140,${fold * open})`; g.fillText(RAMP[2], c * cw, r * ch); }
      continue;
    }
    const du = u - ic[0], dv = (v - ic[1]) * 1.05, d = Math.hypot(du, dv), a = Math.atan2(dv, du);
    let L, rgb;
    if (d < pupilR) { L = 0.02; rgb = [20, 20, 20]; }
    else if (d < irisR) {   // pale, milky iris: radial fibres, a bright collarette, dark limbus
      const fib = 0.5 + 0.5 * Math.sin(a * 64 + noise(a * 6 + 9, d * 18) * 4);
      L = 0.45 + 0.45 * fib + 0.2 * Math.exp(-(((d - pupilR * 1.7) / 0.03) ** 2));
      L *= 1 - 0.75 * cl((d - irisR * 0.82) / (irisR * 0.18));
      rgb = [176, 192, 200];
    } else {                // sclera with veins creeping in from the corners
      L = 0.8 - 0.35 * u * u;
      const vein = (1 - Math.abs(noise(u * 7, v * 7) * 2 - 1)) ** 9 * cl((Math.abs(u) - 0.25) * 2);
      rgb = vein > 0.25 ? [179, 38, 45] : [222, 214, 204]; if (vein > 0.25) L = 0.55;
    }
    L *= 0.45 + 0.55 * cl((v - top) / 0.09);                 // the upper lid's shadow
    if (Math.hypot(du + 0.07, dv + 0.07) < 0.035) { L = 1; rgb = [255, 255, 255]; }   // wet catchlight
    L = cl(L) ** 0.7 * 0.6 * Math.min(1, open * 1.15) * (0.85 + 0.15 * hash(c, r + Math.floor(t * 10)));
    if (L < 0.04) continue;
    g.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${L})`;
    g.fillText(RAMP[Math.min(RAMP.length - 1, Math.floor(L * RAMP.length))], c * cw, r * ch);
  }
}

function frame(now) {
  drawTitle(now);
  const idle = now - last, bottom = atBottom();
  const wantGrain = idle > 8000 ? 1 : 0;
  let wantOpen = idle > (bottom && !finale ? 6000 : eyeAfter) ? 1 : 0;
  if (finale && now - finaleAt > 3500) wantOpen = 0;   // its last look is brief
  if (wantOpen && bottom && !finale) { finale = 1; finaleAt = now; eot.textContent = 'end of transmission. ▓ we never stopped recording.'; }
  grain += (wantGrain - grain) * (wantGrain ? 0.01 : 0.1);
  open += (wantOpen - open) * (wantOpen ? 0.012 : 0.35);       // opens slowly, snaps shut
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
  if (open > 0.01) {
    const tx = (px / w - 0.5) * 2, ty = (py / h - 0.5) * 2; gx += (tx - gx) * 0.08; gy += (ty - gy) * 0.08;
    const r = eot.getBoundingClientRect(), cy = finale ? r.top + r.height / 2 : h * 0.55;
    eye(g, w / 2, cy, Math.min(w * 0.46, h * 1.1), open * blink, now);
  }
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
