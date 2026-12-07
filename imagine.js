// "Imagination mode": click (or tap) "creative director" and a manga panel bursts open, full of spinning ASCII apples. Click again, anywhere else, or Escape to close.
(() => {
const role = document.querySelector('.role');
if (!role || !/creative director/i.test(role.innerHTML)) return;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const panel = document.createElement('div'); panel.id = 'imagine'; panel.setAttribute('aria-hidden', 'true');
const cv = document.createElement('canvas'); panel.appendChild(cv); role.after(panel);   // right under the words you tap (on wide screens it floats top-right of the header)
role.innerHTML = role.innerHTML.replace(/creative director/i, (m) => `<button type="button" class="imagine-word" aria-expanded="false" title="What's he imagining?">${m} 💭</button>`);
const trigger = role.querySelector('.imagine-word');
const INK = '#111', RED = '#b8222a', PAPER = '#f3efe6', RAMP = ' .:-=+*#%@';
const CAPTION = "He's imagining the whole project before he builds it.";
let g, W, H, t0 = 0, raf = 0, shown = false;

function fit() { const r = devicePixelRatio || 1; W = cv.clientWidth; H = cv.clientHeight; cv.width = W * r; cv.height = H * r; g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); }
const hash = (i) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };

// one ASCII apple, ray-traced in 3D: it spins about a tilted axis, so the stem and leaf circle the top
// and the bite cuts a real notch in the outline as it comes round
const TILT = 0.45, BITE = [0.92, 0.12, 0], RB = 0.5, LIGHT = (() => { const l = [-0.5, 0.6, 0.65], n = Math.hypot(...l); return l.map((v) => v / n); })();
function toView(o, a) { const [x, y, z] = o, x1 = x * Math.cos(a) + z * Math.sin(a), z1 = -x * Math.sin(a) + z * Math.cos(a);
  return [x1, y * Math.cos(TILT) - z1 * Math.sin(TILT), y * Math.sin(TILT) + z1 * Math.cos(TILT)]; }
function toObj(v, a) { const [x, y, z] = v, y1 = y * Math.cos(TILT) + z * Math.sin(TILT), z1 = -y * Math.sin(TILT) + z * Math.cos(TILT);
  return [x * Math.cos(a) - z1 * Math.sin(a), y1, x * Math.sin(a) + z1 * Math.cos(a)]; }
