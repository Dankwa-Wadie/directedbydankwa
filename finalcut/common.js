// Shared by the FINAL CUT reels: palette, the director sprite, berets, sound, text, and beams that pass through portals.
// Art rule: what you control or pick up is pixel art; the world, effects and the god are ASCII/ANSI.
window.FC = (() => {
const ANSI = { red: '#cd3131', bred: '#f14c4c', grn: '#0dbc79', yel: '#e5e510', byel: '#f5f543', blu: '#2472c8', mag: '#bc3fbc', cyn: '#11a8cd', bcyn: '#29b8db', wht: '#e5e5e5' };
const BONE = '#ece6dc', BLOOD = '#b3262d', SAND = '#d8c9b0';

// berets: one unlocks per reel cleared; B cycles through the ones you have
const BERETS = { red: [ANSI.red, BLOOD], cyan: [ANSI.bcyn, ANSI.cyn], gold: [ANSI.byel, '#a89a1a'], bone: [BONE, '#9a9288'] };
const unlocked = () => { try { return JSON.parse(localStorage.getItem('finalcut-berets')) || ['red']; } catch (e) { return ['red']; } };
function unlock(k) { const u = unlocked(); if (u.includes(k)) return false; u.push(k); localStorage.setItem('finalcut-berets', JSON.stringify(u)); return true; }
const beret = () => BERETS[localStorage.getItem('finalcut-beret')] || BERETS.red;
function cycleBeret() { const u = unlocked(), cur = localStorage.getItem('finalcut-beret') || 'red', next = u[(u.indexOf(cur) + 1) % u.length]; localStorage.setItem('finalcut-beret', next); return next; }
const progress = (n) => { if (n) localStorage.setItem('finalcut-reel', Math.max(n, +localStorage.getItem('finalcut-reel') || 0)); return +localStorage.getItem('finalcut-reel') || 0; };

// the director
const PAL = { K: '#0d0d0d', S: '#8a5a3c', s: '#6e4630', E: '#fff', C: '#2b2d3a', c: '#3d4152', W: BONE, M: '#7a7f8c', Y: ANSI.yel, B: '#151515' };
const HEAD = ['....RRRR....', '..RRRRRRRr..', '..rrSSSSSK..', '...SSSSEKS..', '...SSSSSSS..', '....sSSSs...'];
const TORSO = ['.MMCCWWCC...', '.MYCCWWCcC..', '.MMCCWWCcC..', '.MMCCCCCC...', '...CCCCCC...'];
const LEGS = { stand: ['...cc..cc...', '...cc..cc...', '...BB..BB...'], a: ['..cc....cc..', '.cc......cc.', '.BB......BB.'], b: ['....cccc....', '....cc.cc...', '....BB.BB...'], air: ['...cc..cc...', '..cc....cc..', '..BB....BB..'] };
// x is the centre, y the feet; pose is 'stand' | 'run' | 'air'
function sprite(g, x, y, face, pose, t, P = 3, white = false) {
  const legs = pose === 'air' ? LEGS.air : pose === 'run' ? (Math.floor(t * 10) % 2 ? LEGS.a : LEGS.b) : LEGS.stand, rows = HEAD.concat(TORSO, legs), [b0, b1] = beret();
  const blink = (t % 3.2) < 0.12;
  rows.forEach((row, r) => { for (let c = 0; c < 12; c++) { let k = row[face > 0 ? c : 11 - c]; if (k === '.') continue;
    if (blink && r === 3 && (k === 'E' || k === 'K')) k = 'S';
    g.fillStyle = white ? '#fff' : k === 'R' ? b0 : k === 'r' ? b1 : PAL[k]; g.fillRect(x - 6 * P + c * P, y - rows.length * P + r * P, P, P - 0.6); } });
}

// sound, after Curse of Stillness's procedural Web Audio
let AC, noise;
function sfx(k) {
  try { if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); noise = AC.createBuffer(1, AC.sampleRate * 0.4, AC.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } } catch (e) { return; }
  if (AC && AC.state === 'suspended') AC.resume().catch(() => {});
  if (k === 'warm') return;   // sfx('warm'): build the audio engine early, off the frames that matter
  const now = AC.currentTime, gn = AC.createGain(); gn.connect(AC.destination);
  if (k === 'boom' || k === 'crack' || k === 'ink') { const n = AC.createBufferSource(), f = AC.createBiquadFilter(); n.buffer = noise;
    f.type = k === 'boom' ? 'lowpass' : 'highpass'; f.frequency.value = k === 'boom' ? 400 : k === 'ink' ? 2500 : 900;
    const v = k === 'boom' ? 0.7 : k === 'ink' ? 0.05 : 0.3, d = k === 'boom' ? 0.6 : k === 'ink' ? 0.05 : 0.25;
    gn.gain.setValueAtTime(v, now); gn.gain.exponentialRampToValueAtTime(0.001, now + d); n.connect(f).connect(gn); n.start(now); n.stop(now + d); return; }
  const S = { thump: ['sine', 60, 38, 0.5, 0.35], hurt: ['sawtooth', 220, 70, 0.15, 0.3], creak: ['sawtooth', 90, 140, 0.08, 0.55], flash: ['square', 1400, 300, 0.08, 0.2],
    warp: ['sine', 300, 1200, 0.12, 0.3], pick: ['triangle', 500, 1300, 0.12, 0.25], open: ['sine', 200, 900, 0.15, 0.6], caught: ['sawtooth', 220, 50, 0.25, 0.8], charge: ['square', 200, 1600, 0.05, 1.1] }[k];
  if (!S) return; const o = AC.createOscillator(), [type, f0, f1, v, d] = S;
  o.type = type; o.frequency.setValueAtTime(f0, now); o.frequency.exponentialRampToValueAtTime(f1, now + d * 0.8);
  gn.gain.setValueAtTime(0.0001, now); gn.gain.linearRampToValueAtTime(v, now + 0.02); gn.gain.exponentialRampToValueAtTime(0.001, now + d); o.connect(gn); o.start(now); o.stop(now + d + 0.05);
}

// canvas helpers
function fit(cv) { const o = {}; const f = () => { const r = devicePixelRatio || 1; o.W = innerWidth; o.H = innerHeight; cv.width = o.W * r; cv.height = o.H * r; cv.style.width = o.W + 'px'; cv.style.height = o.H + 'px'; o.g = cv.getContext('2d'); o.g.setTransform(r, 0, 0, r, 0, 0); }; f(); addEventListener('resize', f); return o; }
function txt(g, s, x, y, c, size = 12, align = 'left') { g.font = `bold ${size}px Menlo,monospace`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(s, x, y); }
function bar(g, x, y, n, k, on) { let s = ''; for (let i = 0; i < n; i++) s += i < Math.round(k * n) ? '▓' : '░'; txt(g, s, x, y, on); }
function grain(g, W, H, n = 70) { g.font = '11px Menlo,monospace'; for (let i = 0; i < n; i++) { g.fillStyle = `rgba(200,190,180,${Math.random() * 0.12})`; g.fillText('.:'[i % 2], Math.random() * W, Math.random() * H); } }
function card(g, W, H, title, sub, col, hint) { g.fillStyle = 'rgba(0,0,0,.82)'; g.fillRect(0, H * 0.36, W, H * 0.28); txt(g, title, W / 2, H * 0.44, col, 30, 'center'); txt(g, sub, W / 2, H * 0.5, SAND, 13, 'center'); (Array.isArray(hint) ? hint : [hint]).forEach((h, i) => txt(g, h, W / 2, H * 0.56 + i * 20, '#aaa', 12, 'center')); }
function burst(parts, x, y, n, cols, chars, sp = 380) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = 60 + Math.random() * sp;
  parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 300, life: 0.3 + Math.random() * 0.6, t: 0, ch: chars[Math.floor(Math.random() * chars.length)], c: cols[Math.floor(Math.random() * cols.length)] }); } }
