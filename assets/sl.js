/* Survive Labs motion engine: shared by every page.
   - [data-in]        adds .is-in when the element scrolls into view (highlighter, pen strokes, notes, rises)
   - [data-scene]     pinned scroll scenes: sets --p (0..1) and calls SL.on(el, fn(p)) handlers
   - [data-count]     counts a number up when it comes into view
   - links            same-site links get a blue sweep, shaped like the S in the logo, between pages
*/
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const handlers = new Map();
  const SL = window.SL = { reduce, handlers, on(el, fn) { if (!handlers.has(el)) handlers.set(el, []); handlers.get(el).push(fn); if (window.__slUpdate) window.__slUpdate(); } };

  // measure SVG strokes so they can draw themselves
  const measure = root => root.querySelectorAll('.draw path,.draw line,.draw polyline,.draw ellipse').forEach(p => {
    try { const l = p.getTotalLength(); if (l > 2) p.style.setProperty('--len', Math.ceil(l) + 1); } catch (e) {}
  });

  // reveal on scroll
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }), { threshold: .35, rootMargin: '0px 0px -8% 0px' });

  // number count-up
  const countIO = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; countIO.unobserve(e.target);
    const el = e.target, to = Number(el.dataset.count), pre = el.dataset.pre || '', suf = el.dataset.suf || '';
    if (reduce) { el.textContent = pre + to + suf; return; }
    const t0 = performance.now(), dur = 1400;
    const tick = t => { const k = Math.min(1, (t - t0) / dur), v = Math.round(to * (1 - Math.pow(1 - k, 3))); el.textContent = pre + v + suf; if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }), { threshold: .6 });

  // pinned scenes
  const scenes = [];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  SL.clamp = clamp;
  SL.seg = (p, a, b) => clamp((p - a) / (b - a)); // progress of p within [a,b]
  let ticking = false;
  const update = () => {
    ticking = false;
    const vh = innerHeight;
    for (const s of scenes) {
      const r = s.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 2) continue;
      const p = clamp(-r.top / Math.max(1, r.height - vh));
      s.style.setProperty('--p', p.toFixed(4));
      (handlers.get(s) || []).forEach(fn => fn(p, r));
    }
    // header colour follows dark sections
    const nav = document.querySelector('.sl-nav');
    if (nav) {
      const y = 40; let dark = false;
      document.querySelectorAll('[data-dark]').forEach(d => { const r = d.getBoundingClientRect(); if (r.top <= y && r.bottom >= y) dark = true; });
      nav.classList.toggle('on-dark', dark);
    }
  };
  window.__slUpdate = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };

  document.addEventListener('DOMContentLoaded', () => {
    measure(document);
    const reveal = () => document.querySelectorAll('[data-in]').forEach(el => {
      // anything already on screen when the page opens plays straight away
      if (reduce || el.getBoundingClientRect().top < innerHeight) el.classList.add('is-in'); else io.observe(el);
    });
    if (SL.introDone) SL.introDone.then(reveal); else reveal();
    document.querySelectorAll('[data-count]').forEach(el => countIO.observe(el));
    document.querySelectorAll('[data-scene]').forEach(s => scenes.push(s));
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    update();
    // run handlers once more after fonts load (sizes change)
    if (document.fonts) document.fonts.ready.then(() => { measure(document); update(); });
  });

  // ---------- page transition: the S line from the logo sweeps a blue sheet across ----------
  const wipe = document.createElement('div');
  wipe.className = 'sl-wipe'; wipe.setAttribute('aria-hidden', 'true');
  const S = x => `M${x} -2 C${x - 16} 22 ${x + 20} 38 ${x + 4} 54 S${x - 14} 84 ${x + 6} 102`;
  const band = (l, r, f) => `<path fill="${f}" d="${S(l)} L${r + 6} 102 C${r - 14} 84 ${r + 20} 70 ${r + 4} 54 S${r - 16} 22 ${r} -2 Z"/>`;
  wipe.innerHTML = `<svg viewBox="0 0 200 100" preserveAspectRatio="none"><defs><linearGradient id="slB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2F7BFF"/><stop offset=".35" stop-color="#0046FF"/><stop offset=".7" stop-color="#0030C4"/><stop offset="1" stop-color="#00126B"/></linearGradient></defs>${band(24, 176, 'url(#slB)')}<path class="ln" d="${S(30)}"/><path class="ln" d="${S(170)}"/></svg><img src="/assets/logo/mouse.webp" alt="" width="504" height="753">`;
  const arriving = !reduce && sessionStorage.getItem('sl-wipe') === '1';
  sessionStorage.removeItem('sl-wipe');
  if (arriving) wipe.classList.add('cover');
  document.documentElement.appendChild(wipe);
  if (arriving) addEventListener('DOMContentLoaded', () => requestAnimationFrame(() => requestAnimationFrame(() => {
    wipe.classList.remove('cover'); wipe.classList.add('out');
  })));
  addEventListener('pageshow', e => { if (e.persisted) wipe.className = 'sl-wipe'; });

  // ---------- opening moment, once per visit: the mouse's left button clicks and the site opens out from the click ----------
  let seen = true; try { seen = sessionStorage.getItem('sl-intro') === '1'; sessionStorage.setItem('sl-intro', '1'); } catch (e) {}
  if (!reduce && !arriving && !seen && /^\/(remark\/|themely\/|tools\/|grandope\/|doorman\/)?(index\.html)?$/.test(location.pathname)) {
    const intro = document.createElement('div'), ring = document.createElement('div');
    intro.className = 'sl-intro'; intro.setAttribute('aria-hidden', 'true'); ring.className = 'sl-ring'; ring.setAttribute('aria-hidden', 'true');
    intro.innerHTML = '<div class="ms"><img src="/assets/logo/mouse-base.webp" alt="" width="504" height="753"><img class="bt" src="/assets/logo/mouse-btn.webp" alt="" width="504" height="753"></div><b>Survive Labs</b>';
    document.documentElement.append(intro, ring);
    let done; SL.introDone = new Promise(r => done = r);
    const ms = intro.firstElementChild, pics = [...ms.children]; let ended = false, t;
    const finish = () => {
      if (ended) return; ended = true; clearTimeout(t);
      intro.classList.add('press');
      setTimeout(() => {
        const r = ms.getBoundingClientRect(), x = r.left + r.width * .26, y = r.top + r.height * .24;
        intro.style.setProperty('--x', x + 'px'); intro.style.setProperty('--y', y + 'px'); ring.style.left = x + 'px'; ring.style.top = y + 'px';
        void ring.offsetWidth; intro.classList.add('open'); ring.classList.add('open'); done();
        setTimeout(() => { intro.remove(); ring.remove(); }, 1150);
      }, 260);
    };
    Promise.race([Promise.all(pics.map(p => p.decode ? p.decode().catch(() => {}) : 0)), new Promise(r => setTimeout(r, 1500))]).then(() => { intro.classList.add('on'); if (!ended) t = setTimeout(finish, 1250); });
    intro.addEventListener('click', finish);
    addEventListener('keydown', finish, { once: true });
  }

  document.addEventListener('click', e => {
    const a = e.target.closest('a');
    if (!a || reduce || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target === '_blank' || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || /\.(pdf|xlsx|zip|png|jpg)$/i.test(url.pathname)) return;
    if (url.pathname === location.pathname && url.hash) return; // same-page anchor
    e.preventDefault();
    sessionStorage.setItem('sl-wipe', '1');
    wipe.className = 'sl-wipe in';
    setTimeout(() => { location.href = url.href; }, 620);
  });
})();
