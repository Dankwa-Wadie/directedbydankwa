// Plays FINAL CUT straight through and checks every handover: Reel 1 -> Reel 2 -> Reel 3 -> the end page -> THE FINALE
// -> (main fight, final form) -> the end page again. Each reel is finished through its own rules (walk onto the frames and
// the projector; reach the top; close the eyes, heart last); the moves between stages use the real keys and links.
// Needs a local server on :8765 and playwright-core.   node tools/finalcut_chain.js
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core');
const BASE = 'http://localhost:8765/finalcut/', OUT = process.env.OUT || '.';
(async () => { const b = await chromium.launch({ channel: 'chrome' }); const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  await p.addInitScript(() => { for (const k of ['reel1', 'reel2', 'reel3', 'finale']) localStorage.setItem('finalcut-guide-' + k, '1'); });
  const errs = []; p.on('pageerror', (e) => errs.push(new URL(p.url()).pathname + ': ' + e.message));
  const log = (m) => console.log(m), here = () => new URL(p.url()).pathname, wait = async (fn, ms = 15000, arg) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.evaluate(fn, arg).catch(() => false)) return true; await p.waitForTimeout(100); } return false; };
  const go = async (want, ms = 15000) => { try { await p.waitForURL('**' + want, { timeout: ms }); log('  -> moved on to ' + here()); return true; } catch (e) { log('  !! expected to move on to ' + want + ', still on ' + here()); return false; } };
  const shot = (n) => p.screenshot({ path: `${OUT}/chain_${n}.jpg`, quality: 55 });

  log('REEL 1'); await p.goto(BASE); await wait(() => window.REEL && window.REEL.state().state === 'play');
  // like a player: step onto each frame only while the watcher is away from it (touching the watcher is getting caught)
  for (let i = 0; i < 3; i++) { await wait((i) => { const S = window.REEL.state(), f = S.frames[i]; return Math.hypot(S.h.x - f.x, S.h.y - f.y) > 80; }, 30000, i);
    await p.evaluate((i) => { const S = window.REEL.state(), f = S.frames[i]; S.p.x = f.x; S.p.y = f.y; }, i); await p.waitForTimeout(150); }
  await p.evaluate(() => { const S = window.REEL.state(); S.p.x = S.exit.x; S.p.y = S.exit.y; });
  log('  cleared: ' + await wait(() => window.REEL.state().state === 'clear', 4000)); await p.waitForTimeout(800); await shot('1clear'); await p.keyboard.press('Enter'); if (!await go('/finalcut/reel2/')) return b.close();

  log('REEL 2'); await wait(() => window.REEL && window.REEL.state().state === 'play');
  await p.evaluate(() => { window.REEL.state().p.y = window.REEL.TOP + 10; });
  log('  cleared: ' + await wait(() => window.REEL.state().state === 'clear', 4000)); await p.waitForTimeout(800); await shot('2clear'); await p.keyboard.press('Enter'); if (!await go('/finalcut/reel3/')) return b.close();

  log('REEL 3'); await wait(() => window.REEL && window.REEL.state().state === 'play', 20000);
  const shielded = await p.evaluate(() => { const S = window.REEL.state(), H = S.eyes.find((e) => e.k === 'heart'); window.REEL.dmg(H, 1e6); return !H.dead; });
  log('  heart shielded while other eyes are open: ' + shielded);
  await p.evaluate(() => { const S = window.REEL.state(); S.eyes.filter((e) => e.k !== 'heart').forEach((e) => window.REEL.dmg(e, 1e6)); });
  await p.waitForTimeout(300); await p.evaluate(() => { const S = window.REEL.state(); window.REEL.dmg(S.eyes.find((e) => e.k === 'heart'), 1e6); });
  log('  dying: ' + await wait(() => window.REEL.state().state === 'dying', 4000)); await shot('3dying'); if (!await go('/finalcut/end/', 12000)) return b.close();

  const replayAfterR3 = await p.evaluate(() => sessionStorage.getItem('finalcut-replay') !== null);
  log('THE END (after Reel 3)'); await p.waitForTimeout(1500); await p.keyboard.press(' ');
  log('  reel links shown: ' + await wait(() => document.getElementById('links').style.opacity == 1, 15000)); await p.waitForTimeout(1600); await shot('4end');
  await p.keyboard.press('Escape').catch(() => {}); await p.waitForTimeout(300);   // the joke video, if it opened
  if (here() !== '/finalcut/end/') { log('  !! Escape left the end page'); }
  await p.click('#links a[href="../finale/"]'); if (!await go('/finalcut/finale/')) return b.close();

  log('THE FINALE'); await wait(() => window.FINALE && window.FINALE.state().t > 4, 20000);
  await p.evaluate(() => { setInterval(() => { const S = window.FINALE.state(); if (S.php > 0 && S.php < 60) S.php = 60; }, 100);
    const key = (k) => { window.dispatchEvent(new KeyboardEvent('keydown', { key: k })); window.dispatchEvent(new KeyboardEvent('keyup', { key: k })); }; let st = -1, t0 = 0, mt = 0;
    (function f(now) { const F = window.FINALE.state().finish; if (F) { if (F.step !== st) { st = F.step; t0 = now; } if (F.step === 0 && now - t0 > 300) { key('f'); t0 = now + 1e9; } if (F.step === 1 && now - mt > 70) { key(' '); mt = now; } if (F.step === 2 && F.mk != null && now - t0 > 200 && Math.abs(F.mk - 0.5) < 0.03) { key('f'); t0 = now + 1e9; } } else st = -1; requestAnimationFrame(f); })(); });
  const kill = () => p.evaluate(() => { const S = window.FINALE.state(); if (!S.finish && !S.win && S.boss.hp > 0 && (!S.final || S.formT > 3.2)) { (S.boss.nodes || []).forEach((n) => { n.hp = 0; }); window.FINALE.hurt(99999); } });
  for (let i = 0; i < 60 && !(await p.evaluate(() => window.FINALE.state().final)); i++) { await kill(); await p.waitForTimeout(250); }
  log('  final form reached: ' + await p.evaluate(() => !!window.FINALE.state().final));
  for (let i = 0; i < 80 && !(await p.evaluate(() => !!window.FINALE.state().win)); i++) { await kill(); await p.waitForTimeout(250); }
  log('  won: ' + await p.evaluate(() => !!window.FINALE.state().win)); await p.waitForTimeout(1500); await shot('5won'); if (!await go('/finalcut/end/', 12000)) return b.close();
  log('THE END (after the finale)'); log('  Reel 3 replay skipped: ' + await p.evaluate(() => sessionStorage.getItem('finalcut-replay') === null)); await p.waitForTimeout(1500); await shot('6end');
  log('  Reel 3 replay after Reel 3 itself was kept: ' + replayAfterR3);
  log('\npage errors: ' + (errs.length ? '\n  ' + errs.slice(0, 5).join('\n  ') : 'none')); await b.close(); })();