function stepParts(parts, dt) { return parts.filter((q) => { q.t += dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; return q.t < q.life; }); }
function drawParts(g, parts) { parts.forEach((q) => { g.globalAlpha = Math.max(0, 1 - q.t / q.life); txt(g, q.ch, q.x, q.y, q.c, 12, 'center'); }); g.globalAlpha = 1; }

// geometry: the first solid rect a segment hits, and beams that go through portals (in one, out of its twin, same direction)
function firstHit(solids, x0, y0, x1, y1) {
  let best = null, bt = 1;
  for (const p of solids) { let t0 = 0, t1 = 1, ok = true; const dx = x1 - x0, dy = y1 - y0, P = [-dx, dx, -dy, dy], Q = [x0 - p.x, p.x + p.w - x0, y0 - p.y, p.y + p.h - y0];
    for (let i = 0; i < 4; i++) { if (P[i] === 0) { if (Q[i] < 0) { ok = false; break; } } else { const r = Q[i] / P[i]; if (P[i] < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); } }
    if (ok && t0 <= t1 && t0 < bt) { bt = t0; best = p; } }
  return [best, bt];
}
const PR = 24;
function trace(solids, portals, x, y, a, depth = 0, out = []) {
  const c = Math.cos(a), s = Math.sin(a), [hit, t] = firstHit(solids, x, y, x + c * 4000, y + s * 4000);
  let L = 4000 * t, via = null;
  for (const po of portals) { const q = po && portals[po.link]; if (!q) continue;
    const dx = po.x - x, dy = po.y - y, proj = dx * c + dy * s;
    if (proj > 10 && proj < L && Math.abs(dx * s - dy * c) < PR) { L = proj; via = q; } }
  out.push({ x0: x, y0: y, x1: x + c * L, y1: y + s * L, hit: via ? null : hit, depth });
  if (via && depth < 3) trace(solids, portals, via.x + c * (PR + 4), via.y + s * (PR + 4), a, depth + 1, out);
  return out;
}
function segDist(px, py, s) { const dx = s.x1 - s.x0, dy = s.y1 - s.y0, L2 = dx * dx + dy * dy || 1, k = Math.max(0, Math.min(1, ((px - s.x0) * dx + (py - s.y0) * dy) / L2)); return Math.hypot(px - s.x0 - dx * k, py - s.y0 - dy * k); }
function beamSegs(g, segs, cols, ch, step = 9) { for (const s of segs) { const L = Math.hypot(s.x1 - s.x0, s.y1 - s.y0);
  for (let k = 0; k < L; k += step) txt(g, ch[Math.floor(Math.random() * ch.length)], s.x0 + (s.x1 - s.x0) * k / L, s.y0 + (s.y1 - s.y0) * k / L, cols[Math.floor(Math.random() * cols.length)], 14, 'center'); } }
