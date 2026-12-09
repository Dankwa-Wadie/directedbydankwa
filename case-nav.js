// Case studies: a row of section links in the top bar, with a pill that follows the section you're reading (like the homepage's).
// Labels come from the script tag: <script src="/case-nav.js" data-labels="Problem,Split,..."></script>, one per numbered <h2>.
(() => {
  const labels = (document.currentScript.dataset.labels || '').split(',');
  const hs = [...document.querySelectorAll('main h2')].filter((h) => h.querySelector('small'));
  if (!hs.length) return;
  const st = document.createElement('style');
  st.textContent = `.cnav{position:relative;display:flex;justify-content:flex-start;align-items:center;gap:2px;max-width:820px;margin:10px auto 0;overflow-x:auto;scrollbar-width:none}.cnav::-webkit-scrollbar{display:none}
.cnav a{position:relative;z-index:1;flex:none;padding:6px 12px;border-radius:999px;font-size:13px;color:var(--dim,#9b958c);text-decoration:none;white-space:nowrap;transition:color .25s}
.cnav a.on{color:#0a0908}@media (hover:hover){.cnav a:hover{color:var(--text,#ece6dc)}.cnav a.on:hover{color:#0a0908}}
.cnav .pill{position:absolute;top:0;left:0;height:100%;border-radius:999px;background:var(--text,#ece6dc);opacity:0;z-index:0;transition:transform .45s cubic-bezier(.3,1.4,.5,1),width .45s cubic-bezier(.3,1.4,.5,1),opacity .2s}
main h2[id]{scroll-margin-top:110px}@media (prefers-reduced-motion:reduce){.cnav .pill{transition:none}}`;
  document.head.append(st);
  const bar = document.createElement('div'); bar.className = 'cnav'; bar.setAttribute('aria-label', 'Sections');
  const pill = document.createElement('span'); pill.className = 'pill'; bar.append(pill);
  const links = hs.map((h, i) => {
    h.id = h.id || 's' + String(i + 1).padStart(2, '0');
    const a = document.createElement('a'); a.href = '#' + h.id;
    a.textContent = (labels[i] || h.querySelector('small').textContent.replace(/^\d+\s*·\s*/, '')).trim(); bar.append(a); return a;
  });
  document.querySelector('nav').append(bar);
  let cur = -1;
  const set = (i) => {
    if (i === cur) return; cur = i; links.forEach((a, k) => a.classList.toggle('on', k === i));
    if (i < 0) { pill.style.opacity = 0; return; }
    const a = links[i]; pill.style.opacity = 1; pill.style.width = a.offsetWidth + 'px'; pill.style.transform = `translateX(${a.offsetLeft}px)`;
    bar.scrollTo({ left: a.offsetLeft - (bar.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' });   // phones: keep the current one in view
  };
  const update = () => { const y = 140; let i = -1; hs.forEach((h, k) => { if (h.getBoundingClientRect().top < y) i = k; }); if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) i = hs.length - 1; set(i); };   // a short last section still lights up at the bottom
  addEventListener('scroll', update, { passive: true }); addEventListener('resize', () => { const i = cur; cur = -2; set(i); }); update();
})();
