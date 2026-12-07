// Plays the finale's win path end to end: main fight -> finishing sequence (one deliberate miss first) -> final form
// -> finishing sequence -> win -> the move to finalcut/end/. Keys go in as real keydown events; rules are checked every frame.
// Needs a local server on :8765 and playwright-core.   node tools/finale_win.js
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core');
const RULES = () => { window._V = {}; window._log = []; const add = (k, c) => { (window._V[k] = window._V[k] || []).length < 3 && window._V[k].push(c); };
  let L = null, lastStep = -1, wasFinal = 0;
  (function f() { const S = window.FINALE.state(), B = S.boss, F = S.finish;
    const c = `t${S.t.toFixed(1)} final${S.final} hp${S.php.toFixed(0)} boss${B.hp.toFixed(0)}${F ? ' finish step' + F.step : ''}${S.win ? ' WON' : ''}`;
    if (L && L.S === S) {
      if ((F || S.win) && S.php < L.php) add('hurt during the finisher or after winning', c);
      if ((F || S.win) && ((S.pull && !L.pull) || (S.cgrab && !L.cg) || (S.punch && !L.punch) || (S.tgs || []).length > L.tg)) add('new attack during the finisher or after winning', c);
      if ((F || S.win) && S.shots.length > L.shots) add('shooting during the finisher or after winning', c);
      if (S.win && S.php <= 0) add('won and dead', c);
      if (F && F.step !== lastStep) window._log.push(`finisher step ${F.step + 1}/3 (${S.final ? 'final form' : 'main fight'})`);
      if (S.final && !wasFinal) window._log.push('-> final form starts');
      if (S.win && !L.win) window._log.push('-> WON');
      if (!F && L.F && !S.final === !L.final && !S.win) window._log.push(`finisher missed: boss back to ${B.hp.toFixed(0)} hp`); }
    lastStep = F ? F.step : -1; wasFinal = S.final;
    L = { S, php: S.php, pull: !!S.pull, cg: !!S.cgrab, punch: !!S.punch, tg: (S.tgs || []).length, shots: S.shots.length, win: !!S.win, F: !!F, final: S.final };
    requestAnimationFrame(f); })(); };
const DRIVE = (missFirst) => { const key = (k) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k })), up = (k) => window.dispatchEvent(new KeyboardEvent('keyup', { key: k }));
  window._missLeft = missFirst ? 1 : 0; let st = -1, t0 = 0, mashT = 0;
  (function f(now) { const F = window.FINALE.state().finish;
    if (F) { if (F.step !== st) { st = F.step; t0 = now; }
      if (F.step === 0 && now - t0 > 300) { key('f'); up('f'); t0 = now + 1e9; }
      if (F.step === 1 && now - mashT > 70) { key(' '); up(' '); mashT = now; }
      if (F.step === 2 && F.mk != null && now - t0 > 200) { const inZ = Math.abs(F.mk - 0.5) < 0.03;
        if (window._missLeft && Math.abs(F.mk - 0.5) > 0.3) { window._missLeft = 0; key('f'); up('f'); t0 = now; }
        else if (!window._missLeft && inZ) { key('f'); up('f'); t0 = now + 1e9; } } } else st = -1;
    requestAnimationFrame(f); })(); };
(async () => { const b = await chromium.launch({ channel: 'chrome' }); const p = await b.newPage({ viewport: { width: 960, height: 540 } }); await p.addInitScript(() => { for (const k of ['reel1', 'reel2', 'reel3', 'finale']) localStorage.setItem('finalcut-guide-' + k, '1'); window.FC_NOGUIDE = 1; }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/finalcut/finale/'); await p.waitForTimeout(5000);
  await p.evaluate(RULES); await p.evaluate(() => { setInterval(() => { const S = window.FINALE.state(); if (S.php > 0 && S.php < 60) S.php = 60; }, 100); });   // keep the bot alive: this test is about winning
  await p.evaluate(DRIVE, true);
  // kill: break his root nodes first (as a player must), then finish him
  const kill = async () => { for (let i = 0; i < 40; i++) { const st = await p.evaluate(() => { const S = window.FINALE.state(); if (!S.finish && !S.win && S.boss.hp > 0 && (!S.final || S.formT > 3.2)) { (S.boss.nodes || []).forEach((n) => { n.hp = 0; }); window.FINALE.hurt(99999); } return { fin: !!S.finish, win: !!S.win }; }); if (st.fin || st.win) return; await p.waitForTimeout(250); } };
  await kill(); for (let i = 0; i < 60 && !(await p.evaluate(() => !window.FINALE.state().finish)); i++) await p.waitForTimeout(250);   // the deliberate miss
  await kill(); for (let i = 0; i < 80 && !(await p.evaluate(() => window.FINALE.state().final)); i++) await p.waitForTimeout(250);
  await p.screenshot({ path: process.env.OUT + '/win_final.jpg', quality: 60 });
  await p.waitForTimeout(4500); await kill();
  for (let i = 0; i < 80 && !(await p.evaluate(() => !!window.FINALE.state().win)); i++) await p.waitForTimeout(250);
  await p.waitForTimeout(1500); await p.screenshot({ path: process.env.OUT + '/win_won.jpg', quality: 60 });
  const res = await p.evaluate(() => ({ log: window._log, V: window._V }));
  let nav = 'did not move on'; try { await p.waitForURL('**/finalcut/end/**', { timeout: 12000 }); nav = 'moved on to ' + new URL(p.url()).pathname; await p.waitForTimeout(2500); await p.screenshot({ path: process.env.OUT + '/win_end.jpg', quality: 60 }); } catch (e) {}
  console.log(res.log.join('\n')); console.log('after winning:', nav);
  for (const [k, v] of Object.entries(res.V)) console.log('RULE BROKEN', k, '·', v.join(' | ')); if (!Object.keys(res.V).length) console.log('no rule broken');
  console.log('page errors:', errs.length ? errs.slice(0, 3).join(' / ') : 'none'); await b.close(); })();