function drawPortal(g, po, t, live = true) { g.globalAlpha = live ? 1 : 0.35;
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283 + t * 2.5; txt(g, '@%#*+=-:'[(i + Math.floor(t * 8)) % 8], po.x + Math.cos(a) * 15, po.y + Math.sin(a) * PR, po.col, 12, 'center'); }
  for (let i = 0; i < 6; i++) { const a = -t * 4 + i; txt(g, '·', po.x + Math.cos(a) * 6, po.y + Math.sin(a) * 10, BONE, 12, 'center'); }
  if (po.label) txt(g, po.label, po.x, po.y - PR - 12, po.col, 10, 'center'); g.globalAlpha = 1; }
// drawing with the mouse: a closed loop is a shield, an arrowhead (> < ^ v) a dash, a zigzag an ink net, anything else a platform (wide) or wall (tall)
function shape(s) {
  if (s.length < 4) return null;
  let len = 0; for (let i = 1; i < s.length; i++) len += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
  const cx = s.reduce((a, p) => a + p[0], 0) / s.length, cy = s.reduce((a, p) => a + p[1], 0) / s.length;
  let sweep = 0; for (let i = 1; i < s.length; i++) { const d = Math.atan2(s[i][1] - cy, s[i][0] - cx) - Math.atan2(s[i - 1][1] - cy, s[i - 1][0] - cx); sweep += Math.atan2(Math.sin(d), Math.cos(d)); }
  if (Math.abs(sweep) > 5 && Math.hypot(s[0][0] - s[s.length - 1][0], s[0][1] - s[s.length - 1][1]) < len * 0.25) return { k: 'shield', cost: 0.35 };
  // resample every 12px, then find sharp corners (heading turns over 70 degrees, measured across two samples each side)
  const pts = [s[0]]; let acc = 0;
  for (let i = 1; i < s.length; i++) { acc += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); if (acc >= 12) { pts.push(s[i]); acc = 0; } }
  if (pts[pts.length - 1] !== s[s.length - 1]) pts.push(s[s.length - 1]);
  const turn = (i) => { const a1 = Math.atan2(pts[i][1] - pts[i - 2][1], pts[i][0] - pts[i - 2][0]), a2 = Math.atan2(pts[i + 2][1] - pts[i][1], pts[i + 2][0] - pts[i][0]); return Math.abs(Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1))); };
  const corners = [];
  for (let i = 2; i < pts.length - 2; i++) { const a = turn(i); if (a < 1.2) continue; const c = corners[corners.length - 1];
    if (c && i - c.i <= 2) { if (a > c.a) { c.i = i; c.a = a; } } else corners.push({ i, a }); }
  const xs = s.map((p) => p[0]), ys = s.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cost = Math.min(0.6, len / 1400);
  if (corners.length >= 2) return { k: 'net', cost, r: { x: x0, y: y0, w: Math.max(20, x1 - x0), h: Math.max(16, y1 - y0), life: 10, drawn: true, net: true } };
  return x1 - x0 >= y1 - y0 ? { k: 'rect', cost, r: { x: x0, y: cy - 5, w: x1 - x0, h: 10, life: 6, drawn: true } } : { k: 'rect', cost, r: { x: cx - 6, y: y0, w: 12, h: y1 - y0, life: 6, drawn: true } };
}
// is a point inside one of your ink nets? (they shred the god's projectiles; you and your shots pass through)
const netHit = (drawn, x, y) => drawn.some((d) => d.net && x > d.x - 4 && x < d.x + d.w + 4 && y > d.y - 8 && y < d.y + d.h + 8);
// what the drawing does to the player; returns a word to show, or a rect to add to the level
function applyShape(r, p, parts) {
  if (r.k === 'shield') { p.shield = 5; burst(parts, p.x, p.y - 20, 30, [ANSI.cyn, BONE], 'o○'); return null; }
  if (r.k === 'dash') { p.dash = 0.22; p.dashV = [r.dir[0] * 820, r.dir[1] * 820]; sfx('warp'); return null; }
  return r.r;
}
// double-tap A or D: a dash that way (fast, straight, untouchable); a short cooldown so it can't be chained
let tapK = '', tapT = 0;
function tapDash(p, k, ok) { if (k !== 'a' && k !== 'd') return; const now = performance.now();
  if (ok && k === tapK && now - tapT < 260 && !(p.dash > 0) && now - (p.dashAt || 0) > 450) { p.dashAt = now; applyShape({ k: 'dash', dir: [k === 'd' ? 1 : -1, 0] }, p); tapK = ''; return; }
  tapK = k; tapT = now; }
