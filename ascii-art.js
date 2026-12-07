// More ASCII/ANSI art: block-letter section titles, project clips that "develop" out of ANSI characters, and a film camera in the footer.
(() => {
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ANSI16 = [[0,0,0],[205,49,49],[13,188,121],[229,229,16],[36,114,200],[188,63,188],[17,168,205],[229,229,229],
  [102,102,102],[241,76,76],[35,209,139],[245,245,67],[59,142,234],[214,112,214],[41,184,219],[255,255,255]];
const nearest = (r, g, b) => { let best = 0, bd = 1e9; ANSI16.forEach((c, i) => { const d = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2; if (d < bd) { bd = d; best = i; } }); return ANSI16[best]; };

// ---------- 1. block-letter titles: rasterise the word, then pair pixel rows into ▀ ▄ █ ----------
function blockText(text) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), H = 14;
  g.font = `bold ${H}px Menlo,monospace`; c.width = Math.ceil(g.measureText(text).width) + 2; c.height = H + 2;
  g.font = `bold ${H}px Menlo,monospace`; g.textBaseline = 'top'; g.fillStyle = '#fff'; g.fillText(text, 1, 1);
  const d = g.getImageData(0, 0, c.width, c.height).data, on = (x, y) => y < c.height && d[(y * c.width + x) * 4 + 3] > 110;
  const lines = [];
  for (let y = 0; y < c.height; y += 2) { let s = ''; for (let x = 0; x < c.width; x++) { const a = on(x, y), b = on(x, y + 1); s += a && b ? '█' : a ? '▀' : b ? '▄' : ' '; } lines.push(s.replace(/\s+$/, '')); }
  while (lines.length && !lines[0]) lines.shift(); while (lines.length && !lines[lines.length - 1]) lines.pop();
  return [lines.join('\n'), c.width];
}
document.querySelectorAll('[data-ansi], .info h2').forEach((el) => {
  const [art, cols] = blockText((el.dataset.ansi || el.textContent).toUpperCase());
  const pre = document.createElement('pre'); pre.className = 'ansi-title'; pre.setAttribute('aria-hidden', 'true'); pre.textContent = art;
  pre.style.fontSize = `min(7px, calc((100vw - 48px) / ${cols} / 0.6))`;
  el.classList.add('has-ansi'); el.prepend(pre);
});

// ---------- 2. project clips develop out of ANSI characters as they scroll into view ----------
const CW = 6, CH = 10;
function develop(card) {
  const media = card.querySelector('video, .shots'); if (!media) return;
  const cv = document.createElement('canvas'); cv.className = 'develop'; card.prepend(cv);
  const w = media.clientWidth, h = media.clientHeight, r = devicePixelRatio || 1;
  cv.width = w * r; cv.height = h * r; cv.style.height = h + 'px'; const g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0);
  const cols = Math.ceil(w / CW), rows = Math.ceil(h / CH), s = document.createElement('canvas'); s.width = cols; s.height = rows; const sg = s.getContext('2d');
  const RAMP = ' .:-=+*#%@', t0 = performance.now();
  g.font = `bold ${CH}px Menlo,monospace`; g.textBaseline = 'top';
  (function frame(now) {
    const p = Math.min(1, (now - t0) / 1600);
    try {
      if (media.tagName === 'VIDEO') sg.drawImage(media, 0, 0, cols, rows);
      else media.querySelectorAll('img').forEach((im) => sg.drawImage(im, im.offsetLeft / w * cols, 0, im.clientWidth / w * cols, rows));
    } catch (e) { /* frame not ready yet */ }
    let d; try { d = sg.getImageData(0, 0, cols, rows).data; } catch (e) { cv.remove(); return; }   // media we can't read: skip the effect
    const edge = p * rows;
    g.clearRect(0, 0, w, h);
    for (let y = Math.floor(edge); y < rows; y++) {
      g.fillStyle = '#000'; g.fillRect(0, y * CH, w, CH);
      for (let x = 0; x < cols; x++) { const i = (y * cols + x) * 4, L = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255;
        const [cr, cg, cb] = nearest(d[i], d[i + 1], d[i + 2]); g.fillStyle = `rgb(${cr},${cg},${cb})`;
        g.fillText(RAMP[Math.min(9, Math.floor(L * 10))] === ' ' ? '.' : RAMP[Math.min(9, Math.floor(L * 10))], x * CW, y * CH); }
    }
    g.fillStyle = 'rgba(236,230,220,.9)'; g.fillRect(0, edge * CH - 1, w, 2);   // the developing line
    if (p < 1) requestAnimationFrame(frame); else cv.remove();
  })(t0);
}
if (!calm && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); develop(e.target); } }), { threshold: 0.45 });
  document.querySelectorAll('main article').forEach((a) => io.observe(a));
}

