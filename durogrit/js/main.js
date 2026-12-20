/* DuroGrit · v1 · lógica propia de la página (el motor scrollcraft.js no se toca).
   - Links de WhatsApp armados desde <body data-wa> con el color elegido.
   - Selector de 16 colores sobre pino: al elegir un color vuelve al pino sin tratar y el
     pincel real lo pinta en pasadas rectas a lo largo de la veta (fotos reales en un canvas).
   - Comparar con pino sin tratar.
   - Así se aplica: un clip por paso. Video FibreGrit a pedido. En obra: carrusel. */
(function () {
  'use strict';

  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var WA = (document.body.getAttribute('data-wa') || '').replace(/\D/g, '');
  var WA_BASE = 'Hola, quiero consultar por Rubio Monocoat DuroGrit';

  var state = { slug: 'foxy-brown', name: 'Foxy Brown', chosen: false };

  // ---------------------------------------------------------- WhatsApp --
  function waHref() {
    var msg = state.chosen ? WA_BASE + ' en color ' + state.name + '.' : WA_BASE + '.';
    return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(msg);
  }
  function syncWA() {
    if (!WA) return;
    document.querySelectorAll('[data-wa-link]').forEach(function (a) {
      a.href = waHref(); a.target = '_blank'; a.rel = 'noopener';
    });
  }
  syncWA();

  // ------------------------------------------------------------ colores --
  var muestra = document.querySelector('.muestra');
  if (!muestra) return;
  var mainImg = muestra.querySelector('.muestra__img');
  var canvas = muestra.querySelector('.muestra__pasada');
  var ctx = canvas.getContext('2d');
  var chips = Array.prototype.slice.call(document.querySelectorAll('.chip[data-color]'));
  var toggle = muestra.querySelector('.muestra__toggle');
  var cierreImg = document.querySelector('[data-color-img]');

  var src = function (slug, w) { return 'assets/colores/' + slug + '-' + w + '.webp'; };
  var srcset = function (slug) { return src(slug, 800) + ' 800w, ' + src(slug, 1600) + ' 1600w'; };
  var cache = {};
  function load(url) {
    if (!cache[url]) {
      cache[url] = new Promise(function (res, rej) {
        var i = new Image(); i.decoding = 'async';
        i.onload = function () { res(i); }; i.onerror = rej; i.src = url;
      });
    }
    return cache[url];
  }
  function bestWidth() {
    var w = muestra.clientWidth * Math.min(devicePixelRatio || 1, 2);
    return w > 900 ? 1600 : 800;
  }

  function sizeCanvas() {
    var dpr = Math.min(devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(muestra.clientWidth * dpr));
    var h = Math.max(1, Math.round(muestra.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    return { w: w, h: h };
  }
  function drawCover(img, w, h, c) {
    var s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    var dw = img.naturalWidth * s, dh = img.naturalHeight * s;
    (c || ctx).drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }

  // La pasada: el pincel real (assets/img/pincel.webp, Staalmeester plano de 50 mm,
  // foto oficial con fondo transparente) baja en pasadas rectas a lo largo de la
  // veta, de arriba abajo, una franja por vez y de izquierda a derecha, como pide la
  // ficha. El color nuevo aparece detrás de la punta de las cerdas, con el borde de
  // avance irregular de las cerdas; entre una franja y la siguiente el pincel se
  // levanta (se va y vuelve a apoyarse arriba). Solo se animan transform y opacity
  // del pincel y el recorte del canvas.
  var run = null;
  var brush = new Image();
  brush.className = 'muestra__pincel'; brush.alt = ''; brush.setAttribute('aria-hidden', 'true');
  brush.decoding = 'async'; brush.draggable = false;
  var brushReady = reduce ? Promise.resolve() : new Promise(function (res) {
    brush.onload = function () { (brush.decode ? brush.decode() : Promise.resolve()).then(res, res); };
    brush.onerror = res;
    brush.src = 'assets/img/pincel.webp';
  });
  if (!reduce) muestra.appendChild(brush);
  var BRUSH_AR = 900 / 243;                     // alto / ancho de la foto del pincel
  var BRISTLE = 0.9;                            // ancho de las cerdas / ancho de la foto

  function smooth(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function ease(x) { x = Math.max(0, Math.min(1, x)); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }
  // ruido fijo por columna: las marcas de las cerdas en el borde de avance
  function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function bristle(xi, lane) { return 0.6 * hash(xi + lane * 97) + 0.4 * hash(Math.floor(xi / 3) + lane * 31); }

  function hideBrush() { brush.style.opacity = '0'; }
  function finish(r) {
    if (!r || r.done) return;
    r.done = true;
    hideBrush();
    canvas.style.opacity = '';
    mainImg.srcset = srcset(r.slug);
    mainImg.src = src(r.slug, 800);
    var clear = function () { if (run === r || run === null || run.done) ctx.clearRect(0, 0, canvas.width, canvas.height); };
    (mainImg.decode ? mainImg.decode() : Promise.resolve()).then(clear, clear);
  }
  function pasada(slug) {
    if (run && !run.done) { run.cancel = true; finish(run); }
    var r = { slug: slug, done: false, cancel: false };
    run = r;
    Promise.all([load(src(slug, bestWidth())), brushReady,
      reduce ? null : load(src('sin-tratar', bestWidth())).catch(function () { return null; })]).then(function (res) {
      if (r.cancel) return;
      var img = res[0], crudo = res[2];
      var d = sizeCanvas();
      if (reduce) {                                   // movimiento reducido: fundido simple
        ctx.clearRect(0, 0, d.w, d.h);
        canvas.style.transition = 'none'; canvas.style.opacity = '0';
        drawCover(img, d.w, d.h);
        void canvas.offsetWidth;
        canvas.style.transition = 'opacity .35s ease'; canvas.style.opacity = '1';
        setTimeout(function () { if (!r.cancel) finish(r); }, 380);
        return;
      }
      ctx.clearRect(0, 0, d.w, d.h);
      var dpr = d.w / muestra.clientWidth;
      // franjas: el pincel cubre una por pasada, con un poco de solape (borde húmedo)
      var LANES = d.w / d.h > 1.3 ? 5 : 4;
      var laneW = d.w / LANES, over = laneW * 0.06;
      var bw = laneW * 1.02 / BRISTLE, bh = bw * BRUSH_AR;   // ancho de las cerdas ≈ franja
      var cssW = bw / dpr, cssH = bh / dpr;
      brush.style.width = cssW + 'px'; brush.style.height = cssH + 'px';
      var mk = r.mask || (r.mask = document.createElement('canvas'));
      mk.width = d.w; mk.height = d.h;
      var mx = mk.getContext('2d'), feather = ('filter' in ctx) ? 'blur(' + (1.6 * dpr).toFixed(1) + 'px)' : '';
      var cl = r.color || (r.color = document.createElement('canvas'));
      cl.width = d.w; cl.height = d.h;
      var cx = cl.getContext('2d');
      var PRE = crudo ? 320 : 0;                      // el color anterior se va antes de que entre el pincel
      var STROKE = 440, LIFT = 170, FADE = 200;
      var DUR = LANES * STROKE + (LANES - 1) * LIFT;
      var t0 = performance.now() + PRE;
      var y0 = -0.05 * d.h, y1 = d.h * 1.04;          // la punta entra desde arriba y sale por abajo
      var step = Math.max(2, Math.round(2.5 * dpr)), JIT = 0.022 * d.h;
      // estado en el tiempo t (ms desde t0): franja, avance de la punta y si está levantado
      function at(t) {
        var per = STROKE + LIFT, i = Math.min(LANES - 1, Math.floor(t / per)), u = t - i * per;
        if (u <= STROKE || i === LANES - 1) return { i: i, k: ease(Math.min(1, u / STROKE)), lift: 0 };
        return { i: i, k: 1, lift: (u - STROKE) / LIFT };
      }
      function place(x, y, a, s, o) {
        brush.style.transform = 'translate3d(' + (x / dpr - cssW / 2).toFixed(1) + 'px,' + (y / dpr - cssH).toFixed(1) +
          'px,0) rotate(' + a.toFixed(2) + 'deg) scale(' + s.toFixed(3) + ')';
        brush.style.opacity = o.toFixed(3);
      }
      function laneRect(i, front) {                   // franja pintada hasta la punta, con las cerdas en el borde
        var xa = Math.max(0, i * laneW - over), xb = Math.min(d.w, (i + 1) * laneW + over);
        mx.moveTo(xa, -2); mx.lineTo(xb, -2);
        if (front >= d.h + JIT) { mx.lineTo(xb, d.h + 2); mx.lineTo(xa, d.h + 2); mx.closePath(); return; }
        for (var x = xb; x >= xa; x -= step) {
          var e = Math.min(1, (x - xa) / (laneW * 0.12), (xb - x) / (laneW * 0.12));   // las puntas de la franja quedan un poco atrás
          mx.lineTo(x, front - JIT * (1 - bristle(Math.round(x / step), i)) - JIT * 1.4 * (1 - smooth(e)));
        }
        mx.closePath();
      }
      place((0.5) * laneW, y0, -12, 1.04, 0);
      (function frame(now) {
        if (r.cancel) return;
        if (now < t0) {                               // vuelve al pino sin tratar
          ctx.clearRect(0, 0, d.w, d.h);
          ctx.globalAlpha = smooth(1 - (t0 - now) / PRE); drawCover(crudo, d.w, d.h); ctx.globalAlpha = 1;
          requestAnimationFrame(frame); return;
        }
        var t = Math.min(DUR, now - t0), s = at(t);
        var front = y0 + (y1 - y0) * s.k;
        mx.clearRect(0, 0, d.w, d.h);
        mx.beginPath();
        for (var j = 0; j < s.i; j++) laneRect(j, d.h * 2);
        laneRect(s.i, s.lift ? d.h * 2 : front);
        mx.fillStyle = '#000'; mx.fill();
        cx.clearRect(0, 0, d.w, d.h);
        if (feather) cx.filter = feather;
        cx.drawImage(mk, 0, 0);
        if (feather) cx.filter = 'none';
        cx.globalCompositeOperation = 'source-in';
        drawCover(img, d.w, d.h, cx);
        cx.globalCompositeOperation = 'source-over';
        if (crudo) drawCover(crudo, d.w, d.h); else ctx.clearRect(0, 0, d.w, d.h);
        ctx.drawImage(cl, 0, 0);
        // el pincel: apoyado baja por la franja con un leve vaivén; levantado, se va y se vuelve a apoyar en la siguiente
        var lx = (s.i + 0.5) * laneW, sway = Math.sin(t / 90) * laneW * 0.012;
        if (!s.lift) {
          var inA = smooth(s.k / 0.08);
          place(lx + sway, front, -12 + 2 * Math.sin(t / 160), 1.04 - 0.04 * inA, s.i === 0 ? inA : Math.max(inA, 0.001));
        } else {
          var up = s.lift, nx = (s.i + 1.5) * laneW;
          if (up < 0.5) place(lx, y1, -12, 1 + 0.06 * smooth(up * 2), 1 - smooth(up * 2));
          else place(nx, y0, -12, 1.06 - 0.06 * smooth(up * 2 - 1), smooth(up * 2 - 1));
        }
        if (now - t0 < DUR) { requestAnimationFrame(frame); return; }
        // el pincel ya salió: se asienta en un fundido corto
        hideBrush();
        var f0 = now;
        (function settle(n2) {
          if (r.cancel) return;
          var a = Math.min(1, (n2 - f0) / FADE);
          ctx.globalAlpha = a * a; drawCover(img, d.w, d.h); ctx.globalAlpha = 1;
          if (a < 1) requestAnimationFrame(settle); else finish(r);
        })(f0);
      })(performance.now());
    }, function () { finish(r); });
  }

  function setColor(slug, user) {
    var chip = chips.filter(function (c) { return c.dataset.color === slug; })[0];
    if (!chip) return;
    var name = chip.textContent.trim();
    if (slug === state.slug && !user) return;
    var changed = slug !== state.slug;
    state.slug = slug; state.name = name;
    if (user) { state.chosen = true; document.body.classList.add('color-elegido'); }
    chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c === chip)); });
    document.querySelectorAll('[data-color-name]').forEach(function (n) { n.textContent = name; });
    mainImg.alt = 'Muestra oficial de DuroGrit color ' + name + ' sobre pino';
    if (changed) pasada(slug);
    if (cierreImg) {
      cierreImg.srcset = srcset(slug); cierreImg.src = src(slug, 800);
      cierreImg.alt = 'Pino con DuroGrit color ' + name;
    }
    syncWA();
  }

  // chips de color de las fichas de obra: llevan al selector con ese color elegido
  document.addEventListener('click', function (e) {
    var go = e.target.closest && e.target.closest('[data-color-go]');
    if (!go) return;
    e.preventDefault();
    var slug = go.getAttribute('data-color-go');
    var sec = document.getElementById('colores');
    sec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    if (history.replaceState) history.replaceState(null, '', '#colores');
    var done = false;
    var fire = function () { if (done) return; done = true; removeEventListener('scrollend', fire); setColor(slug, true); };
    if (reduce) fire(); else { addEventListener('scrollend', fire, { once: true }); setTimeout(fire, 1400); }
  });

  chips.forEach(function (c) {
    c.addEventListener('click', function () { setColor(c.dataset.color, true); });
    if (fine) c.addEventListener('pointerenter', function () { load(src(c.dataset.color, bestWidth())); }, { once: true });
  });

  if (toggle) toggle.addEventListener('click', function () {
    var on = toggle.getAttribute('aria-pressed') !== 'true';
    toggle.setAttribute('aria-pressed', String(on));
    muestra.classList.toggle('is-comparing', on);
  });

  addEventListener('resize', function () {
    if (!run || run.done) { canvas.width = 1; canvas.height = 1; }
  });
})();

