/* Survive Labs motion engine: shared by every page.
   - [data-in]        adds .is-in when the element scrolls into view (highlighter, pen strokes, notes, rises)
   - [data-scene]     pinned scroll scenes: sets --p (0..1) and calls SL.on(el, fn(p)) handlers
   - [data-count]     counts a number up when it comes into view
   - links            same-site links fade softly into the next page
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

  // ---------- page transition: the page fades to black and the next one comes up out of it; the bar stays put ----------
  // Page change: a short film of a black hole plays over the page you are leaving. The page twists and goes dark,
  // rings of light fill the screen, turn edge-on round a dark sphere, shrink to a small ring and go out; then the
  // next page comes up out of the black. All of it happens before the next page is shown.
  const wipe = document.createElement('div'), film = document.createElement('video'), root = document.documentElement;
  wipe.className = 'sl-wipe'; wipe.setAttribute('aria-hidden', 'true');
  film.className = 'sl-film'; film.muted = true; film.playsInline = true; film.setAttribute('muted', ''); film.setAttribute('playsinline', ''); film.setAttribute('aria-hidden', 'true'); film.preload = 'none'; film.disableRemotePlayback = true;
  const arriving = !reduce && sessionStorage.getItem('sl-wipe') === '1';
  sessionStorage.removeItem('sl-wipe');
  if (arriving) wipe.classList.add('cover');
  root.append(wipe, film);

  // In Chrome and its relatives the page itself is twisted as the rings arrive (other browsers go straight to the rings)
  const chromium = !!(window.chrome || (navigator.userAgentData && navigator.userAgentData.brands.some(x => /Chromium/.test(x.brand))));
  const twistOK = !reduce && chromium && window.CSS && CSS.supports('backdrop-filter', 'blur(1px)');
  let tw = null; const STAGES = 6;
  const mkTwist = () => {
    if (tw) return tw;
    // a picture of a small turn about the middle: red is how far to look sideways, green how far up or down
    const N = 384, c = document.createElement('canvas'); c.width = c.height = N;
    const cx = c.getContext('2d'), im = cx.createImageData(N, N), d = im.data, f = new Float32Array(N * N * 2); let mx = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const dx = i + .5 - N / 2, dy = j + .5 - N / 2, r = Math.hypot(dx, dy);
      let w = Math.min(1, Math.max(0, 1 - r / (N / 2))); w = w * w * (3 - 2 * w);
      const al = .56 * w, ca = Math.cos(al) - 1, sa = Math.sin(al), k = (j * N + i) * 2;
      f[k] = ca * dx - sa * dy; f[k + 1] = sa * dx + ca * dy; mx = Math.max(mx, Math.abs(f[k]), Math.abs(f[k + 1]));
    }
    for (let k = 0; k < N * N; k++) { d[k * 4] = Math.round(128 + 127 * f[k * 2] / mx); d[k * 4 + 1] = Math.round(128 + 127 * f[k * 2 + 1] / mx); d[k * 4 + 2] = 128; d[k * 4 + 3] = 255; }
    cx.putImageData(im, 0, 0);
    const ns = 'http://www.w3.org/2000/svg', el = (n, at) => { const e = document.createElementNS(ns, n); for (const k in at) e.setAttribute(k, at[k]); return e; };
    const svg = el('svg', { width: 0, height: 0, style: 'position:absolute' });
    const fl = el('filter', { id: 'sl-twist', filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB', x: 0, y: 0 });
    const img = el('feImage', { href: c.toDataURL(), preserveAspectRatio: 'none', result: 'i' });
    const mg = el('feMerge', { result: 'm' }); mg.append(el('feMergeNode', { in: 'n' }), el('feMergeNode', { in: 'i' }));
    const dms = []; for (let k = 0; k < STAGES; k++) dms.push(el('feDisplacementMap', { in: k ? 's' + (k - 1) : 'SourceGraphic', in2: 'm', xChannelSelector: 'R', yChannelSelector: 'G', scale: 0, result: 's' + k }));
    const soft = el('feGaussianBlur', { in: 's' + (STAGES - 1), stdDeviation: 0 });
    fl.append(el('feFlood', { 'flood-color': 'rgb(128,128,128)', result: 'n' }), img, mg, ...dms, soft); svg.appendChild(fl); wipe.appendChild(svg);
    return tw = { fl, img, dms, soft, k: 2 * mx / N };
  };
  const twist = () => {
    const T = mkTwist(), W = innerWidth, H = innerHeight, D = Math.hypot(W, H), dur = 700; let t0 = 0;
    T.fl.setAttribute('width', W); T.fl.setAttribute('height', H); wipe.classList.add('tw');
    const step = now => {
      if (!t0) t0 = now; const p = Math.min(1, (now - t0) / dur), e = p * p * (3 - 2 * p), S = D * (1.1 + 1.3 * p);
      T.img.setAttribute('x', W / 2 - S / 2); T.img.setAttribute('y', H / 2 - S / 2); T.img.setAttribute('width', S); T.img.setAttribute('height', S);
      T.dms.forEach(dm => dm.setAttribute('scale', T.k * S * e)); T.soft.setAttribute('stdDeviation', 1.8 * e);
      if (p < 1) requestAnimationFrame(step); else wipe.classList.remove('tw');
    };
    requestAnimationFrame(step);
  };
  const saver = navigator.connection && navigator.connection.saveData;
  if (!reduce && !saver) addEventListener('load', () => setTimeout(() => {
    film.preload = 'auto'; film.src = '/assets/home/vortex' + (Math.min(innerWidth, innerHeight) < 600 ? '-m' : '') + '.mp4'; film.load(); if (twistOK) mkTwist();
  }, 400));

  if (arriving) addEventListener('DOMContentLoaded', () => requestAnimationFrame(() => requestAnimationFrame(() => { wipe.className = 'sl-wipe out'; })));
  addEventListener('pageshow', e => { if (e.persisted) { wipe.className = 'sl-wipe'; film.classList.remove('on'); try { film.pause(); } catch (_) {} } });

  SL.go = href => {
    try { sessionStorage.setItem('sl-wipe', '1'); } catch (_) {}
    let gone = false; const leave = () => { if (gone) return; gone = true; location.href = href; };
    wipe.className = 'sl-wipe dim';
    if (!film.src) { setTimeout(leave, 560); return; }             // no film (data saver, or it has not loaded): a plain fade
    let playing = false; film.addEventListener('playing', () => { playing = true; }, { once: true });
    film.addEventListener('ended', leave, { once: true });
    try { film.currentTime = 0; } catch (_) {}
    film.classList.add('on'); const p = film.play(); if (p && p.catch) p.catch(() => {});
    if (twistOK) twist();
    setTimeout(() => { if (!playing) leave(); }, 650);             // the film would not start: do not leave a black screen waiting
    setTimeout(leave, 2600);
  };

  // ---------- opening moment, once per visit: the mouse's left button clicks and the site opens out from the click ----------
  let seen = true; try { seen = sessionStorage.getItem('sl-intro') === '1'; sessionStorage.setItem('sl-intro', '1'); } catch (e) {}
  if (!reduce && !arriving && !seen && /^\/(remark\/|themely\/|tools\/|grandope\/|doorman\/)?(index\.html)?$/.test(location.pathname)) {
    const intro = document.createElement('div'), ring = document.createElement('div');
    intro.className = 'sl-intro'; intro.setAttribute('aria-hidden', 'true'); ring.className = 'sl-ring'; ring.setAttribute('aria-hidden', 'true');
    intro.innerHTML = '<div class="ms"><img src="/assets/logo/mouse-base.webp?v=2" alt="" width="535" height="775"><img class="bt" src="/assets/logo/mouse-btn.webp?v=2" alt="" width="535" height="775"></div><b>Survive Labs</b>';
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

  // fetch the next page as soon as someone points at or touches its link, so the change has nothing to wait for
  const got = new Set();
  const early = e => {
    const a = e.target.closest && e.target.closest('a[href]'); if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.pathname === location.pathname || got.has(u.pathname) || /\.(pdf|xlsx|zip|png|jpg)$/i.test(u.pathname) || (navigator.connection && navigator.connection.saveData)) return;
    got.add(u.pathname); const l = document.createElement('link'); l.rel = 'prefetch'; l.href = u.pathname + u.search; document.head.appendChild(l);
  };
  document.addEventListener('mouseover', early, { passive: true }); document.addEventListener('touchstart', early, { passive: true });

  document.addEventListener('click', e => {
    const a = e.target.closest('a');
    if (!a || reduce || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target === '_blank' || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || /\.(pdf|xlsx|zip|png|jpg)$/i.test(url.pathname)) return;
    if (url.pathname === location.pathname && url.hash) return; // same-page anchor
    e.preventDefault();
    SL.go(url.href);
  });
})();