// ---------- 2b. the eye sees through the cards: wherever a card's clip sits over the open eye, that part of it turns ASCII ----------
if (!calm) {
  const ov = document.createElement('canvas'); ov.id = 'eyeascii'; ov.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:3;pointer-events:none'; document.body.appendChild(ov);
  const og = ov.getContext('2d'), sm = document.createElement('canvas'), smg = sm.getContext('2d', { willReadFrequently: true }), CW2 = 6, CH2 = 10, RAMP2 = ' .:-=+*#%@';
  // inside the eye's opening (the almond between the lids), same shape the eye shader draws
  // only the iris looks through (it follows the gaze), so most of every clip stays real
  const inEye = (E, x, y) => { const ix = E.x + E.gx * 0.3 * E.R, iy = E.y + E.gy * 0.16 * E.R; if (Math.hypot(x - ix, y - iy) > E.R * 0.29) return false; const u = (x - E.x) / E.R, v = -(y - E.y) / E.R; if (Math.abs(u) >= 1) return false; const lid = 0.5 * Math.pow(1 - u * u, 0.85); return v < lid * E.open * (1 - 0.08 * u) && v > -lid * 0.78 * E.open; };
  let on = false, flip = 0, tapped = null; addEventListener('pointerdown', (e) => { tapped = e.target.closest && e.target.closest('main article'); });   // hovered or tapped: show it for real
  (function eyeFrame() {
    if ((flip ^= 1)) { requestAnimationFrame(eyeFrame); return; }   // 30 fps is plenty for the glyphs
    const E = window.EYE_NOW, r = devicePixelRatio || 1;
    if (ov.width !== innerWidth * r || ov.height !== innerHeight * r) { ov.width = innerWidth * r; ov.height = innerHeight * r; }
    if (on || !E) { og.setTransform(1, 0, 0, 1, 0, 0); og.clearRect(0, 0, ov.width, ov.height); on = false; }
    if (E && E.open > 0.05 && !(window.FIGHT && window.FIGHT.active)) {
      og.setTransform(r, 0, 0, r, 0, 0); og.font = `bold ${CH2}px Menlo,monospace`; og.textBaseline = 'top';
      const top = E.y - E.R * 0.55 * E.open, bot = E.y + E.R * 0.45 * E.open;
      document.querySelectorAll('main article video, main article .shots img').forEach((m) => {
        const b = m.getBoundingClientRect(); if (m.closest('article').matches(':hover') || m.closest('article') === tapped || b.bottom < top || b.top > bot || b.right < E.x - E.R || b.left > E.x + E.R || !b.width) return;
        const cols = Math.ceil(b.width / CW2), rows = Math.ceil(b.height / CH2); sm.width = cols; sm.height = rows;
        let d; try { smg.drawImage(m, 0, 0, cols, rows); d = smg.getImageData(0, 0, cols, rows).data; } catch (e) { return; }
        og.save(); og.beginPath(); og.rect(b.left, b.top, b.width, b.height); og.clip(); const bins = {}; og.beginPath();   // one fill per colour, not per glyph
        for (let y = 0; y < rows; y++) { const py = b.top + y * CH2 + CH2 / 2; if (py < top || py > bot) continue;
          for (let x = 0; x < cols; x++) { const px = b.left + x * CW2 + CW2 / 2; if (!inEye(E, px, py)) continue;
            const i = (y * cols + x) * 4, L = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255, [cr, cg, cb] = nearest(d[i], d[i + 1], d[i + 2]);
            og.rect(px - CW2 / 2, py - CH2 / 2, CW2, CH2); const c = RAMP2[Math.min(9, Math.floor(L * 10))]; (bins[`${cr},${cg},${cb}`] ||= []).push(c === ' ' ? '.' : c, px - CW2 / 2, py - CH2 / 2); } }
        og.fillStyle = '#000'; og.fill(); for (const k in bins) { og.fillStyle = `rgb(${k})`; const a = bins[k]; for (let j = 0; j < a.length; j += 3) og.fillText(a[j], a[j + 1], a[j + 2]); }
        og.restore(); on = true; });
    }
    requestAnimationFrame(eyeFrame); })();
}

