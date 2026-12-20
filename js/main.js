/* Rubio Monocoat · home · lógica propia (el motor scrollcraft.js no se toca).
   - Links de WhatsApp armados desde <body data-wa>.
   - Film de marca de la portada: mudo, en loop, solo mientras se ve. Con movimiento
     reducido no se baja: queda el póster. Botón de pausa (el film dura más de 5 s).
   - Menú "Productos" del celular: se cierra al elegir, con Escape o tocando afuera. */
(function () {
  'use strict';

  var WA = (document.body.getAttribute('data-wa') || '').replace(/\D/g, '');
  var WA_MSG = 'Hola, quiero consultar por Rubio Monocoat';
  if (WA) document.querySelectorAll('[data-wa-link]').forEach(function (a) {
    a.href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(WA_MSG);
    a.target = '_blank'; a.rel = 'noopener';
  });

  // ------------------------------------------------------------- film --
  var film = document.querySelector('[data-film]');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (film && !reduce) {
    var mobile = matchMedia('(max-width: 860px)');
    var btn = document.querySelector('[data-film-toggle]');
    var label = document.querySelector('[data-film-label]');
    var paused = false, visible = false;
    var arm = function () {
      var want = mobile.matches ? film.dataset.srcM : film.dataset.src;
      if (film.dataset.armed === want) return;
      film.dataset.armed = want; film.src = want; film.preload = 'auto'; film.load();
    };
    film.addEventListener('playing', function () { film.classList.add('is-playing'); });
    var go = function () {
      if (paused || !visible) { film.pause(); return; }
      arm();
      var p = film.play();
      if (p && p.catch) p.catch(function () { film.classList.remove('is-playing'); });
    };
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; go(); }, { threshold: 0.05 })
      .observe(film.closest('section'));
    mobile.addEventListener('change', function () { delete film.dataset.armed; film.classList.remove('is-playing'); go(); });
    if (btn) {
      btn.hidden = false;
      btn.addEventListener('click', function () {
        paused = !paused;
        btn.setAttribute('aria-pressed', String(paused));
        label.textContent = paused ? 'Reproducir el video' : 'Pausar el video';
        go();
      });
    }
  }

  // ------------------------------------------------------------- menú --
  var menu = document.querySelector('.barra__menu');
  if (menu) {
    menu.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { menu.open = false; }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
    document.addEventListener('click', function (e) { if (menu.open && !menu.contains(e.target)) menu.open = false; });
  }
})();
