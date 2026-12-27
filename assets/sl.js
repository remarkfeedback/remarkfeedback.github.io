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
  const wipe = document.createElement('div'), film = document.createElement('video'), hole = document.createElement('i'), root = document.documentElement;
  hole.className = 'sl-hole'; hole.setAttribute('aria-hidden', 'true');
  wipe.className = 'sl-wipe'; wipe.setAttribute('aria-hidden', 'true');
  film.className = 'sl-film'; film.muted = true; film.playsInline = true; film.setAttribute('muted', ''); film.setAttribute('playsinline', ''); film.setAttribute('aria-hidden', 'true'); film.preload = 'none'; film.disableRemotePlayback = true;
  const arriving = !reduce && sessionStorage.getItem('sl-wipe') === '1';
  sessionStorage.removeItem('sl-wipe');
  if (arriving) wipe.classList.add('cover');
  root.append(wipe, hole, film);

  // The page itself is pulled into the hole. In Chrome and its relatives the picture of the page is bent, stretched
  // and wound in towards the middle, the way things fall into a black hole; other browsers shrink the page into it.
  const chromium = !!(window.chrome || (navigator.userAgentData && navigator.userAgentData.brands.some(x => /Chromium/.test(x.brand))));
  const warpOK = !reduce && chromium && window.CSS && CSS.supports('backdrop-filter', 'blur(1px)');
  let pl = null; const STAGES = 8;
  const mkPull = () => {
    if (pl) return pl;
    // one small step of the fall, as a picture: red is how far to look sideways, green how far up or down
    const N = 384, c = document.createElement('canvas'); c.width = c.height = N;
    const cx = c.getContext('2d'), im = cx.createImageData(N, N), d = im.data, f = new Float32Array(N * N * 2); let mx = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const dx = i + .5 - N / 2, dy = j + .5 - N / 2, r = Math.hypot(dx, dy);
      const fr = .30 * (1 + 1.5 * Math.exp(-r / (.11 * N))), ft = .34 * (.25 + Math.exp(-r / (.2 * N))), k = (j * N + i) * 2;
      f[k] = fr * dx - ft * dy; f[k + 1] = fr * dy + ft * dx; mx = Math.max(mx, Math.abs(f[k]), Math.abs(f[k + 1]));
    }
    for (let k = 0; k < N * N; k++) { d[k * 4] = Math.round(128 + 127 * f[k * 2] / mx); d[k * 4 + 1] = Math.round(128 + 127 * f[k * 2 + 1] / mx); d[k * 4 + 2] = 128; d[k * 4 + 3] = 255; }
    cx.putImageData(im, 0, 0);
    const ns = 'http://www.w3.org/2000/svg', el = (n, at) => { const e = document.createElementNS(ns, n); for (const k in at) e.setAttribute(k, at[k]); return e; };
    const svg = el('svg', { width: 0, height: 0, style: 'position:absolute' });
    const fl = el('filter', { id: 'sl-pull', filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB', x: 0, y: 0 });
    const img = el('feImage', { href: c.toDataURL(), preserveAspectRatio: 'none', result: 'i' });
    const mg = el('feMerge', { result: 'm' }); mg.append(el('feMergeNode', { in: 'n' }), el('feMergeNode', { in: 'i' }));
    const dms = []; for (let k = 0; k < STAGES; k++) dms.push(el('feDisplacementMap', { in: k ? 's' + (k - 1) : 'SourceGraphic', in2: 'm', xChannelSelector: 'R', yChannelSelector: 'G', scale: 0, result: 's' + k }));
    const soft = el('feGaussianBlur', { in: 's' + (STAGES - 1), stdDeviation: 0, result: 'sb' });
    // whatever falls outside the page is black, not a hole through to the page underneath
    const fin = el('feMerge', {}); fin.append(el('feMergeNode', { in: 'k' }), el('feMergeNode', { in: 'sb' }));
    fl.append(el('feFlood', { 'flood-color': 'rgb(128,128,128)', result: 'n' }), el('feFlood', { 'flood-color': '#000', result: 'k' }), img, mg, ...dms, soft, fin); svg.appendChild(fl); wipe.appendChild(svg);
    return pl = { fl, img, dms, soft, k: 2 * mx / N };
  };
  // dir 1: the page falls in. dir -1: the page comes back out.
  const pull = (dir, dur, done) => {
    const T = mkPull(), W = innerWidth, H = innerHeight, S = Math.hypot(W, H) * 1.02; let t0 = 0;
    T.fl.setAttribute('width', W); T.fl.setAttribute('height', H);
    T.img.setAttribute('x', W / 2 - S / 2); T.img.setAttribute('y', H / 2 - S / 2); T.img.setAttribute('width', S); T.img.setAttribute('height', S);
    const set = e => { T.dms.forEach(dm => dm.setAttribute('scale', T.k * S * e)); T.soft.setAttribute('stdDeviation', 2.2 * Math.min(1, e * 1.6)); };
    set(dir > 0 ? 0 : 1); wipe.classList.add('warp');
    const step = now => {
      if (!t0) t0 = now; const p = Math.min(1, (now - t0) / dur);
      set(dir > 0 ? Math.pow(p, 2.3) : Math.pow(1 - p, 2.6));
      if (p < 1) requestAnimationFrame(step); else { if (dir < 0) wipe.classList.remove('warp'); if (done) done(); }
    };
    requestAnimationFrame(step);
  };
  // Browsers that cannot bend the picture of the page (Safari, so every iPhone, and Firefox): the page comes apart instead.
  // Each piece on screen is stretched towards the hole, drawn in and swallowed, the nearest first.
  let anims = [];
  // the pieces of the page that are on screen; on the way out, loose text is cut into words so it streams in word by word
  const pieces = split => {
    const W = innerWidth, H = innerHeight, out = [], skip = /^(SCRIPT|STYLE|LINK|TEMPLATE|NOSCRIPT|BR)$/;
    const words = el => {
      for (const n of [...el.childNodes]) {
        if (n.nodeType !== 3 || !/\S/.test(n.nodeValue) || n.nodeValue.length > 420) continue;
        const f = document.createDocumentFragment();
        n.nodeValue.split(/(\s+)/).forEach(w => { if (!w) return; if (/^\s+$/.test(w)) { f.appendChild(document.createTextNode(w)); return; } const sp = document.createElement('span'); sp.style.cssText = 'display:inline-block;white-space:pre'; sp.textContent = w; f.appendChild(sp); });
        el.replaceChild(f, n);
      }
    };
    const walk = el => {
      if (out.length > 260) return;
      if (split && out.length < 200) words(el);
      for (const c of el.children) {
        if (c === wipe || c === hole || c === film || skip.test(c.tagName)) continue;
        const r = c.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) continue;
        const wordy = split && !c.children.length && !/^(A|BUTTON|INPUT|TEXTAREA|SELECT|IMG|VIDEO|CANVAS|svg)$/i.test(c.tagName) && /\S\s+\S/.test(c.textContent) && c.textContent.length < 420;
        if (wordy || (c.children.length && (r.width > W * .72 || r.height > H * .34))) walk(c); else out.push([c, r]);
      }
    };
    walk(document.body); return out;
  };
  // Browsers that cannot bend the picture of the page (Safari, so every iPhone, and Firefox): the page comes apart instead.
  // dir 1: each piece is stretched towards the hole, wound round it and swallowed, the nearest first.
  // dir -1: the pieces of the new page are thrown back out of the middle and land in their places.
  const shred = dir => {
    if (!document.body.animate) return;
    const W = innerWidth, H = innerHeight, cx = W / 2, cy = H / 2, far = Math.hypot(cx, cy);
    pieces(dir > 0).forEach(([el, r]) => {
      const x = r.left + r.width / 2, y = r.top + r.height / 2, ox = x - cx, oy = y - cy, d = Math.hypot(ox, oy), q = Math.min(1, d / far);
      const a = Math.atan2(-oy, -ox) * 180 / Math.PI, wind = (95 + 120 * (1 - q)) * Math.PI / 180;
      // where the piece is after it has fallen the fraction t of the way: closer in, and carried round the hole
      const at = (t, sx, sy) => { const k = 1 - t, th = wind * t * t, c = Math.cos(th), sn = Math.sin(th), px = cx + (ox * c - oy * sn) * k - x, py = cy + (ox * sn + oy * c) * k - y;
        return 'translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px) rotate(' + (a + th * 180 / Math.PI).toFixed(1) + 'deg) scale(' + sx + ',' + sy + ') rotate(' + (-a).toFixed(1) + 'deg)'; };
      if (getComputedStyle(el).display === 'inline') el.style.display = 'inline-block';
      const fall = [
        { transform: at(0, 1, 1), opacity: 1, easing: 'cubic-bezier(.5,0,.9,.55)' },
        { offset: .42, transform: at(.16, 1.5, .7), opacity: 1, easing: 'linear' },
        { offset: .72, transform: at(.58, 1.9, .34), opacity: 1, easing: 'linear' },
        { offset: .92, transform: at(.93, .8, .1), opacity: .9, easing: 'linear' },
        { transform: at(1, .02, .02), opacity: 0 }
      ];
      try {
        if (dir > 0) anims.push(el.animate(fall, { duration: 700 + 260 * q, delay: 140 + 640 * Math.pow(q, 1.15), fill: 'forwards' }));
        else anims.push(el.animate([
          { transform: at(1, .02, .02), opacity: 0, easing: 'cubic-bezier(.15,.6,.3,1)' },
          { offset: .35, transform: at(.6, 1.7, .4), opacity: 1, easing: 'cubic-bezier(.2,.6,.3,1)' },
          { offset: .75, transform: at(.12, 1.25, .85), opacity: 1, easing: 'ease-out' },
          { transform: at(0, 1, 1), opacity: 1 }
        ], { duration: 620 + 260 * q, delay: 60 + 380 * Math.pow(q, 1.1), fill: 'backwards' }));
      } catch (_) {}
    });
  };
  // bars that are fixed to the screen stay where they are while the page shrinks (browsers that cannot bend it)
  let pinned = [];
  const pin = () => document.querySelectorAll('.sl-nav,.m-cta').forEach(el => {
    if (getComputedStyle(el).position !== 'fixed') return; const r = el.getBoundingClientRect(); pinned.push([el, el.getAttribute('style')]);
    el.style.cssText += ';position:absolute;top:' + (scrollY + r.top) + 'px;left:' + r.left + 'px;width:' + r.width + 'px;right:auto;bottom:auto';
  });
  const centre = () => { root.style.setProperty('--sx', innerWidth / 2 + 'px'); root.style.setProperty('--sy', scrollY + innerHeight / 2 + 'px'); };

  const saver = navigator.connection && navigator.connection.saveData; let small = false;
  // the black middle of the hole, drawn solid so the page disappears into it; its size follows the film's camera
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  let born = 0;
  const holeAt = ct => {
    const p = (13 + ct * 30) / 77, age = Math.min(1, (performance.now() - born) / 1050), open = 1 - Math.pow(1 - age, 2.1);   // the film starts 13 pictures in; the hole starts as a point and swells
    const D = 52 + 1100 * Math.pow(1 - sm(0, .26, p), 3) - 7 * sm(.2, .8, p) + 1107 * Math.pow(sm(.76, .97, p), 3);
    const dispW = small ? Math.max(innerWidth, innerHeight * 9 / 16) : Math.max(innerWidth, innerHeight * 16 / 9);          // how wide the film is drawn (it covers the screen)
    const sa = 2.598 * Math.sqrt(Math.max(0, 1 - 1 / D)) / D, far = 3 * Math.hypot(innerWidth, innerHeight);
    const r = sa >= .98 ? far : Math.min(far, Math.tan(Math.asin(sa)) / Math.tan(10 * Math.PI / 180) * dispW / 2 * .985);
    hole.style.width = hole.style.height = (p < .985 ? 2 * r * open : 0) + 'px';
    film.style.transform = 'scale(' + (.04 + .96 * open).toFixed(4) + ')';      // the whole hole, light and all, grows out of a point in the page
    // space is only seen where the page has already gone: it spreads out from the hole
    const S = Math.hypot(innerWidth, innerHeight), grow = Math.min(1, (performance.now() - born) / 1500);
    const half = Math.min(innerWidth, innerHeight) / 2, lim = half + (S * 1.3 - half) * sm(.8, 1, open);          // while the film is still small its own edges must never show
    const b = Math.min(lim, r * 2.4 * open + S * .6 * Math.pow(grow, 1.6) + .22 * S * (.35 + grow)), a = Math.max(0, Math.min(b - .12 * half, r * 2.4 * open + S * .6 * Math.pow(grow, 1.6)));
    film.style.webkitMaskImage = film.style.maskImage = 'radial-gradient(circle at 50% 50%,#000 ' + a.toFixed(1) + 'px,transparent ' + b.toFixed(1) + 'px)';
  };
  const track = () => { if (!film.classList.contains('on')) return; holeAt(film.currentTime || 0); requestAnimationFrame(track); };
  if (!reduce && !saver) addEventListener('load', () => setTimeout(() => {
    film.preload = 'auto'; small = innerHeight > innerWidth; film.src = '/assets/home/singularity' + (small ? '-p' : '') + '.mp4?v=3';          // an upright film for upright screens film.load(); if (warpOK) mkPull();
  }, 400));

  // the next page is presented: it comes back out of the middle and settles
  if (arriving) addEventListener('DOMContentLoaded', () => {
    hole.classList.add('burst'); setTimeout(() => hole.classList.remove('burst'), 1000);
    if (warpOK) { mkPull(); setTimeout(() => { wipe.className = 'sl-wipe present'; pull(-1, 780, () => { wipe.className = 'sl-wipe'; }); }, 60); return; }
    requestAnimationFrame(() => requestAnimationFrame(() => { centre(); shred(-1); root.classList.add('sl-spit'); wipe.className = 'sl-wipe out'; setTimeout(() => root.classList.remove('sl-spit'), 900); }));
  });
  addEventListener('pageshow', e => { if (!e.persisted) return; wipe.className = 'sl-wipe'; film.classList.remove('on', 'lit'); hole.classList.remove('on'); try { film.pause(); } catch (_) {}
    anims.forEach(a => { try { a.cancel(); } catch (_) {} }); anims = []; root.classList.remove('sl-suck', 'sl-spit'); pinned.forEach(([el, st]) => st == null ? el.removeAttribute('style') : el.setAttribute('style', st)); pinned = []; });

  SL.go = href => {
    try { sessionStorage.setItem('sl-wipe', '1'); } catch (_) {}
    let gone = false; const leave = () => { if (gone) return; gone = true; location.href = href; };
    wipe.className = 'sl-wipe dim';
    if (!film.src) { wipe.classList.add('quick'); setTimeout(leave, 560); return; }             // no film (data saver, or it has not loaded): a plain fade
    let playing = false; film.addEventListener('playing', () => { playing = true; }, { once: true });
    film.addEventListener('ended', leave, { once: true });
    try { film.currentTime = 0; } catch (_) {}
    born = performance.now(); holeAt(0); film.classList.add('on'); const p = film.play(); if (p && p.catch) p.catch(() => {});
    hole.classList.add('on'); requestAnimationFrame(() => { film.classList.add('lit'); track(); });
    if (warpOK) pull(1, 1550); else { shred(1); centre(); pin(); root.classList.add('sl-suck'); }      // the page starts to give way the moment the dark opens
    setTimeout(() => { if (!playing) leave(); }, 1050);             // the film would not start: do not leave a black screen waiting
    setTimeout(leave, 3500);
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