function apple(cx, cy, R, ang, red) {
  const cw = Math.max(3, R / 7.5), ch = cw * 1.6; g.font = `bold ${ch * 1.05}px Menlo,monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const cb = toView(BITE, ang);
  for (let py = -R * 1.05; py <= R * 1.05; py += ch) for (let px = -R * 1.05; px <= R * 1.05; px += cw) {
    const x = px / R, y = -py / R, r2 = x * x + y * y; if (r2 >= 1) continue;
    let p = [x, y, Math.sqrt(1 - r2)], n = p, flesh = false;
    if (Math.hypot(p[0] - cb[0], p[1] - cb[1], p[2] - cb[2]) < RB) {          // the ray enters the bite
      const d2 = (x - cb[0]) ** 2 + (y - cb[1]) ** 2; if (d2 >= RB * RB) continue;
      p = [x, y, cb[2] - Math.sqrt(RB * RB - d2)];
      if (Math.hypot(...p) >= 1) continue;                                      // straight through: a notch in the outline
      n = [(cb[0] - p[0]) / RB, (cb[1] - p[1]) / RB, (cb[2] - p[2]) / RB]; flesh = true;
    }
    const o = toObj(n, ang), streak = 0.5 + 0.5 * Math.sin(Math.atan2(o[0], o[2]) * 7 + o[1] * 3);
    let L = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) * 0.85 + 0.12;
    if (!flesh) { L *= 0.72 + 0.4 * streak; if (o[1] > 0.9) L *= 0.45; }       // skin streaks, dimple round the stem
    if (!flesh && Math.exp(-((n[0] + 0.35) ** 2 + (n[1] - 0.45) ** 2) / 0.018) > 0.5) L = 1.3;   // glossy highlight
    const ink = Math.min(1, Math.max(0, 1 - L) * 1.15 + 0.06);
    g.fillStyle = flesh ? (red ? '#c98a4a' : '#8a7560') : red ? RED : INK;
    g.fillText(flesh ? ':;.'[Math.floor(Math.min(.99, ink) * 3)] : RAMP[Math.min(RAMP.length - 1, Math.floor(ink * RAMP.length))], cx + px, cy + py);
  }
  // stem and leaf live in the apple's own space, so they swing round and hide behind it
  const hidden = (v) => v[2] < 0 && v[0] * v[0] + v[1] * v[1] < 1;
  g.fillStyle = INK;
  for (let k = 0; k <= 1; k += 0.25) { const v = toView([0.08 * k, 0.88 + 0.42 * k, 0], ang); if (!hidden(v)) g.fillText(k < .5 ? '|' : '/', cx + v[0] * R, cy - v[1] * R); }
  g.fillStyle = red ? '#2f7d32' : INK;
  for (const [a, b] of [[0.18, 1.08], [0.3, 1.13], [0.42, 1.12], [0.52, 1.06]]) { const v = toView([a, b, 0.06], ang); if (!hidden(v)) g.fillText(a < .45 ? '@' : '~', cx + v[0] * R, cy - v[1] * R); }
}

const SLOTS = [[0, 0, 1]].concat(Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2 + 0.5; return [Math.cos(a) * 0.98, Math.sin(a) * 0.86, 0.4 + 0.06 * hash(i)]; }));

function draw(now) {
  const t = calm ? 9 : (now - t0) / 1000;
  g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
  // screentone: halftone dots that get denser toward the bottom
  g.fillStyle = INK;
  for (let y = 6; y < H; y += 7) for (let x = (y / 7) % 2 ? 3.5 : 0; x < W; x += 7) { const r = 1.6 * (y / H) ** 1.5; if (r > .25) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }
  // speed lines bursting out from the bubble
  const bx = W * .56, by = H * .42, rx = W * .39, ry = H * .33;
  g.strokeStyle = INK;
  for (let i = 0; i < 90; i++) { const a = hash(i + 3) * Math.PI * 2, r0 = 1.05 + hash(i + 9) * .25, w = .4 + hash(i) * 1.6;
    g.lineWidth = w; g.beginPath(); g.moveTo(bx + Math.cos(a) * rx * r0, by + Math.sin(a) * ry * r0); g.lineTo(bx + Math.cos(a) * W, by + Math.sin(a) * W); g.stroke(); }
  // thought bubble: a cloud of bumps, then a trail of small puffs down toward the text
  const puff = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke(); };
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; puff(bx + Math.cos(a) * rx, by + Math.sin(a) * ry, Math.min(rx, ry) * .32); }
  g.beginPath(); g.ellipse(bx, by, rx * 1.02, ry * 1.02, 0, 0, 7); g.fillStyle = '#fff'; g.fill();
  puff(W * .16, H * .78, 9); puff(W * .1, H * .88, 6); puff(W * .06, H * .95, 4);
  // apples: one, then three, then six, then twelve, the longer you look
  const n = t < 1 ? 1 : t < 2 ? 3 : t < 3 ? 5 : 7, base = Math.min(rx, ry) * .62;
  for (let i = n - 1; i >= 0; i--) { const [sx, sy, s] = SLOTS[i], pop = Math.min(1, (t - [0, 1, 1, 2, 2, 3, 3][i]) * 4);
    apple(bx + sx * rx * .78, by + sy * ry * .8, base * (i ? s * pop : (n > 1 ? .72 : 1)), t * (1.6 + hash(i) * 1.2) * (i % 2 ? -1 : 1), i === 0); }
  // narration box, typed out like a manga caption
  const txt = CAPTION.slice(0, Math.floor(calm ? 99 : t * 40));
  g.font = '600 13px "Comic Sans MS","Chalkboard SE","Marker Felt",sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top';
  const lines = []; let cur = ''; for (const wd of txt.split(' ')) { if (g.measureText(cur + wd).width > W * .62 - 20) { lines.push(cur); cur = ''; } cur += wd + ' '; } lines.push(cur);
  const bw = W * .62, bh = 14 + lines.length * 17, x0 = W - bw - 10, y0 = H - bh - 10;
  g.fillStyle = '#fff'; g.fillRect(x0, y0, bw, bh); g.lineWidth = 2; g.strokeStyle = INK; g.strokeRect(x0, y0, bw, bh);
  g.fillStyle = INK; lines.forEach((l, i) => g.fillText(l, x0 + 10, y0 + 8 + i * 17));
  g.lineWidth = 4; g.strokeRect(2, 2, W - 4, H - 4);   // the panel border
  if (shown && !calm) raf = requestAnimationFrame(draw);
}

let revT;
function show() { if (shown) return; shown = true; panel.style.transition = 'none'; panel.classList.add('on'); fit(); t0 = performance.now(); cancelAnimationFrame(raf);
  const ms = window.Dust && !calm ? (draw(t0), cancelAnimationFrame(raf), Dust(cv, cv.getBoundingClientRect(), true)) : 0;   // it assembles out of dust, the way it leaves in reverse
  cancelAnimationFrame(revT); if (!ms) { raf = requestAnimationFrame(draw); return; }
  cv.style.opacity = 0; const ts = performance.now();
  (function grow(now) { if (!shown) return; const f = window.DustTotal ? window.DustLanded / window.DustTotal : 1, k = (now - ts) / ms;   // the picture solidifies under the grains as they land
    cv.style.opacity = f > 0.995 || k > 1 ? 1 : 0;   // the tiles are the picture; once they're all down, the live panel takes over
    if (f > 0.995 || k > 1) window.DustSettle = 0;   // then the last grains melt into it
    if (window.DustSettle > 0 && k < 1.5) revT = requestAnimationFrame(grow); else { cv.style.opacity = ''; window.DustSettle = 0; panel.style.transition = ''; t0 = performance.now(); raf = requestAnimationFrame(draw); } })(ts); }
function hide() { cancelAnimationFrame(revT); cv.style.opacity = ''; window.DustSettle = 0; if (shown && window.Dust) { panel.style.transition = 'none'; Dust(cv, cv.getBoundingClientRect()); setTimeout(() => (panel.style.transition = ''), 50); }
  shown = false; panel.classList.remove('on'); cancelAnimationFrame(raf); }
panel.addEventListener('click', (e) => { e.stopPropagation(); if (shown) { hide(); trigger.setAttribute('aria-expanded', false); } });
trigger.addEventListener('click', (e) => { e.stopPropagation(); shown ? hide() : show(); trigger.setAttribute('aria-expanded', shown); });
addEventListener('click', (e) => { if (shown && !panel.contains(e.target)) { hide(); trigger.setAttribute('aria-expanded', false); } });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && shown) { hide(); trigger.setAttribute('aria-expanded', false); } });
window.Imagine = { show, hide };
})();