// ---------- 3. a film camera in the footer: reels spin, REC blinks, film runs out of the lens ----------
const cam = document.getElementById('camera');
if (cam) {
  function reel(a) {
    const out = [];
    for (let r = 0; r < 7; r++) { let s = '';
      for (let c = 0; c < 15; c++) { const x = (c - 7) / 7, y = (r - 3) / 3.1, d = Math.hypot(x, y), t = Math.atan2(y, x);
        let ch = ' ';
        if (Math.abs(d - 1) < 0.17) ch = Math.abs(Math.sin(t)) > 0.92 ? '-' : Math.abs(Math.cos(t)) > 0.92 ? '|' : Math.sin(t) * Math.cos(t) > 0 ? '\\' : '/';
        else if (d < 0.2) ch = 'O';
        else if (d < 0.85) for (let k = 0; k < 3; k++) { let df = t - (a + k * 2.094); df = Math.atan2(Math.sin(df), Math.cos(df));
          if (Math.abs(df) < 0.22 / d * 0.35) { const sa = a + k * 2.094, m = Math.abs(Math.tan(sa)); ch = m < 0.4 ? '-' : m > 2.5 ? '|' : Math.tan(sa) > 0 ? '\\' : '/'; } }
        s += ch; }
      out.push(s); }
    return out;
  }
  const BODY = [
    '  .==============================.',
    '  |  REC #   SCENE 13  TAKE 13   |____',
    '  |                              |    \\',
    '  |      DIRECTED BY DANKWA      | () |@@@@',
    '  |                              |____/',
    "  '==============================''",
    '         /\\              /\\',
    '        /  \\            /  \\'];
  let f = 0;
  function draw() {
    const a = calm ? 0.4 : f * 0.35, L = reel(a), R = reel(a + 1);
    const film = '▯▮'.repeat(20).slice(f % 2, 30 + (f % 2));
    const top = L.map((l, i) => '   ' + l + '   ' + R[i]);
    const body = BODY.map((l) => l.replace('@@@@', film));
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    cam.innerHTML = esc(top.concat(body).join('\n')).replace('#', `<span class="rec">${f % 12 < 6 ? '●' : ' '}</span>`);
    f++;
  }
  draw(); if (!calm) setInterval(() => { if (cam.getBoundingClientRect().top < innerHeight) draw(); }, 90);
}

