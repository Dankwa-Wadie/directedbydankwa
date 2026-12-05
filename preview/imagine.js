// "Imagination mode": hover the creative-director line and a manga panel bursts open, full of spinning ASCII apples.
(() => {
const trigger = document.querySelector('.role'), lede = document.querySelector('.lede');
if (!trigger) return;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const panel = document.createElement('div'); panel.id = 'imagine'; panel.setAttribute('aria-hidden', 'true');
const cv = document.createElement('canvas'); panel.appendChild(cv); trigger.closest('header').appendChild(panel);
const word = document.createElement('span'); word.className = 'imagine-word'; word.textContent = 'Creative director';
trigger.innerHTML = trigger.innerHTML.replace('Creative director', word.outerHTML);
const INK = '#111', RED = '#b8222a', PAPER = '#f3efe6', RAMP = ' .:-=+*#%@';
const CAPTION = "He's imagining the whole project before he builds it.";
let g, W, H, t0 = 0, raf = 0, shown = false;

function fit() { const r = devicePixelRatio || 1; W = cv.clientWidth; H = cv.clientHeight; cv.width = W * r; cv.height = H * r; g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); }
const hash = (i) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };

// one ASCII apple: a slightly squashed sphere, lit from the top left, with streaks that turn as it spins
function apple(cx, cy, R, ang, red) {
  const cw = Math.max(3, R / 7), ch = cw * 1.6; g.font = `bold ${ch * 1.05}px Menlo,monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let y = -R * 1.05; y <= R * 1.05; y += ch) for (let x = -R * 1.1; x <= R * 1.1; x += cw) {
    const u = x / (R * 1.08), v = y / R + 0.12 * Math.exp(-((x / R) ** 2) * 6) * (y < 0 ? 1 : -0.6);   // dimples top and bottom
    const r2 = u * u + v * v; if (r2 > 1) continue;
    const nz = Math.sqrt(1 - r2), nx = u, ny = -v;
    const ox = nx * Math.cos(ang) - nz * Math.sin(ang), oz = nx * Math.sin(ang) + nz * Math.cos(ang);
    const lon = Math.atan2(ox, oz), streak = 0.5 + 0.5 * Math.sin(lon * 7 + ny * 3);
    let L = Math.max(0, -0.45 * nx + 0.55 * ny + 0.7 * nz) * (0.7 + 0.45 * streak);
    // a bite out of one side: it swings round as the apple spins, so you can see it turn
    const bd = Math.hypot(ox - 0.95, ny - 0.05, oz);
    if (bd < 0.55) { g.fillStyle = red ? '#d9a77a' : '#9a8a7a'; g.fillText(bd > 0.45 ? '(' : '.', cx + x, cy + y); continue; }
    if (Math.exp(-((nx + 0.38) ** 2 + (ny - 0.42) ** 2) / 0.02) > 0.5) L = 1.2;   // glossy highlight
    const ink = Math.min(1, Math.max(0, 1 - L) * 1.1 + 0.08);
    g.fillStyle = red ? RED : INK; g.fillText(RAMP[Math.min(RAMP.length - 1, Math.floor(ink * RAMP.length))], cx + x, cy + y);
  }
  // stem and a leaf that swings round as the apple turns
  g.fillStyle = INK; g.fillText('|', cx, cy - R * 1.12); g.fillText('/', cx + cw * .6, cy - R * 1.12 - ch * .8);
  const lx = Math.cos(ang) * R * 0.38; if (Math.sin(ang) > -0.3) g.fillText('~', cx + lx + cw, cy - R * 1.05);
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

function show() { if (shown) return; shown = true; panel.classList.add('on'); fit(); t0 = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }
function hide() { shown = false; panel.classList.remove('on'); cancelAnimationFrame(raf); }
let timer;
[trigger, lede].forEach((el) => {
  el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') timer = setTimeout(show, 250); });
  el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') { clearTimeout(timer); hide(); } });
});
trigger.addEventListener('click', () => (shown ? hide() : show()));   // tap on phones
window.Imagine = { show, hide };
})();