/* Así se aplica: un clip por paso, a velocidad real. El scroll solo cambia de paso. */
(function () {
  var fig = document.querySelector('[data-pasos-clips]');
  if (!fig) return;
  var sec = fig.closest('section');
  var layers = [].slice.call(fig.querySelectorAll('.clipp'));
  var N = layers.length, cur = -1, visible = false;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mobile = matchMedia('(max-width: 860px)');

  function vid(i) { return layers[i] && layers[i].querySelector('video'); }
  function arm(i) {
    var v = vid(i); if (!v || reduced) return;
    var want = mobile.matches ? v.dataset.srcM : v.dataset.src;
    if (v.dataset.armed !== want) {
      v.dataset.armed = want; v.src = want; v.preload = 'auto';
      v.addEventListener('playing', function () { v.parentNode.classList.add('is-playing'); });
      v.load();
    }
  }
  function play(i) {
    var v = vid(i); if (!v || reduced) return;
    arm(i);
    try { v.currentTime = 0; } catch (e) {}
    var pr = v.play();
    // iOS / ahorro de datos: si rechaza play(), queda el póster del paso
    if (pr && pr.catch) pr.catch(function () { layers[i].classList.remove('is-playing'); });
  }
  function pauseAll(except) {
    layers.forEach(function (l, j) {
      var v = vid(j);
      if (j !== except && v && !v.paused) v.pause();
    });
  }
  function setStep(i) {
    if (i === cur) return;
    cur = i;
    layers.forEach(function (l, j) { l.classList.toggle('is-active', j === i); });
    pauseAll(i);
    if (visible) play(i);
    arm(i + 1);
  }
  function progress() {
    var r = sec.getBoundingClientRect();
    var travel = r.height - innerHeight;
    return travel > 0 ? Math.min(1, Math.max(0, -r.top / travel)) : 0;
  }
  var tick = false;
  function onScroll() {
    if (tick) return; tick = true;
    requestAnimationFrame(function () {
      tick = false;
      setStep(Math.min(N - 1, Math.floor(progress() * N)));
    });
  }
  new IntersectionObserver(function (es) {
    visible = es[0].isIntersecting;
    if (visible) { arm(Math.max(cur, 0)); var v = vid(cur); if (v && !reduced) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } }
    else pauseAll(-1);
  }, { rootMargin: '200px 0px' }).observe(sec);
  mobile.addEventListener('change', function () {
    layers.forEach(function (l, j) { var v = vid(j); if (v && v.dataset.armed) { delete v.dataset.armed; l.classList.remove('is-playing'); } });
    if (cur >= 0) { var c = cur; cur = -1; setStep(c); }
  });
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();
})();

