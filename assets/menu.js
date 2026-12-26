/* Phone menu: on small screens the nav hides its extra links, so this adds a Menu button that lists every link. */
(() => {
  const nav = document.querySelector('.sl-nav nav');
  if (!nav || nav.querySelector('.sl-menu-btn')) return;
  const sections = (nav.dataset.sections || '').split(';').filter(Boolean).map(x => x.split('|'));
  const prods = [...nav.querySelectorAll('a.pl')].map(a => [a.textContent.trim(), a.getAttribute('href'), a.querySelector('.mk')]);
  const cta = nav.querySelector('a.sl-contact');
  const links = [];
  const extra = [['Guides', '/guides/'], ['Home', '/']];
  const css = document.createElement('style');
  css.textContent = `.sl-menu-btn{display:none;align-items:center;gap:9px;border:0;border-left:1px solid var(--ln);background:none;color:#fff;font:600 14.5px Archivo,system-ui,sans-serif;padding:0 18px;cursor:pointer}
.sl-menu-btn::before{content:"";width:16px;height:9px;border-top:1.5px solid;border-bottom:1.5px solid;transition:height .15s}
.sl-nav.menu-open .sl-menu-btn::before{height:0;border-bottom:0}
.sl-menu{position:absolute;top:100%;right:0;width:min(380px,100%);max-height:calc(100vh - 60px);max-height:calc(100dvh - 60px);overflow:auto;overscroll-behavior:contain;background:#0B0C0F;color:#fff;box-shadow:inset 1px 0 0 var(--ln),inset 0 -1px 0 var(--ln),0 30px 50px -20px #000c;display:none;flex-direction:column}
.sl-menu-h{margin:0;padding:18px 20px 9px;font:500 13px Archivo,system-ui,sans-serif;color:#8B909C}
.sl-menu .mk{width:20px;height:20px;margin:0;flex:none;display:block}
.sl-menu img.mk{border-radius:4px}
.sl-menu a{display:flex;align-items:center;gap:14px;min-height:52px;padding:0 20px;border-top:1px solid var(--ln);color:#fff;font:500 16.5px Archivo,system-ui,sans-serif;text-decoration:none}
.sl-menu a:hover,.sl-menu a:focus-visible{background:rgba(255,255,255,.06)}
.sl-nav.menu-open{background:#0B0C0F}
.sl-nav.menu-open .sl-menu{display:flex}
@media (max-width:1100px){.sl-menu-btn{display:flex}}
@media (max-width:480px){.sl-menu{width:100%}.sl-menu-btn{padding:0 16px;font-size:14px}}`;
  document.head.appendChild(css);
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'sl-menu-btn'; btn.textContent = 'Menu';
  btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'sl-menu');
  const bar = nav.closest('.sl-nav');
  let set = () => {};
  const panel = document.createElement('div');
  panel.className = 'sl-menu'; panel.id = 'sl-menu';
  const head = t => { const h = document.createElement('p'); h.className = 'sl-menu-h'; h.textContent = t; panel.appendChild(h); };
  const add = (t, h, mk) => { const a = document.createElement('a'); a.href = h; if (mk) { const c = mk.cloneNode(true); c.querySelectorAll('[id]').forEach(n => n.removeAttribute('id')); c.querySelectorAll('[fill^="url"]').forEach(n => n.setAttribute('fill', '#5FC9C9')); a.appendChild(c); } a.appendChild(document.createTextNode(t)); a.addEventListener('click', () => set(false)); panel.appendChild(a); };
  if (sections.length) { head('On this page'); sections.forEach(([t, h]) => add(t, h)); }
  head('Survive Labs'); prods.forEach(([t, h, mk]) => add(t, h, mk));
  extra.forEach(([t, h]) => add(t, h));
  if (cta) add(cta.textContent.trim(), cta.getAttribute('href'));
  nav.appendChild(btn); bar.appendChild(panel);
  set = open => { bar.classList.toggle('menu-open', open); btn.setAttribute('aria-expanded', String(open)); btn.textContent = open ? 'Close' : 'Menu'; };
  btn.addEventListener('click', e => { e.stopPropagation(); set(!bar.classList.contains('menu-open')); });
  document.addEventListener('click', e => { if (!bar.contains(e.target)) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
})();