function dashStep(p, dt, parts) { if (!(p.dash > 0)) return; p.dash -= dt; p.vx = p.dashV[0]; p.vy = p.dashV[1];   // a dash: fast, straight, untouchable
  parts.push({ x: p.x, y: p.y - 20, vx: 0, vy: 0, g: 0, life: 0.25, t: 0, ch: '»', c: ANSI.bcyn }); if (p.dash <= 0) { p.vx *= 0.35; p.vy *= 0.35; } }
// the weapon in the director's hand: each one its own pixel model (barrel points along +x, grip on the hand)
const GUNS = [
  ['....kkkkkkk...', '...kWWWWWWWkk.', '..kkWWWWWWWWYY', '..kkkkkkkkkkk.', '..kk..........', '..kk...C......', '..............'],   // ink: a fountain-pen pistol
  ['...SSSS.......', '..SSkkSS......', '..SkSSkSgggggk', '..SkSSkSkkkkkk', '..SSkkSS......', '...kkSS.......', '...kk.........'],   // reel: a film-reel launcher
  ['......gggg....', '.....ggggggY..', '....gggggggYY.', '..kkgggggggYYY', '....gggggggYY.', '.....ggggggY..', '..kk..........'],   // spot: a stage spotlight
  ['......g.WWW...', '......gWYYYW..', '..kkkkkkWWWkk.', '..kMMMMMMMkCk.', '..kMMMMMMMkCC.', '..kkkkkkkkkk..', '..kk..........'],   // flash: a press camera and bulb
  ['...........G..', '..........RRG.', '..bbbbbbbRRRR.', '..bWWWWWWRRRRR', '..bbbbbbbRRRR.', '..bb......RR..', '..bb..........'],   // apple: an apple cannon
  ['..kWkWkWk.....', '..kkkkkkkk.MM.', '..kgggggggM..M', '..kgGGGGgM.G.M', '..kgggggggM..M', '..kk.......MM.', '..kk..........'],   // portal: a clapperboard portal gun
  ['...........CCC', '..ggg.....CC..', '.gWWWgggggC...', '.gWWWgkkkkC...', '..ggg.....CC..', '..kk.......CCC', '..kk..........']];  // collector: a vacuum horn
