/* Phone menu: on small screens the nav hides its extra links, so this adds a Menu button that lists every link. */
(() => {
  const nav = document.querySelector('.sl-nav nav');
  if (!nav || nav.querySelector('.sl-menu-btn')) return;
  const sections = (nav.dataset.sections || '').split(';').filter(Boolean).map(x => x.split('|'));
  const prods = [...nav.querySelectorAll('a.pl')].map(a => [a.textContent.trim(), a.getAttribute('href'), a.querySelector('.mk')]);
  const bar = nav.closest('.sl-nav');
  const cta = nav.querySelector('a.sl-contact');
  // Products are grouped by who they are for; names only, no product logos in the bar.
  const groups = [
    ['Online safety', [['/doorman/', 'Scam and privacy checker'], ['/privacy-sweep/', 'Paused for now']]],
    ['Education', [['/remark/', 'Feedback comments for Google Docs'], ['/themely/', 'Interviews sorted into themes']]],
    ['Business', [['/grandope/', 'Branding and websites, for new and existing businesses'], ['/landlords/', 'Dates and paperwork for landlords in England'], ['/tools/', 'Profit calculator and tracker for resellers']]]
  ];
  const byHref = {}; prods.forEach(p => { byHref[p[1]] = p; });
  const curA = nav.querySelector('a.pl[aria-current="page"]');
  const closeAll = () => nav.querySelectorAll('.sl-g.open').forEach(g => { g.classList.remove('open'); g.firstChild.setAttribute('aria-expanded', 'false'); });
  groups.forEach(([label, items]) => {
    const g = document.createElement('div'); g.className = 'sl-g';
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.setAttribute('aria-expanded', 'false');
    const d = document.createElement('div'); d.className = 'sl-drop';
    items.forEach(([h, what]) => { const p = byHref[h]; if (!p) return; const a = document.createElement('a'); a.href = h; const n = document.createElement('b'); n.textContent = p[0]; const w = document.createElement('small'); w.textContent = what; a.append(n, w); if (curA && curA.getAttribute('href') === h) { a.setAttribute('aria-current', 'page'); g.classList.add('cur'); } d.appendChild(a); });
    if (!d.children.length) return;
    b.addEventListener('click', e => { e.stopPropagation(); const o = !g.classList.contains('open'); closeAll(); g.classList.toggle('open', o); b.setAttribute('aria-expanded', String(o)); });
    g.append(b, d); nav.insertBefore(g, cta || null);
  });
  document.addEventListener('click', closeAll);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });
  bar.classList.add('grouped');
  const links = [];
  const extra = [['Guides', '/guides/'], ['Home', '/']];
  const css = document.createElement('style');
  css.textContent = `.sl-menu-btn{display:none;align-items:center;gap:9px;position:relative;border:0;background:none;color:#fff;font:600 14.5px Archivo,system-ui,sans-serif;padding:0 18px;cursor:pointer}
.sl-menu-btn::before{content:"";width:16px;height:9px;border-top:1.5px solid;border-bottom:1.5px solid;transition:height .15s}
.sl-menu-btn::after{content:"";position:absolute;left:0;top:15px;bottom:15px;width:1px;background:linear-gradient(transparent,var(--ln) 22%,var(--ln) 78%,transparent)}
.sl-nav.menu-open .sl-menu-btn::before{height:0;border-bottom:0}
.sl-menu{position:absolute;top:100%;right:0;width:min(380px,100%);display:none}
.sl-menu{--bend:;--bl:22px!important;--br:.42!important;--t1:.4!important;--t2:.5!important}
.sl-menu-in{max-height:calc(100vh - 60px);max-height:calc(100dvh - 60px);overflow:auto;overscroll-behavior:contain;border-radius:inherit;padding-bottom:8px}
.sl-menu-h{margin:0;padding:18px 20px 9px;font:500 13px Archivo,system-ui,sans-serif;color:#BCC1CC}
.sl-menu .mk{width:20px;height:20px;margin:0;flex:none;display:block}
.sl-menu img.mk{border-radius:4px}
.sl-menu a{display:flex;align-items:center;gap:14px;min-height:52px;padding:0 20px;position:relative;color:#fff;font:500 16.5px Archivo,system-ui,sans-serif;text-decoration:none}
.sl-menu a::before{content:"";position:absolute;left:20px;right:20px;top:0;height:1px;background:rgba(255,255,255,.12)}
.sl-menu a:hover,.sl-menu a:focus-visible{background:rgba(255,255,255,.06)}
.sl-nav.menu-open .sl-menu{display:block;transform-origin:85% 0;animation:sl-mn .3s cubic-bezier(.2,.9,.3,1)}
@keyframes sl-mn{from{transform:translateY(-10px)}}
@media (prefers-reduced-motion:reduce){.sl-nav.menu-open .sl-menu{animation:none}}
@media (max-width:1100px){.sl-menu-btn{display:flex}}
@media (max-width:480px){.sl-menu{width:100%}.sl-menu-btn{padding:0 16px;font-size:14px}}`;
  document.head.appendChild(css);
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'sl-menu-btn'; btn.textContent = 'Menu';
  btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'sl-menu');
  let set = () => {};
  const panel = document.createElement('div');
  panel.className = 'sl-menu'; panel.id = 'sl-menu';
  const list = document.createElement('div'); list.className = 'sl-menu-in'; panel.appendChild(list);
  const head = t => { const h = document.createElement('p'); h.className = 'sl-menu-h'; h.textContent = t; list.appendChild(h); };
  const add = (t, h, mk) => { const a = document.createElement('a'); a.href = h; if (mk) { const c = mk.cloneNode(true); c.querySelectorAll('[id]').forEach(n => n.removeAttribute('id')); c.querySelectorAll('[fill^="url"]').forEach(n => n.setAttribute('fill', '#5FC9C9')); a.appendChild(c); } a.appendChild(document.createTextNode(t)); a.addEventListener('click', () => set(false)); list.appendChild(a); };
  if (sections.length) { head('On this page'); sections.forEach(([t, h]) => add(t, h)); }
  groups.forEach(([label, items]) => { head(label); items.forEach(([h]) => { if (byHref[h]) add(byHref[h][0], h); }); }); head('Survive Labs');
  extra.forEach(([t, h]) => add(t, h));
  if (cta) add(cta.textContent.trim(), cta.getAttribute('href'));
  nav.appendChild(btn); bar.appendChild(panel);
  set = open => { bar.classList.toggle('menu-open', open); btn.setAttribute('aria-expanded', String(open)); btn.textContent = open ? 'Close' : 'Menu'; };
  btn.addEventListener('click', e => { e.stopPropagation(); set(!bar.classList.contains('menu-open')); });
  document.addEventListener('click', e => { if (!bar.contains(e.target)) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });

  // A lit lozenge rests on the current product and slides to whichever one is pointed at.
  const lens = document.createElement('i'); lens.className = 'sl-lens'; lens.setAttribute('aria-hidden', 'true'); nav.prepend(lens);
  const curG = nav.querySelector('.sl-g.cur > button'); const cur = curG || nav.querySelector('a.sl-contact[aria-current="page"]');
  const rest = a => {
    if (!a || !a.offsetWidth) { lens.style.opacity = 0; return; }
    if (lens.style.opacity !== '1') { lens.style.transition = 'opacity .2s'; }
    lens.style.width = a.offsetWidth + 'px'; lens.style.transform = `translateX(${a.getBoundingClientRect().left - nav.getBoundingClientRect().left}px)`;
    lens.offsetWidth; lens.style.transition = ''; lens.style.opacity = '1';
  };
  nav.querySelectorAll('.sl-g > button, a.sl-contact').forEach(a => { a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') rest(a); }); });
  nav.addEventListener('pointerleave', () => rest(cur));
  // The light along the rim moves as the page scrolls.
  let tick = 0;
  const light = () => { tick = 0; bar.style.setProperty('--gx', (24 + 52 * (0.5 - 0.5 * Math.cos(scrollY / 520))).toFixed(1) + '%'); };
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(light); }, { passive: true });
  // Chrome and Edge can bend what is behind the bar along its lower edge, like thick glass. Other browsers keep the plain blur.
  const bends = !!(navigator.userAgentData && navigator.userAgentData.brands.some(b => b.brand === 'Chromium'));
  const bend = () => {
    const W = bar.offsetWidth, H = bar.offsetHeight, B = 20;
    if (!W) return;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), im = x.createImageData(W, H), d = im.data;
    for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k += 4) {
      const e = H - j - .5, m = e < B ? Math.pow(1 - e / B, 2) : 0;
      d[k] = 128; d[k + 1] = 128 - 127 * m; d[k + 2] = 128; d[k + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    let s = document.getElementById('sl-bend');
    if (!s) { s = document.createElement('div'); s.id = 'sl-bend'; s.setAttribute('aria-hidden', 'true'); s.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden'; document.body.appendChild(s); }
    s.innerHTML = `<svg width="0" height="0"><filter id="sl-glass" x="0" y="0" width="${W}" height="${H}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${c.toDataURL()}" x="0" y="0" width="${W}" height="${H}" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale="58" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`;
    bar.style.setProperty('--bl', '5px'); bar.style.setProperty('--bend', 'url(#sl-glass)');
  };
  let rt;
  const fit = () => { rest(cur); if (bends) bend(); };
  fit(); if (document.fonts) document.fonts.ready.then(() => rest(cur));
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(fit, 160); });
})();
