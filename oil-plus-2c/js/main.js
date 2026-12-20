/* Oil Plus 2C · v3 · lógica propia de la página (el motor scrollcraft.js no se toca).
   - Links de WhatsApp armados desde <body data-wa> con el color elegido.
   - Selector de 40 colores (interacción de la v1) con la firma de esta versión:
     al elegir un color, el Scrubby pad real recorre la foto en círculos y el color
     nuevo aparece debajo y detrás del pad (fotos reales compuestas en un canvas).
   - Comparar con roble sin tratar. */
(function () {
  'use strict';

  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var WA = (document.body.getAttribute('data-wa') || '').replace(/\D/g, '');
  var WA_BASE = 'Hola, quiero consultar por Rubio Monocoat Oil Plus 2C';

  var state = { slug: 'cortado', name: 'Cortado', chosen: false };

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

  // La pasada: el Scrubby pad real (assets/img/pad.webp) entra sobre la foto, la
  // recorre en filas girando en círculos y sale por el borde. El color nuevo se
  // compone en el canvas con la huella del pad en cada posición (el frente queda
  // siempre debajo del pad); las huellas que ya quedaron atrás se abren un poco
  // con el tiempo, como el aceite que se extiende. Solo se animan transform y el
  // recorte del canvas.
  var run = null;
  var pad = new Image();
  pad.className = 'muestra__pad'; pad.alt = ''; pad.setAttribute('aria-hidden', 'true');
  pad.decoding = 'async'; pad.draggable = false;
  var padReady = reduce ? Promise.resolve() : new Promise(function (res) {
    pad.onload = function () { (pad.decode ? pad.decode() : Promise.resolve()).then(res, res); };
    pad.onerror = res;
    pad.src = 'assets/img/pad.webp';
  });
  if (!reduce) muestra.appendChild(pad);
  var PAD_AR = 389 / 700;                       // alto / ancho de la foto del pad

  function smooth(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  // Trayectoria: el centro del círculo recorre la muestra en filas (entra desde
  // afuera, ida, baja por el borde, vuelta y sale) y el pad da vueltas completas a
  // velocidad angular constante alrededor de ese centro: lazos que se superponen,
  // como encerar a mano. El centro va más rápido solo fuera de cuadro (entrada y
  // salida), con la velocidad empalmada suave.
  function makePath(w, h, pw, ph) {
    var rows = h / w > 0.45 ? 2 : 1;
    var Rc = Math.max(0.12 * w, Math.min(0.16 * w, (h / rows - ph * 0.8) / 2));
    var xo = -Rc - pw * 0.56, xa = 0.2 * w, xb = 0.8 * w;
    var ys = []; for (var i = 0; i < rows; i++) ys.push(h * (i + 0.5) / rows);
    var pts = [[xo, ys[0]], [xb, ys[0]]];
    if (rows > 1) pts.push([xb, ys[1]], [xo, ys[1]]);
    var cum = [0];
    for (i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    var L = cum[cum.length - 1];
    // perfil de velocidad del centro: x2,4 en la entrada y la salida, 1 en el medio
    var N = 400, S = [0], A = 1.4, acc = 0;
    function v(t) { return 1 + A * (1 - smooth(t / 0.16)) + A * smooth((t - 0.84) / 0.16); }
    for (i = 1; i <= N; i++) { acc += v((i - 0.5) / N); S.push(acc); }
    for (i = 0; i <= N; i++) S[i] = S[i] / acc * L;
    var vMain = L / acc * N;                          // largo por unidad de tiempo en el tramo medio
    var advance = 0.85 * 2 * Rc;                      // avance por vuelta < diámetro
    var loops = vMain / advance;
    function center(s) {
      var k = 1; while (k < cum.length - 1 && cum[k] < s) k++;
      var t = (s - cum[k - 1]) / (cum[k] - cum[k - 1] || 1);
      return [pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * t, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * t];
    }
    return {
      Rc: Rc, loops: loops,
      at: function (k, secs) {
        var f = Math.max(0, Math.min(1, k)) * N, i0 = Math.floor(f), s = S[Math.min(N, i0)] + (S[Math.min(N, i0 + 1)] - S[Math.min(N, i0)]) * (f - i0);
        var c = center(s), th = Math.PI + 2 * Math.PI * loops * k;
        return {
          x: c[0] + Rc * Math.cos(th), y: c[1] + Rc * Math.sin(th),
          a: (-2 + 5 * Math.sin(2 * Math.PI * 0.9 * secs)) * Math.PI / 180   // la mano no gira el pad: solo oscila
        };
      }
    };
  }
  function hidePad() { pad.style.opacity = '0'; }
  function finish(r) {
    if (!r || r.done) return;
    r.done = true;
    hidePad();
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
    Promise.all([load(src(slug, bestWidth())), padReady,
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
      var pw = d.w * 0.34, ph = pw * PAD_AR;          // pad ~34 % del ancho de la foto
      var path = makePath(d.w, d.h, pw, ph);
      var cssW = pw / dpr, cssH = ph / dpr;
      pad.style.width = cssW + 'px'; pad.style.height = cssH + 'px';
      // máscara aparte para darle al borde del color un fundido de pocos px (aceite, no recorte)
      var mk = r.mask || (r.mask = document.createElement('canvas'));
      mk.width = d.w; mk.height = d.h;
      var mx = mk.getContext('2d'), feather = ('filter' in ctx) ? 'blur(' + (2.5 * dpr).toFixed(1) + 'px)' : '';
      // el color nuevo recortado por las huellas va en una capa aparte: debajo se
      // dibuja el roble sin tratar, así cada pasada arranca sobre madera cruda y
      // no sobre el color anterior
      var cl = r.color || (r.color = document.createElement('canvas'));
      cl.width = d.w; cl.height = d.h;
      var cx = cl.getContext('2d');
      var PRE = crudo ? 320 : 0;                      // el color anterior se va antes de que entre el pad
      var stamps = [], GROW = 1.12;
      var DUR = 2400, FADE = 200, t0 = performance.now() + PRE, last = 0;
      var ax = pw * 0.46, ay = ph * 0.42;
      function place(p) {
        pad.style.transform = 'translate3d(' + (p.x / dpr - cssW / 2).toFixed(1) + 'px,' +
          (p.y / dpr - cssH / 2).toFixed(1) + 'px,0) rotate(' + p.a.toFixed(4) + 'rad)';
      }
      place(path.at(0, 0)); pad.style.opacity = '1';
      (function frame(now) {
        if (r.cancel) return;
        if (now < t0) {                               // vuelve al roble sin tratar
          ctx.clearRect(0, 0, d.w, d.h);
          ctx.globalAlpha = smooth(1 - (t0 - now) / PRE); drawCover(crudo, d.w, d.h); ctx.globalAlpha = 1;
          requestAnimationFrame(frame); return;
        }
        var k = Math.min(1, (now - t0) / DUR);
        var p = path.at(k, (now - t0) / 1000);
        // huellas nuevas entre la posición anterior y la actual (cada ~6 % del pad)
        var q0 = path.at(last, 0), dist = Math.hypot(p.x - q0.x, p.y - q0.y);
        var n = Math.max(1, Math.ceil(dist / (pw * 0.06)));
        for (var i = 1; i <= n; i++) {
          var kk = last + (k - last) * i / n, q = path.at(kk, kk * DUR / 1000);
          stamps.push({ x: q.x, y: q.y, a: q.a, t: now });
        }
        last = k;
        mx.clearRect(0, 0, d.w, d.h);
        mx.beginPath();
        for (var j = 0; j < stamps.length; j++) {
          var s = stamps[j], gr = 1 + (GROW - 1) * smooth((now - s.t - 160) / 400);
          var ex = ax * gr, ey = ay * gr;
          mx.moveTo(s.x + ex * Math.cos(s.a), s.y + ex * Math.sin(s.a));
          mx.ellipse(s.x, s.y, ex, ey, s.a, 0, Math.PI * 2);
        }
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
        place(p);
        if (k < 1) { requestAnimationFrame(frame); return; }
        // el pad ya salió: lo que quedó sin pasar se asienta en un fundido corto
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
    mainImg.alt = 'Muestra oficial del color ' + name + ' sobre roble';
    if (changed) pasada(slug);
    if (cierreImg) {
      cierreImg.srcset = srcset(slug); cierreImg.src = src(slug, 800);
      cierreImg.alt = 'Roble con Oil Plus 2C color ' + name;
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