const GPAL = { k: '#1c1c1c', g: '#8a8a8a', W: BONE, S: SAND, Y: ANSI.byel, R: ANSI.bred, G: ANSI.grn, M: ANSI.mag, C: ANSI.bcyn, b: '#6e4630' };
function gun(g, x, y, a, w) {
  g.save(); g.translate(x, y); g.rotate(a); if (Math.cos(a) < 0) g.scale(1, -1);   // never upside down
  g.fillStyle = PAL.c; g.fillRect(0, -2, 10, 4); g.fillStyle = PAL.S; g.fillRect(9, -2, 4, 4);   // sleeve and hand
  GUNS[w].forEach((row, r) => { for (let c = 0; c < row.length; c++) if (row[c] !== '.') { g.fillStyle = GPAL[row[c]]; g.fillRect(8 + c * 2, -7 + r * 2, 2, 2); } });
  g.restore();
}
function drawInk(g, d) { if (d.life < 1 && Math.floor(d.life * 10) % 2) return; g.font = 'bold 12px Menlo,monospace'; g.fillStyle = ANSI.bcyn; g.textAlign = 'left'; g.textBaseline = 'middle';
  if (d.net) { g.fillStyle = ANSI.mag; for (let y = d.y; y < d.y + d.h; y += 10) for (let x = d.x; x < d.x + d.w; x += 8) g.fillText(((x - d.x) / 8 + (y - d.y) / 10) % 2 < 1 ? '/' : '\\', x, y + 5); return; }
  if (d.w >= d.h) for (let x = d.x; x < d.x + d.w; x += 7) g.fillText('▓', x, d.y + 5); else for (let y = d.y; y < d.y + d.h; y += 11) g.fillText('▓', d.x + 2, y + 5); }
// a god's eye, drawn small: sclera, veins, iris that follows a target, lids that close
function eye(g, x, y, R, tx, ty, open, glow, t, col = ANSI.bred) {
  if (open <= 0.02) { g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.moveTo(x - R, y); g.quadraticCurveTo(x, y + R * 0.3, x + R, y); g.stroke(); return; }
  const a = Math.atan2(ty - y, tx - x);
  g.save(); g.translate(x, y); g.shadowColor = col; g.shadowBlur = 10 + glow * 30;
  g.beginPath(); g.ellipse(0, 0, R, R * 0.55 * open, 0, 0, 7); g.fillStyle = '#d9d2c8'; g.fill(); g.shadowBlur = 0; g.clip();
  g.strokeStyle = 'rgba(179,38,45,.8)'; g.lineWidth = 1; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(i % 2 ? R : -R, (i - 4) * R * 0.06); g.lineTo((i % 2 ? 0.4 : -0.4) * R, (i - 4) * R * 0.1 + Math.sin(t + i) * 2); g.stroke(); }
  const ix = Math.cos(a) * R * 0.35, iy = Math.sin(a) * R * 0.18; g.beginPath(); g.arc(ix, iy, R * 0.36, 0, 7); g.fillStyle = col; g.fill();
  g.beginPath(); g.arc(ix, iy, R * (0.13 + glow * 0.12), 0, 7); g.fillStyle = '#000'; g.fill(); g.beginPath(); g.arc(ix - R * 0.1, iy - R * 0.1, R * 0.05, 0, 7); g.fillStyle = '#fff'; g.fill(); g.restore();
  g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, R, R * 0.55 * open, 0, 0, 7); g.stroke();
  for (let i = 0; i < 9; i++) { const k = i / 8 - 0.5; txt(g, '\\|/'[Math.min(2, Math.floor((k + 0.5) * 3))], x + k * R * 1.7, y - R * 0.55 * open - 6, '#8a7f76', 11, 'center'); }   // ASCII lashes
}
// weapon slots with 8x8 pixel icons: ink pen, film reel, spotlight, flash bulb, apple, portal gun
const IPAL = { W: BONE, w: '#888', C: ANSI.bcyn, S: SAND, Y: ANSI.byel, R: ANSI.bred, G: ANSI.grn, M: ANSI.mag };
const ICONS = {
  ink: ['......WW', '.....WWW', '....WWW.', '...WWW..', '..WWW...', '.wWW....', '.Cw.....', 'C.......'],
  reel: ['..SSSS..', '.S.SS.S.', 'SSS..SSS', 'S.S..S.S', 'S.S..S.S', 'SSS..SSS', '.S.SS.S.', '..SSSS..'],
  spot: ['ww......', 'wwYY....', 'wwYYYY..', 'wwYYYYYY', 'wwYYYYYY', 'wwYYYY..', 'wwYY....', 'ww......'],
  flash: ['..WWWW..', '.WYYYYW.', '.WYWWYW.', '.WYYYYW.', '..WYYW..', '...ww...', '...ww...', '...ww...'],
  apple: ['....G...', '...wGG..', '.RRwRR..', 'RRRRRRR.', 'RWRRRRR.', 'RRRRRRR.', '.RRRRR..', '..R.R...'],
  portal: ['..MMMM..', '.M....M.', 'M..GG..M', 'M.G..G.M', 'M.G..G.M', 'M..GG..M', '.M....M.', '..MMMM..'] };
