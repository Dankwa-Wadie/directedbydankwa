// Random-input bot for the finale: plays the main fight and ?final=1, dies a lot, and checks rules every frame
// (no get-up when dead, no shooting in cutscenes, camera inside the dome...). Needs a local server on :8765 and playwright-core.
//   node tools/finale_fuzz.js [ms per mode]
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core');
const DUR = +(process.argv[2] || 120000);
const CHECK = () => { const V = window._V = {}, add = (k, ctx) => { V[k] = V[k] || { n: 0, ex: [] }; V[k].n++; if (V[k].ex.length < 3) V[k].ex.push(ctx); };
  const dome = (x, z) => { const u = 1 - (x * x + z * z) / (19.7 * 19.7); return u > 0 ? 12 * Math.sqrt(u) - 1 : -1; };
  let L = null, sid = null; window._deaths = 0; window._maxPh = 0;
  (function f() { const S = window.FINALE.state(), B = S.boss, p = S.p, cut = !!(B.meld || S.held || (S.cgrab && S.cgrab.ph !== 'fly') || S.finish);
    const ctx = () => `t${S.t.toFixed(1)} final${S.final} hp${S.php.toFixed(0)} boss${B.hp.toFixed(0)} ${S.held ? 'held' + S.held.t.toFixed(2) : ''}${S.cgrab ? 'cg:' + S.cgrab.ph : ''}${S.pull ? 'pull' : ''}${S.punch ? 'punch' : ''}${B.meld ? 'meld' : ''}${B.invis > 0 ? 'invis' : ''}${S.rip ? 'rip' + S.rip.t.toFixed(1) : ''}${S.finish ? 'finish' : ''}${B.stun > 0 ? 'stun' : ''}`;
    window._maxPh = Math.max(window._maxPh, S.final ? 4 : B.phase);
    const now = { t: S.t, php: S.php, bhp: B.hp, shots: S.shots.length, pull: !!S.pull, cg: !!S.cgrab, punch: !!S.punch, S };
    if (L && L.S === S && S.t >= L.t) {
      if ([p.r, p.th, p.y, ...S.eye, ...(S.cam ? S.cam.at : [])].some((v) => !Number.isFinite(v))) add('NaN position', ctx());
      if (S.php <= 0 && S.held && S.held.t > 1.76) add('dead but held scene goes on to get-up', ctx());
      if (S.php <= 0 && S.cgrab && S.cgrab.ph === 'up') add('dead but clone get-up plays', ctx());
      if (S.php <= 0 && S.shots.length > L.shots) add('shooting while dead', ctx());
      if (cut && S.shots.length > L.shots) add('shooting in a cutscene', ctx());
      if (S.php <= 0 && L.php <= 0 && ((S.pull && !L.pull) || (S.cgrab && !L.cg) || (S.punch && !L.punch))) add('new boss attack after death', ctx());
      if (S.php <= 0 && S.dead && S.t - S.dead > 0.6 && B.hp < L.bhp) add('boss hurt after you died', ctx());
      if (S.php > L.php + 0.01) add('player health went up', ctx() + ` from ${L.php}`);
      if (B.meld && S.php < L.php) add('hurt during the meld cutscene', ctx());
      if (!S.rip && (p.r > 18.6 || p.y < -0.05)) add('player outside the arena', ctx() + ` r${p.r.toFixed(2)} y${p.y.toFixed(2)}`);
      if (S.final && B.invis > 0 && S.lock) add('locked on while invisible', ctx());
      if ((S.tgs || []).length > 3) add('more than 3 tentacles (shader limit)', ctx());
      if (S.win && S.php <= 0) add('won and dead at once', ctx());
      if (S.final && S.formT > 2 && !S.rip && !B.meld && S.cam) { const c = S.cam.at, r = Math.hypot(c[0], c[2]); if (r > 19.4 || c[1] > dome(c[0], c[2]) + 0.05) add('camera outside the dome', ctx() + ` cam r${r.toFixed(1)} y${c[1].toFixed(1)} dome${dome(c[0], c[2]).toFixed(1)}`); }
      if (S.php <= 0 && !L.dead0) { window._deaths++; } }
    now.dead0 = S.php <= 0; L = now; requestAnimationFrame(f); })(); };
(async () => { const b = await chromium.launch({ channel: 'chrome' });
  for (const url of ['http://localhost:8765/finalcut/finale/', 'http://localhost:8765/finalcut/finale/?final=1']) {
    const p = await b.newPage({ viewport: { width: 960, height: 540 } }); await p.addInitScript(() => { for (const k of ['reel1', 'reel2', 'reel3', 'finale']) localStorage.setItem('finalcut-guide-' + k, '1'); window.FC_NOGUIDE = 1; }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(url); await p.waitForTimeout(1500); await p.evaluate(CHECK); await p.evaluate((d) => { window._DUR = d; }, DUR);
    const keys = ['w', 'a', 's', 'd']; const t0 = Date.now(); let deadAt = 0;
    while (Date.now() - t0 < DUR) {
      const el = Date.now() - t0; await p.evaluate((el) => { const DURq = window._DUR; const S = window.FINALE.state(), B = S.boss; window._bmax = window._bmax || B.hp; const want = el > DURq * 0.85 ? 0.03 : el > DURq * 0.6 ? 0.3 : el > DURq * 0.3 ? 0.6 : 1; if (S.php > 0 && !S.finish && B.hp > window._bmax * want) B.hp = window._bmax * want; }, el);   // push him down: later phases, the finisher
      const st = await p.evaluate(() => { const S = window.FINALE.state(); if (S.php > 35 && !S._lowered) { S.php = 35; S._lowered = 1; } return { dead: S.php <= 0, win: !!S.win }; });   // low health: lots of deaths
      if (st.dead || st.win) { if (!deadAt) deadAt = Date.now(); if (Date.now() - deadAt > 3500) { await p.keyboard.press('r'); deadAt = 0; await p.waitForTimeout(800); if (url.includes('final')) {} continue; } }
      const r = Math.random();
      if (r < 0.35) { const k = keys[Math.floor(Math.random() * 4)]; await p.keyboard.down(k); await p.waitForTimeout(150 + Math.random() * 500); await p.keyboard.up(k); }
      else if (r < 0.5) await p.keyboard.press('Shift'); else if (r < 0.6) await p.keyboard.press(' ');
      else if (r < 0.8) { await p.keyboard.down('f'); await p.waitForTimeout(200 + Math.random() * 600); await p.keyboard.up('f'); }
      else if (r < 0.9) await p.keyboard.press(String(1 + Math.floor(Math.random() * 4))); else if (r < 0.95) await p.keyboard.press('l'); else await p.waitForTimeout(400);
    }
    const res = await p.evaluate(() => ({ V: window._V, deaths: window._deaths, final: window.FINALE.state().final, phase: window._maxPh }));
    console.log('\n=== ' + url.replace('http://localhost:8765', '') + ` · ${res.deaths} deaths · highest phase ${res.phase === 4 ? 'final form' : res.phase} · page errors ${errs.length}`); errs.slice(0, 3).forEach((e) => console.log('  ERROR', e));
    for (const [k, v] of Object.entries(res.V)) console.log(`  ${k}: ${v.n} frames · e.g. ${v.ex.join(' | ')}`);
    if (!Object.keys(res.V).length) console.log('  no rule broken'); await p.close(); }
  await b.close(); })();