// ---------- 4. disintegrate: turn any canvas into ASCII dust that blows away left to right ----------
let dcv, dg, dust = [], dRaf = 0, built = null, bg = null, snap = null, rank = null, rankN = 0;   // built: the picture as the landed grains have laid it; rank: the order they landed in
window.Dust = function (src, rect, rev) {   // rev: the same blow-away played backwards, dust flying in to build the picture; returns ms until it's whole
  if (calm) return 0;
  if (!dcv) { dcv = document.createElement('canvas'); dcv.id = 'dust'; document.body.appendChild(dcv); }
  const r = devicePixelRatio || 1; dcv.width = innerWidth * r; dcv.height = innerHeight * r; dg = dcv.getContext('2d'); dg.setTransform(r, 0, 0, r, 0, 0);
  const cw = 7, ch = 9, cols = Math.ceil(rect.width / cw), rows = Math.ceil(rect.height / ch);
  const s = document.createElement('canvas'); s.width = cols; s.height = rows; const sg = s.getContext('2d'); sg.drawImage(src, 0, 0, cols, rows);
  const d = sg.getImageData(0, 0, cols, rows).data, now = performance.now(), N = cols * rows;
  const ordered = !rev && rank && rank.length === N && rankN > N * 0.9;   // leaving: last to land is first to go
  if (rev) { snap = document.createElement('canvas'); snap.width = src.width; snap.height = src.height; snap.getContext('2d').drawImage(src, 0, 0); snap.k = src.width / rect.width;
    built = document.createElement('canvas'); built.width = dcv.width; built.height = dcv.height; bg = built.getContext('2d'); bg.setTransform(r, 0, 0, r, 0, 0); rank = new Float32Array(N); rankN = 0; }
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const i = (y * cols + x) * 4, L = (d[i] + d[i + 1] + d[i + 2]) / 765;
    dust.push({ x: rect.left + x * cw, y: rect.top + y * ch, c: `${d[i]},${d[i + 1]},${d[i + 2]}`, ch: ' .:-=+*#%@'[Math.min(9, Math.floor(L * 10))] || '.', ci: y * cols + x, cx: x * cw, cy: y * ch, cw, chh: ch,   // coming in, bright paper is dense glyphs so you see it build
      t0: now + (ordered ? (1 - rank[y * cols + x] / rankN) * 0.75 + Math.random() * 0.05 : (x / cols) * 0.55 + Math.random() * 0.25) * 1000, vx: 40 + Math.random() * 140, vy: -20 - Math.random() * 90, life: 0.7 + Math.random() * 0.6, rev }); }
  if (rev) { window.DustLanded = 0; window.DustTotal = dust.filter((q) => q.rev).length; window.DustSettle = 1; }
  if (rev) for (const q of dust) if (q.rev) { const d0 = (q.t0 - now) / 1000; q.t0 = now + (2.1 - d0 - q.life) * 1000 * 0.7; q.life *= 0.7; q.vx /= 0.7; q.vy /= 0.7; }   // reverse time (a little quicker): the last grain to leave is the first back
  cancelAnimationFrame(dRaf); dRaf = requestAnimationFrame(tick); return rev ? 2.1 * 700 : 0;
};
function tick(now) {
  dg.clearRect(0, 0, innerWidth, innerHeight); dg.font = 'bold 9px Menlo,monospace'; dg.textBaseline = 'top';
  if (built && window.DustSettle > 0) { dg.save(); dg.setTransform(1, 0, 0, 1, 0, 0); dg.globalAlpha = Math.min(1, window.DustSettle); dg.drawImage(built, 0, 0); dg.restore(); }
  dust = dust.filter((p) => { const k = (now - p.t0) / 1000;
    if (!p.rev && k > p.life) return false;
    if (p.rev) { if (k < 0) return true; if (k > p.life) { if (!p.landed) { p.landed = 1; window.DustLanded++; rank[p.ci] = ++rankN; const k = snap.k; bg.drawImage(snap, p.cx * k, p.cy * k, p.cw * k, p.chh * k, p.x, p.y, p.cw, p.chh); } return window.DustSettle > 0; }   // it lands and becomes its piece of the picture
      const e = p.life - k, a = 1 - e / p.life, s = 0.7;   // flying home along the path it would have blown away on
      dg.fillStyle = `rgba(${p.c},${a})`; dg.fillText(e < 0.05 ? p.ch : '.:*'[Math.floor(e * 7) % 3], p.x + p.vx * e * s + 30 * e * e, p.y + p.vy * e * s - 40 * e * e); return true; }
    const e = Math.max(0, k), a = k < 0 ? 1 : 1 - e / p.life;
    dg.fillStyle = `rgba(${p.c},${a})`; dg.fillText(k < 0 ? p.ch : '.:*'[Math.floor(e * 7) % 3], p.x + p.vx * e + 30 * e * e, p.y + p.vy * e - 40 * e * e);
    return true; });
  if (dust.length) dRaf = requestAnimationFrame(tick); else dg.clearRect(0, 0, innerWidth, innerHeight);
}
})();
