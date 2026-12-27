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
        ], { duration: 820 + 340 * q, delay: 120 + 480 * Math.pow(q, 1.1), fill: 'backwards' }));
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
    film.preload = 'auto'; small = innerHeight > innerWidth; film.src = '/assets/home/singularity' + (small ? '-p' : '') + '.mp4?v=3'; film.load(); if (warpOK) mkPull(); packCSS();          // an upright film for upright screens
  }, 400));

  // the next page is presented: it comes back out of the middle and settles
  if (arriving) addEventListener('DOMContentLoaded', () => {
    hole.classList.add('burst'); setTimeout(() => hole.classList.remove('burst'), 1300);
    if (warpOK) { mkPull(); setTimeout(() => { wipe.className = 'sl-wipe present'; pull(-1, 1050, () => { wipe.className = 'sl-wipe'; }); }, 60); return; }
    requestAnimationFrame(() => requestAnimationFrame(() => { centre(); shred(-1); root.classList.add('sl-spit'); wipe.className = 'sl-wipe out'; setTimeout(() => root.classList.remove('sl-spit'), 1100); }));
  });
  addEventListener('pageshow', e => { if (!e.persisted) return; wipe.className = 'sl-wipe'; cv.classList.remove('on'); film.classList.remove('on', 'lit', 'feed'); hole.classList.remove('on'); try { film.pause(); } catch (_) {}
    anims.forEach(a => { try { a.cancel(); } catch (_) {} }); anims = []; root.classList.remove('sl-suck', 'sl-spit'); pinned.forEach(([el, st]) => st == null ? el.removeAttribute('style') : el.setAttribute('style', st)); pinned = []; });


  // ---------- one picture ----------
  // Where the browser allows it, the page and the hole are drawn together on one canvas, so the hole is in the page and
  // not laid over it: a picture of the page as it stands is taken, and that picture is pinched at the hole and dragged
  // down into it. If no picture can be taken, the same canvas draws the hole over the live page and the page comes apart.
  const cv = document.createElement('canvas'); cv.className = 'sl-gl'; cv.setAttribute('aria-hidden', 'true'); root.append(cv);
  let gl = null, glOK = 0, U = {}, tPage = null, tFilm = null;
  const FS = `precision highp float;
uniform sampler2D uPage,uFilm; uniform vec2 uRes,uDisp; uniform float uHas,uOpen,uR,uL,uTw,uA,uB,uGain,uDim,uS;
vec2 rot(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}
void main(){
  vec2 p=gl_FragCoord.xy-.5*uRes; p.y=-p.y; float rho=length(p); vec2 dir=rho>0.?p/rho:vec2(0.);
  vec2 q=p/uOpen, fuv=q/uDisp+.5; vec3 F=vec3(0.);
  if(fuv.x>0.&&fuv.x<1.&&fuv.y>0.&&fuv.y<1.) F=texture2D(uFilm,fuv).rgb*uGain;
  float fm=1.-smoothstep(uA,uB,length(q)), ro=uR*uOpen, shadow=1.-smoothstep(ro*.95,ro*.99,rho);
  if(uHas>.5){
    vec3 P=vec3(0.); float cov=0., th=uTw*exp(-rho/(.32*uS));
    for(int i=0;i<5;i++){ float s=rho+uL*(1.+.03*float(i)); vec2 uv=rot(dir,-th)*s/uRes+.5;
      if(uv.x>=0.&&uv.x<=1.&&uv.y>=0.&&uv.y<=1.){P+=texture2D(uPage,uv).rgb;cov+=1.;} }
    P/=5.; cov/=5.;
    P*=1.-.75*smoothstep(ro*2.8,ro,rho)*min(1.,uOpen*1.4); P*=(1.-uDim)*(1.-shadow);
    float fd=1.-smoothstep(ro*2.2+uL*.9,ro*3.4+uL*1.3,rho); vec3 Fl=clamp(F*max(fd,1.-cov),0.,1.);
    gl_FragColor=vec4(1.-(1.-P)*(1.-Fl),1.);
  } else {
    vec3 Fl=clamp(F*fm,0.,1.);
    float dark=.8*exp(-rho/(2.4*max(ro,1.)))*min(1.,uOpen*1.6);
    gl_FragColor=vec4(Fl,max(max(shadow,uDim),max(dark,max(Fl.r,max(Fl.g,Fl.b)))));
  }
}`;
  const glInit = () => {
    if (glOK) return glOK > 0;
    try {
      gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
      if (!gl) { glOK = -1; return false; }
      const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw 0; return o; };
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw 0; gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      'uPage uFilm uRes uDisp uHas uOpen uR uL uTw uA uB uGain uDim uS'.split(' ').forEach(n => U[n] = gl.getUniformLocation(pr, n));
      const tex = unit => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); return t; };
      tPage = tex(0); tFilm = tex(1); gl.uniform1i(U.uPage, 0); gl.uniform1i(U.uFilm, 1); gl.clearColor(0, 0, 0, 0);
      glOK = 1;
    } catch (_) { glOK = -1; }
    return glOK > 0;
  };

  // everything the page's own look needs, gathered once the page has loaded, so a picture of it can be taken at a click
  let cssPack = null;
  const packCSS = async () => {
    if (cssPack !== null || chromium) return; cssPack = '';
    const data = async u => { try { const b = await (await fetch(u)).blob(); if (b.size > 700000) return ''; return await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(''); fr.readAsDataURL(b); }); } catch (_) { return ''; } };
    let out = '';
    for (const sh of [...document.styleSheets]) {
      let rules; try { rules = sh.cssRules; } catch (_) { continue; }
      let txt = ''; for (const r of rules) if (r.type !== 3) txt += r.cssText + '\n';
      const urls = [...new Set([...txt.matchAll(/url\((["']?)([^"')]+)\1\)/g)].map(m => m[2]).filter(u => !/^(data:|#)/.test(u)))];
      for (const u of urls) { let abs = ''; try { abs = new URL(u, sh.href || location.href).href; } catch (_) {} txt = txt.split(u).join((abs.indexOf(location.origin) === 0 && await data(abs)) || 'data:,'); }
      out += txt;
    }
    cssPack = out + '*{animation:none!important;transition:none!important}';
  };
  // a picture of what is on screen right now, or nothing if it cannot be made quickly and properly
  const snap = () => new Promise(done => {
    if (!cssPack) return done(null);
    const to = setTimeout(() => done(null), 900), fin = c => { clearTimeout(to); done(c); };
    try {
      const W = innerWidth, H = innerHeight, d = Math.min(devicePixelRatio || 1, 2);
      const src = [...document.body.querySelectorAll('*')], body = document.body.cloneNode(true), dst = [...body.querySelectorAll('*')];
      if (src.length !== dst.length) return fin(null);
      const moving = new Set(); try { document.getAnimations().forEach(a => { const g = a.effect && a.effect.target; if (g) moving.add(g); }); } catch (_) {}
      const shot = (el, w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); c.getContext('2d').drawImage(el, 0, 0, c.width, c.height); return c.toDataURL(el.tagName === 'VIDEO' ? 'image/jpeg' : 'image/webp', .84); };
      const kill = [];
      for (let i = 0; i < src.length; i++) {
        const el = src[i], c = dst[i], tag = el.tagName;
        if (/^(SCRIPT|NOSCRIPT|IFRAME|LINK|TEMPLATE|OBJECT|EMBED|SOURCE|TRACK)$/.test(tag)) { kill.push(c); continue; }
        if (tag !== 'IMG' && tag !== 'VIDEO' && tag !== 'CANVAS' && !moving.has(el)) continue;
        const r = el.getBoundingClientRect(), vis = r.bottom > -60 && r.top < H + 60 && r.width > 0 && r.height > 0;
        if (tag === 'IMG') {
          let ok = false; if (vis && el.complete && el.naturalWidth) try { const w = Math.min(el.naturalWidth, r.width * d * 1.2); c.setAttribute('src', shot(el, w, w * el.naturalHeight / el.naturalWidth)); ok = true; } catch (_) {}
          if (!ok) c.removeAttribute('src'); c.removeAttribute('srcset'); c.removeAttribute('loading'); c.style.width = el.offsetWidth + 'px'; c.style.height = el.offsetHeight + 'px';
        } else if (tag === 'VIDEO' || tag === 'CANVAS') {
          const n = document.createElement('img'); for (const a of el.attributes) if (!/^(src|poster|controls|autoplay|loop|muted|playsinline|preload|width|height)$/.test(a.name)) n.setAttribute(a.name, a.value);
          const nw = tag === 'VIDEO' ? el.videoWidth : el.width, nh = tag === 'VIDEO' ? el.videoHeight : el.height;
          if (vis && nw && nh && (tag === 'CANVAS' || el.readyState >= 2)) try { const w = Math.min(nw, r.width * d * 1.2, 1000); n.setAttribute('src', shot(el, w, w * nh / nw)); } catch (_) {}
          const cs = getComputedStyle(el); n.style.width = el.offsetWidth + 'px'; n.style.height = el.offsetHeight + 'px'; n.style.objectFit = cs.objectFit; n.style.display = cs.display === 'inline' ? 'inline-block' : cs.display; n.style.position = cs.position;
          if (cs.position === 'absolute' || cs.position === 'fixed') { n.style.left = cs.left; n.style.top = cs.top; }
          c.replaceWith(n);
        }
        if (moving.has(el) && vis) { const cs = getComputedStyle(el); c.style.opacity = cs.opacity; c.style.transform = cs.transform; }
      }
      // what lies wholly below the screen is left out, which keeps the picture small without moving anything on screen
      const prune = (a, b, depth) => { const ak = [...a.children], bk = [...b.children]; if (ak.length !== bk.length) return;
        ak.forEach((x, i) => { const r = x.getBoundingClientRect(), pos = getComputedStyle(x).position; if (pos === 'fixed') return;
          if (r.top > H + 80 && r.height > 0) kill.push(bk[i]); else if (depth < 3 && r.bottom > H + 80 && x.children.length && bk[i].isConnected !== undefined) prune(x, bk[i], depth + 1); }); };
      prune(document.body, body, 0);
      kill.forEach(k => { try { k.remove(); } catch (_) {} });
      const wrap = document.createElement('div'), st = document.createElement('style'), scr = document.createElement('div');
      wrap.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml'); st.textContent = cssPack;
      const bg = getComputedStyle(document.body).backgroundColor, bg2 = getComputedStyle(root).backgroundColor;
      wrap.style.cssText = 'position:relative;width:' + W + 'px;height:' + H + 'px;overflow:hidden;background:' + (/rgba\(0, 0, 0, 0\)|transparent/.test(bg) ? (/rgba\(0, 0, 0, 0\)|transparent/.test(bg2) ? '#fff' : bg2) : bg);
      scr.style.cssText = 'position:absolute;left:' + (-scrollX) + 'px;top:' + (-scrollY) + 'px;width:' + root.clientWidth + 'px';
      scr.appendChild(body); wrap.append(st, scr);
      const xml = new XMLSerializer().serializeToString(wrap);
      const img = new Image(); img.onerror = () => fin(null);
      img.onload = () => requestAnimationFrame(() => { try {
        const c = document.createElement('canvas'); c.width = Math.round(W * d); c.height = Math.round(H * d); const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
        const t = document.createElement('canvas'); t.width = t.height = 24; const tx = t.getContext('2d'); tx.drawImage(c, 0, 0, 24, 24); const px = tx.getImageData(0, 0, 24, 24).data;   // throws if the browser will not let the picture be read
        let lo = 255, hi = 0; for (let i = 0; i < px.length; i += 4) { const v = (px[i] + px[i + 1] + px[i + 2]) / 3; lo = Math.min(lo, v); hi = Math.max(hi, v); }
        fin(hi - lo > 10 ? c : null);                     // a blank picture is no picture
      } catch (_) { fin(null); } });
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '"><foreignObject x="0" y="0" width="' + W + '" height="' + H + '">' + xml + '</foreignObject></svg>');
    } catch (_) { fin(null); }
  });
  SL._snap = snap;

  const glStart = () => {
    if (!glInit()) return false;
    const d = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight; cv.width = Math.round(W * d); cv.height = Math.round(H * d); gl.viewport(0, 0, cv.width, cv.height);
    let page = false, pullAt = 0, decided = false, dead = false;
    // no picture of the page: the live page is bent (Chrome) or comes apart (others) underneath the canvas
    const live = () => { if (decided) return; decided = true; setTimeout(() => { pullAt = performance.now(); wipe.className = 'sl-wipe present'; if (warpOK) pull(1, 1150); else { shred(1); centre(); pin(); root.classList.add('sl-suck'); } }, Math.max(0, born + 380 - performance.now())); };
    snap().then(c => { if (decided) return; if (!c) return live(); try { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tPage); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); page = true; decided = true; pullAt = Math.max(performance.now(), born + 380); } catch (_) { live(); } });
    setTimeout(live, 560);
    const S = Math.hypot(W, H) / 2, dispW = small ? Math.max(W, H * 9 / 16) : Math.max(W, H * 16 / 9), dispH = small ? dispW * 16 / 9 : dispW * 9 / 16;
    const draw = now => {
      if (dead || !cv.classList.contains('on')) return;
      const t = now - born, age = Math.min(1, t / 820), open = .02 + .98 * (1 - Math.pow(1 - age, 2.2)), ct = film.currentTime || 0, p = (13 + ct * 30) / 77;
      const D = 52 + 1100 * Math.pow(1 - sm(0, .26, p), 3) - 7 * sm(.2, .8, p) + 1107 * Math.pow(sm(.76, .97, p), 3), sa = 2.598 * Math.sqrt(Math.max(0, 1 - 1 / D)) / D;
      const r = p < .985 ? Math.tan(Math.asin(Math.min(.9, sa))) / Math.tan(10 * Math.PI / 180) * dispW / 2 * .985 : 0;
      const grow = Math.min(1, t / 1500), half = Math.min(W, H) / 2, lim = half + (S * 2.6 - half) * sm(.8, 1, open);
      const b = Math.min(lim, r * 2.4 * open + S * 1.2 * Math.pow(grow, 1.6) + .44 * S * (.35 + grow)), a = Math.max(0, Math.min(b - .12 * half, r * 2.4 * open + S * 1.2 * Math.pow(grow, 1.6)));
      const e = pullAt ? Math.min(1, Math.max(0, (now - pullAt) / 1050)) : 0;
      try {
        if (film.readyState >= 2) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tFilm); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, film); }
        gl.uniform2f(U.uRes, cv.width, cv.height); gl.uniform2f(U.uDisp, dispW * d, dispH * d); gl.uniform1f(U.uHas, page ? 1 : 0); gl.uniform1f(U.uOpen, open); gl.uniform1f(U.uR, r * d);
        gl.uniform1f(U.uL, S * d * (.03 * sm(0, .3, e) + 1.06 * Math.pow(e, 2.5))); gl.uniform1f(U.uTw, 1.5 * Math.pow(e, 1.5)); gl.uniform1f(U.uA, a * d); gl.uniform1f(U.uB, b * d);
        gl.uniform1f(U.uGain, .5 + .65 * sm(0, 1, age)); gl.uniform1f(U.uDim, page ? sm(.9, 1, e) : sm(.5, .95, e)); gl.uniform1f(U.uS, S * d);
        gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } catch (_) { dead = true; cv.classList.remove('on'); live(); return; }
      requestAnimationFrame(draw);
    };
    film.classList.add('feed'); cv.classList.add('on'); requestAnimationFrame(draw); return true;
  };

  SL.go = href => {
    try { sessionStorage.setItem('sl-wipe', '1'); } catch (_) {}
    let gone = false; const leave = () => { if (gone) return; gone = true; location.href = href; };
    if (!film.src) { wipe.className = 'sl-wipe dim quick'; setTimeout(leave, 560); return; }             // no film (data saver, or it has not loaded): a plain fade
    let playing = false; film.addEventListener('playing', () => { playing = true; }, { once: true });
    film.addEventListener('ended', leave, { once: true });
    try { film.currentTime = 0; film.playbackRate = 1.05; } catch (_) {}
    born = performance.now(); const p = film.play(); if (p && p.catch) p.catch(() => {});
    setTimeout(() => { if (!playing) leave(); }, 1050);             // the film would not start: do not leave a black screen waiting
    setTimeout(leave, 3500);
    if (glStart()) return;
    // no canvas to draw on: the film is laid over the page
    wipe.className = 'sl-wipe dim'; holeAt(0); film.classList.add('on');
    hole.classList.add('on'); requestAnimationFrame(() => { film.classList.add('lit'); track(); });
    if (warpOK) pull(1, 1550); else { shred(1); centre(); pin(); root.classList.add('sl-suck'); }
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