function slots(g, x0, y, names, sel, ammo, heat = 0) { names.forEach((n, i) => { const x = x0 + i * 64, am = ammo[i];
  g.strokeStyle = i === sel ? ANSI.byel : '#333'; g.lineWidth = i === sel ? 2 : 1; g.strokeRect(x, y, 58, 36);
  g.globalAlpha = am === 0 ? 0.3 : 1; ICONS[n].forEach((row, r) => { for (let c = 0; c < 8; c++) if (row[c] !== '.') { g.fillStyle = IPAL[row[c]]; g.fillRect(x + 17 + c * 3, y + 6 + r * 3, 3, 2.6); } }); g.globalAlpha = 1;
  txt(g, String(i + 1), x + 4, y + 8, i === sel ? ANSI.byel : '#777', 10); if (am !== Infinity) txt(g, String(am), x + 54, y + 29, BONE, 10, 'right');
  if (n === 'spot' && heat > 0) { g.fillStyle = ANSI.red; g.fillRect(x + 2, y + 33, 54 * Math.min(1, heat), 2); } }); }
const coarse = () => matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
// how-to-play card: shown over a stage on its first visit (the game waits), any key or click closes it, H brings it back
let guideEl = null;
function guide(id, title, lines, wait, onClose) {   // onClose(e): runs inside the closing click/key, so it may lock the pointer   // wait: on the first visit, don't open yet; call the returned function when the stage is ready
  const el = guideEl = document.createElement('div'); el.id = 'fc-guide';
  el.style.cssText = 'position:fixed;inset:0;z-index:50;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.82);font:14px Menlo,monospace;color:' + BONE;
  el.innerHTML = '<div style="max-width:640px;padding:28px 34px;border:1px solid ' + BONE + ';background:#0b0b0b"><div style="color:' + BLOOD + ';letter-spacing:.2em;margin-bottom:16px">' + title + '</div>'
    + lines.map((l) => '<div style="margin:9px 0;line-height:1.5">' + l + '</div>').join('') + '<div style="margin-top:20px;color:#888;font-size:12px">any key or click to play · H shows this again</div></div>';
  document.body.appendChild(el);
  const open = () => { el.style.display = 'flex'; }, close = () => { el.style.display = 'none'; };
  const eat = (e) => { if (el.style.display === 'none') return; e.stopImmediatePropagation(); e.preventDefault(); if (e.type !== 'keyup' && e.type !== 'mouseup') { close(); if (onClose) onClose(e); } };
  ['keydown', 'keyup', 'mousedown', 'mouseup'].forEach((t) => addEventListener(t, eat, true));   // while it's up, nothing reaches the game
  addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'h' && el.style.display === 'none') open(); });
  const first = !localStorage.getItem('finalcut-guide-' + id); if (first) localStorage.setItem('finalcut-guide-' + id, '1');
  if (first && !wait) open();
  return (always) => { if ((first || always) && !window.FC_NOGUIDE) open(); }; }   // FC_NOGUIDE: set by the test bots
const guideOpen = () => !!guideEl && guideEl.style.display !== 'none';
// keep the mouse inside the game: the first click locks it (and does nothing else), Esc frees it
function lockMouse(cv) { cv.addEventListener('pointerdown', (e) => { if (document.pointerLockElement === cv || coarse() || !cv.requestPointerLock) return; const q = cv.requestPointerLock(); if (q && q.catch) q.catch(() => {}); e.stopImmediatePropagation(); }, true); }
function aim(m, e) { if (document.pointerLockElement) { m.x = Math.max(0, Math.min(innerWidth - 1, m.x + e.movementX)); m.y = Math.max(0, Math.min(innerHeight - 1, m.y + e.movementY)); } else { m.x = e.clientX; m.y = e.clientY; } }
return { lockMouse, aim, tapDash, guide, guideOpen, ANSI, BONE, BLOOD, SAND, PR, unlocked, unlock, beret, cycleBeret, progress, sprite, sfx, fit, txt, bar, grain, card, burst, stepParts, drawParts, firstHit, trace, segDist, beamSegs, drawPortal, shape, drawInk, eye, coarse, slots, netHit, applyShape, dashStep, gun };
})();