/* En obra: carrusel horizontal. Flechas, teclado (← →) y swipe nativo (scroll-snap en x).
   Sin autoplay; en los extremos la flecha se deshabilita. Precarga la obra anterior y la siguiente. */
(function () {
  var car = document.querySelector('.obras__car');
  if (!car) return;
  var track = car.querySelector('.obras__stack');
  var slides = [].slice.call(track.querySelectorAll('.obra'));
  var prev = car.querySelector('.obras__nav--prev'), next = car.querySelector('.obras__nav--next');
  var live = car.querySelector('[data-obras-live]');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var N = slides.length, cur = -1;

  function warm(i) {
    var s = slides[i]; if (!s) return;
    s.querySelectorAll('img[loading="lazy"]').forEach(function (im) { im.loading = 'eager'; });
  }
  function update(i) {
    if (i === cur) return;
    cur = i;
    prev.disabled = i <= 0; next.disabled = i >= N - 1;
    slides.forEach(function (s, j) { s.setAttribute('aria-hidden', String(j !== i)); s.inert = j !== i; });
    warm(i); warm(i + 1); warm(i - 1);
    if (live) live.textContent = 'Obra ' + (i + 1) + ' de ' + N + ': ' + slides[i].querySelector('.obra__t').textContent;
  }
  function index() { return Math.max(0, Math.min(N - 1, Math.round(track.scrollLeft / track.clientWidth))); }
  function go(i) {
    i = Math.max(0, Math.min(N - 1, i));
    track.scrollTo({ left: i * track.clientWidth, behavior: reduce ? 'auto' : 'smooth' });
    update(i);
  }
  prev.addEventListener('click', function () { go(cur - 1); });
  next.addEventListener('click', function () { go(cur + 1); });
  car.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
  });
  var t = 0;
  track.addEventListener('scroll', function () {
    if (t) return;
    t = requestAnimationFrame(function () { t = 0; update(index()); });
  }, { passive: true });
  addEventListener('resize', function () { track.scrollTo({ left: cur * track.clientWidth, behavior: 'auto' }); });
  update(0);
})();

/* Tecnología FibreGrit: el video oficial (60 s, con sonido) se baja y reproduce solo a pedido. */
(function () {
  var box = document.querySelector('[data-video-pedido]');
  if (!box) return;
  var btn = box.querySelector('button'), v = box.querySelector('video');
  btn.addEventListener('click', function () {
    var m = matchMedia('(max-width: 860px)').matches;
    v.src = m ? v.dataset.srcM : v.dataset.src;
    v.controls = true; v.preload = 'auto';
    box.classList.add('is-on');
    var p = v.play(); if (p && p.catch) p.catch(function () {});
    v.focus();
  });
})();
