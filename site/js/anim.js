/* Анимации сайта (раздел 8 ТЗ): GSAP + ScrollTrigger + Lenis.
   Все волны рисует одна функция wave(t, k), все цифры THDi считает thdi(k).
   На сайт попадает js/anim.bundle.js: после правки этого файла выполнить npm run build. */
(function () {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;

/* ---------- Волна ---------- */
const wave = (t, k) => Math.sin(t) + k * (.25 * Math.sin(5 * t) + .12 * Math.sin(7 * t) + .07 * Math.sin(11 * t) + .05 * Math.sin(13 * t));
const thdi = k => k * Math.hypot(.25, .12, .07, .05) * 100;
const DIRTY = 28 / thdi(1);   /* THDi ровно 28% */
const CLEAN = .17;            /* THDi 4,9% */
const TAU = Math.PI * 2;
const ru = (n, d = 1) => n.toFixed(d).replace('.', ',');
const mix = (a, b, p) => a + (b - a) * p;
const clamp = gsap.utils.clamp(0, 1);

/* ---------- Режимы ---------- */
const RM = !root.classList.contains('anim');
const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches && !RM;
const net = navigator.connection || {};
const SAVE = !!net.saveData || /2g|3g/.test(net.effectiveType || '');
const DESK = '(min-width: 1000px)';
const isDesk = () => matchMedia(DESK).matches;
gsap.registerPlugin(ScrollTrigger);
gsap.defaults({ ease: 'power3.out', duration: .7 });
ScrollTrigger.config({ ignoreMobileResize: true });

/* ---------- Плавный скролл ---------- */
let lenis = null;
if (!RM && !matchMedia('(pointer: coarse)').matches) {
  lenis = new Lenis({ lerp: .12 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
const scrollTo = (el, done) => {
  const y = el === 0 ? 0 : Math.max(0, el.getBoundingClientRect().top + scrollY - (isDesk() ? 104 : 96));
  if (lenis) lenis.scrollTo(y, { duration: 1.2, onComplete: done });
  else { window.scrollTo({ top: y, behavior: RM ? 'auto' : 'smooth' }); if (done) setTimeout(done, RM ? 0 : 700); }
};

/* ---------- Циклы: работают, только пока элемент виден ---------- */
const io = new IntersectionObserver(es => es.forEach(e => e.target._vis.forEach(f => f(e.isIntersecting))), { rootMargin: '60px' });
const onVisible = (el, fn) => { if (!el._vis) el._vis = []; el._vis.push(fn); io.observe(el); };
const pauseHidden = (el, tl) => { tl.pause(); onVisible(el, v => v ? tl.play() : tl.pause()); return tl; };
const loops = new Set();
gsap.ticker.add(t => { if (!document.hidden) loops.forEach(f => f(t)); });
const loop = (el, draw) => onVisible(el, v => {
  if (RM) { if (v) draw(0); } else if (v) loops.add(draw); else loops.delete(draw);
});

/* ---------- Canvas ---------- */
let css = getComputedStyle(root);
const theme = {};
const readTheme = () => { css = getComputedStyle(root); theme.accent = css.getPropertyValue('--accent').trim(); theme.muted = css.getPropertyValue('--muted').trim(); };
readTheme();
const fit = c => {
  const x = c.getContext('2d');
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight;
    if (!w) return;
    c.width = Math.round(w * d); c.height = Math.round(h * d);
    x.setTransform(d, 0, 0, d, 0, 0); x.w = w; x.h = h;
    if (c._draw) c._draw(gsap.ticker.time);
  };
  new ResizeObserver(size).observe(c);        /* сработает до первой отрисовки, без лишнего пересчёта раскладки */
  return x;
};
/* f(t) — значение волны; o: color, lw, cycles, phase, amp (доля половины высоты), glow */
const plot = (x, f, o) => {
  const w = o.w || x.w, h = o.h || x.h, mid = h / 2, a = mid * (o.amp || .78), n = Math.max(48, Math.min(320, w / 1.5 | 0));
  x.beginPath();
  for (let i = 0; i <= n; i++) {
    const y = mid - f(i / n * TAU * (o.cycles || 2) + (o.phase || 0)) * a;
    i ? x.lineTo(w * i / n, y) : x.moveTo(0, y);
  }
  x.lineJoin = x.lineCap = 'round'; x.strokeStyle = o.color; x.setLineDash(o.dash || []);
  if (o.glow) { x.globalAlpha = .13; x.lineWidth = o.lw * 5; x.stroke(); x.globalAlpha = .22; x.lineWidth = o.lw * 2.6; x.stroke(); x.globalAlpha = 1; }
  x.lineWidth = o.lw; x.stroke();
};

/* ---------- «Осциллограф» в шапке ---------- */
const oscVal = $('[data-thdi]');
[$('.osc-wave'), $('.osc-strip')].forEach((c, i) => {
  const x = fit(c);
  const draw = c._draw = t => {
    x.clearRect(0, 0, x.w, x.h);
    plot(x, s => wave(s, CLEAN), { color: theme.accent, lw: 1.6, cycles: i ? Math.max(5, x.w / 60) : 2, phase: t * 3.2, amp: .72, glow: !i });
  };
  loop(c, draw);
});
oscVal.textContent = ru(thdi(CLEAN)) + '%';

/* ---------- Шапка ---------- */
ScrollTrigger.create({ start: 40, end: 'max', toggleClass: { targets: root, className: 'is-scrolled' } });

/* ---------- Пятно света на сетке ---------- */
if (FINE) {
  const spot = $('.spot'), inner = $('.spot i');
  const sx = gsap.quickTo(spot, 'x', { duration: .5 }), sy = gsap.quickTo(spot, 'y', { duration: .5 });
  /* внутренняя сетка едет обратно, поэтому её линии совпадают с фоновыми */
  const back = () => gsap.set(inner, { x: 240 - gsap.getProperty(spot, 'x'), y: 240 - gsap.getProperty(spot, 'y') });
  let last = 0;
  addEventListener('pointermove', e => {
    if (!last) gsap.to(spot, { opacity: 1, duration: .6 });
    last = gsap.ticker.time; sx(e.clientX); sy(e.clientY);
  }, { passive: true });
  gsap.ticker.add(() => { if (last && gsap.ticker.time - last < .7) back(); });
}

/* ---------- 2. Первый экран ---------- */
const hero = $('.hero'), scene = $('.scene'), video = $('.scene-video');
const links = Object.fromEntries($$('.link').map(l => [l.dataset.id, l]));
const nodes = $$('.node');
const ORDER = nodes.map(n => n.dataset.id);

/* Бегущая синусоида на экране шкафа. Координаты — кадр 1920×1080, холст начинается в (1240, 335) */
{
  const c = $('.scene-screen'), x = fit(c);
  const draw = c._draw = t => {
    const s = x.w / 115;
    x.clearRect(0, 0, x.w, x.h); x.save(); x.scale(s, s); x.translate(-1240, -335);
    x.beginPath(); x.moveTo(1259.5, 361); x.lineTo(1311.5, 388); x.lineTo(1311.5, 441); x.lineTo(1259.5, 414); x.closePath();
    x.fillStyle = '#191c17'; x.fill();
    x.strokeStyle = 'rgba(226,240,150,.75)'; x.lineWidth = 1.1; x.beginPath(); x.moveTo(1263, 366); x.lineTo(1263, 409); x.lineTo(1309, 433); x.stroke();
    x.strokeStyle = 'rgba(226,240,150,.3)'; x.lineWidth = .7; x.beginPath(); x.moveTo(1263, 388); x.lineTo(1309, 411.5); x.stroke();
    x.beginPath();
    for (let i = 0; i <= 46; i++) { const px = 1263 + i; x.lineTo(px, 388 + i * .51 - wave(i / 46 * TAU * 1.15 + t * 2.4, 0) * 15); }
    x.strokeStyle = '#E4F75A'; x.lineWidth = 1.7; x.lineJoin = 'round'; x.stroke(); x.restore();
  };
  loop(c, draw);
}

/* Световой импульс по линии от АФГ к сфере */
const pulse = (id, dur = .9) => gsap.timeline()
  .set($('.link-pulse', links[id]), { opacity: 1, strokeDashoffset: 10 })
  .to($('.link-pulse', links[id]), { strokeDashoffset: -100, duration: dur, ease: 'power1.inOut' })
  .set($('.link-pulse', links[id]), { opacity: 0 });

const heroIdle = () => {
  scene.classList.add('is-live');
  pauseHidden(scene, gsap.fromTo('.lamp-glow', { opacity: 1 }, { opacity: .7, duration: 1.5, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
  /* компьютер: импульс по всем линиям раз в ~3 с; телефон: по очереди */
  const tl = gsap.timeline({ repeat: -1, repeatDelay: isDesk() ? 1.6 : .2 });
  ORDER.forEach((id, i) => tl.add(pulse(id), isDesk() ? i * .1 : i * .75));
  pauseHidden(scene, tl);
  const cta = $('.hero-cta');
  pauseHidden(cta, gsap.timeline({ repeat: -1, repeatDelay: 7, delay: 5 })
    .fromTo(cta, { boxShadow: '0 0 0px 0px rgba(220,247,0,0)' }, { boxShadow: '0 0 34px 4px rgba(220,247,0,.55)', duration: .5, ease: 'sine.inOut', yoyo: true, repeat: 1, clearProps: 'boxShadow' }));
};

/* Видео: берём, если сеть позволяет и оно успело подготовиться; иначе — плавная смена картинок */
const videoReady = new Promise(ok => {
  if (RM || SAVE) return ok(false);
  const m = innerWidth < 768 ? '-mobile' : '';
  [['webm', 'video/webm'], ['mp4', 'video/mp4']].forEach(([e, t]) => {
    const s = document.createElement('source'); s.src = `video/hero-intro${m}.${e}`; s.type = t; video.append(s);
  });
  video.preload = 'auto'; video.load();
  video.addEventListener('canplay', () => ok(true), { once: true });
  video.lastChild.addEventListener('error', () => ok(false), { once: true });
  setTimeout(ok, 2500, false);
});

const playHero = async () => {
  const canPlay = await videoReady;
  const tl = gsap.timeline({ onComplete: heroIdle });
  const lit = $('.scene-last');
  const still = at => tl.to(lit, { keyframes: { opacity: [0, .5, .15, .7, .45, 1] }, duration: 1.8, ease: 'none' }, at);
  if (canPlay) {
    tl.call(() => {
      const p = video.play();
      video.classList.add('is-on');
      if (p) p.catch(() => gsap.to(lit, { opacity: 1, duration: 1.2 }));   /* автозапуск запрещён */
    }, null, .3);
    tl.to(lit, { opacity: 1, duration: .4, ease: 'none' }, 5.3);           /* резкий финальный кадр */
  } else still(.3);
  tl.to('.scene-screen, .lamp-glow', { opacity: 1, duration: .5 }, canPlay ? 5.4 : 1.8);

  tl.to('.afg-text', { opacity: 1, duration: .4 }, 1.3);
  ORDER.forEach((id, i) => {
    const at = 1.5 + i * .33, l = links[id];
    tl.to($$('.link-line, .link-glow', l), { strokeDashoffset: 0, duration: .25, ease: 'none', onComplete() { gsap.set(this.targets(), { strokeDasharray: 'none' }); } }, at)
      .to($('.link-dot', l), { opacity: 1, duration: .1 }, at)
      .to($('.link-end', l), { opacity: 1, duration: .15 }, at + .22)
      .fromTo($('.node-name', nodes[i]), { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .5 }, at + .25);
  });

  const g = $('.glitch');
  tl.to('.hero-slogan .ln > span', { y: 0, yPercent: 0, duration: .8, stagger: .12 }, 2.5);
  /* помеха: 3 кадра по 100 мс, затем «очистка» */
  [[14, 7, -5], [-11, -6, 6], [7, 4, -3]].forEach(([skew, r, b], i) =>
    tl.set(g, { skewX: skew, x: r, textShadow: `${r}px 0 rgba(255,45,85,.75), ${b}px 0 rgba(0,225,255,.7)` }, 2.95 + i * .1));
  tl.set(g, { skewX: 0, x: 0, textShadow: 'none' }, 3.25);

  tl.fromTo('[data-hero]', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: .7, stagger: .09, clearProps: 'transform' }, 3.5);
  tl.fromTo('.tag', { opacity: 0, y: 14, scale: .96 }, { opacity: 1, y: 0, scale: 1, duration: .5, stagger: .1 }, 4);
  const c = { p: 0 }, tT = $('[data-tag=thdi]'), tC = $('[data-tag=cos]');
  tl.to(c, {
    p: 1, duration: 1, ease: 'power2.inOut',
    onStart: () => { tT.textContent = '28%'; },
    onUpdate: () => { tT.textContent = Math.round(thdi(mix(DIRTY, CLEAN, c.p))) + '%'; tC.textContent = ru(mix(.86, .99, c.p), 2); },
    onComplete: () => { tT.textContent = '≤ 5%'; }
  }, 4.1);
  /* Открыли страницу не с начала — интро не нужно */
  if (scrollY > innerHeight * .7) { tl.progress(1); video.classList.remove('is-on'); }
  return tl;
};

/* Интерактив: наведение и клик по сферам */
const hover = (n, on) => {
  scene.classList.toggle('is-hover', on);
  n.classList.toggle('is-on', on); links[n.dataset.id].classList.toggle('is-on', on);
  if (!on) return;
  const d = $('.scene-dim').style, s = n.style;
  d.setProperty('--hx', parseFloat(s.left) + parseFloat(s.width) / 2 + '%');
  d.setProperty('--hy', parseFloat(s.top) + parseFloat(s.height) / 2 + '%');
  if (!RM) { n._p && n._p.kill(); n._p = pulse(n.dataset.id, .7).repeat(-1).repeatDelay(.25); }
};
nodes.forEach(n => {
  const off = () => { hover(n, false); if (n._p) { n._p.kill(); n._p = null; gsap.set($('.link-pulse', links[n.dataset.id]), { opacity: 0 }); } };
  if (matchMedia('(hover: hover)').matches) { n.addEventListener('pointerenter', () => hover(n, true)); n.addEventListener('pointerleave', off); }
  n.addEventListener('focus', () => n.matches(':focus-visible') && hover(n, true));
  n.addEventListener('blur', off);
});

if (FINE) {
  const px = gsap.quickTo(scene, 'x', { duration: .9 }), py = gsap.quickTo(scene, 'y', { duration: .9 });
  hero.addEventListener('pointermove', e => { px((.5 - e.clientX / innerWidth) * 16); py((.5 - e.clientY / innerHeight) * 16); }, { passive: true });
}
if (!RM) gsap.matchMedia().add(DESK, () => {
  gsap.fromTo('.stage', { yPercent: 0 }, { yPercent: 14, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
});

/* ---------- Прелоадер ---------- */
const preload = () => {
  const box = $('.preloader'), c = $('.preloader-wave'), x = fit(c), num = $('.preloader-num'), s = { k: DIRTY };
  try { sessionStorage.setItem('atom-seen', '1'); } catch (e) {}
  const draw = t => {
    x.clearRect(0, 0, x.w, x.h);
    plot(x, a => wave(a, s.k), { color: '#DCF700', lw: 2.4, cycles: 2.5, phase: t * 5, amp: .7, glow: true });
    num.textContent = Math.round(thdi(s.k)) + '%';
  };
  loops.add(draw);
  return gsap.timeline({ onComplete: () => { loops.delete(draw); box.remove(); root.classList.remove('preloading'); } })
    .to(s, { k: 0, duration: 1.05, ease: 'power2.inOut' })
    .to(c, { opacity: 0, duration: .15 }, .95)
    .fromTo('.preloader-atom', { opacity: 0, scale: .6 }, { opacity: 1, scale: 1, duration: .2, ease: 'back.out(2)' }, .95)
    .to(box, { yPercent: -100, duration: .3, ease: 'power3.in' }, 1.2)
    .call(playHero, null, 1.2);
};
if (!RM) root.classList.contains('preloading') ? preload() : playHero();

/* ==================== Блоки 3–13: после загрузки config.json ==================== */
const once = (trigger, fn, start = 'top 82%') => ScrollTrigger.create({ trigger, start, once: true, onEnter: fn });
const GRAY = 'rgba(210,202,194,.62)', LIME = '#DCF700';

/* ---------- Появления, метки, заголовки ---------- */
const reveals = () => {
  $$('[data-type]').forEach(l => {
    const txt = l.textContent;
    l.innerHTML = `<span class="sr">${txt}</span><span aria-hidden="true"></span>`;
    const out = l.lastChild, o = { n: 0 };
    once(l, () => gsap.timeline()
      .to(o, { n: txt.length, duration: txt.length * .03, ease: 'none', onUpdate: () => { out.textContent = txt.slice(0, o.n) + '_'; } })
      .to(o, { n: 4, duration: 1.6, ease: 'none', onStart: () => { o.n = 0; }, onUpdate: () => { out.textContent = txt + (o.n % 1 < .5 ? '_' : ''); }, onComplete: () => { out.textContent = txt; } }), 'top 90%');
  });
  $$('h2').forEach(h => { const s = $$('.ln > span', h); if (s.length) once(h, () => gsap.to(s, { y: 0, yPercent: 0, duration: .8, stagger: .1 }), 'top 90%'); });
  ScrollTrigger.batch('[data-rise]', {
    start: 'top 90%', once: true,
    onEnter: els => {
      gsap.fromTo(els, { opacity: 0, y: 40 }, { opacity: 1, y: 0, stagger: .1, clearProps: 'transform' });
      els.forEach((li, i) => {
        const cab = $('.model-cab', li), price = $('[data-price]', li), num = $('[data-count]', li), d = .15 + i * .12;
        if (cab) gsap.from(cab, { scale: .35, opacity: 0, duration: .8, delay: d, clearProps: 'all' });
        if (price) count(price, +price.dataset.price, d);
        if (num) count(num, +num.dataset.count, d);
        const c = $$('.corner', li);
        if (c.length) gsap.fromTo(c, { strokeDashoffset: 101 }, { strokeDashoffset: 0, duration: .9, delay: d });
      });
    }
  });
  gsap.set('.spec-table tr', { opacity: 0, y: 20 });
  ScrollTrigger.batch('.spec-table tr', { start: 'top 92%', once: true, onEnter: els => gsap.to(els, { opacity: 1, y: 0, stagger: .08, duration: .6 }) });
};
const count = (el, to, delay = 0) => {
  const o = { v: 0 }; el.textContent = '0';
  gsap.to(o, { v: to, duration: 1.4, delay, onUpdate: () => { el.textContent = Math.round(o.v).toLocaleString('ru-RU'); } });
};

/* ---------- 3. Партнёрам ---------- */
const partners = () => {
  const box = $('[data-partner]');
  const tl = gsap.timeline({ paused: true })
    .from(box, { y: 60, opacity: 0 })
    .from('.partner-bar', { scaleY: 0, duration: .9, ease: 'power2.inOut' }, .25)
    .from('.partner-img', { y: 36, opacity: 0, duration: .8 }, .4)
    .from('.chips li', { y: 16, opacity: 0, stagger: .1, duration: .5 }, .55);
  once(box, () => tl.play());
};

/* ---------- 4. Осциллограммы «до / после» ---------- */
const result = () => {
  const s = { p: RM ? 1 : 0 };
  const grid = x => {
    x.clearRect(0, 0, x.w, x.h); x.lineWidth = 1; x.strokeStyle = theme.muted; x.globalAlpha = .22; x.beginPath();
    for (let i = 1; i < 10; i++) { const a = Math.round(x.w * i / 10) + .5; x.moveTo(a, 0); x.lineTo(a, x.h); }
    for (let i = 1; i < 8; i++) { const a = Math.round(x.h * i / 8) + .5; x.moveTo(0, a); x.lineTo(x.w, a); }
    for (let i = 1; i < 50; i++) { const a = Math.round(x.w * i / 50) + .5; x.moveTo(a, x.h / 2 - 3); x.lineTo(a, x.h / 2 + 3); }
    x.stroke(); x.globalAlpha = 1;
  };
  const scope = (name, k, color, glow) => {
    const c = $(`[data-scope=${name}]`), x = fit(c);
    c._draw = t => { grid(x); plot(x, a => wave(a, k()), { color: color(), lw: 3, phase: t * 1.1, amp: .7, glow }); };
    loop(c, c._draw);
  };
  scope('before', () => DIRTY, () => theme.muted, false);
  scope('after', () => mix(DIRTY, CLEAN, s.p), () => theme.accent, true);
  if (RM) return;
  const T = $('[data-after=thdi]'), C = $('[data-after=cos]'), card = $('.scope-after');
  const show = () => {
    T.textContent = s.p < .001 ? '28%' : ru(thdi(mix(DIRTY, CLEAN, s.p))) + '%';
    C.textContent = ru(mix(.86, .99, s.p), 2); card.style.setProperty('--lit', s.p.toFixed(3));
  };
  /* Проигрывается сама, когда блок виден: прокрутку страницы не держим */
  const tl = gsap.timeline({ paused: true })
    .fromTo(s, { p: 0 }, { p: 1, duration: 2.6, ease: 'sine.inOut', onUpdate: show }, .5)
    .fromTo('.arrow-charge', { strokeDashoffset: 101 }, { strokeDashoffset: 0, duration: 2.2, ease: 'sine.inOut' }, .5)
    .fromTo('.arrow-head', { opacity: 0 }, { opacity: 1, duration: .3, ease: 'none' }, 2.5);
  show();
  once(card, () => tl.play(), isDesk() ? 'bottom 97%' : 'top 70%');
  $('[data-replay=result]').addEventListener('click', () => { s.p = 0; show(); tl.restart(); });
};

/* ---------- 6. Иконки, которые рисуются ---------- */
const icons = () => $$('[data-after-card]').forEach((card, i) => {
  const svg = $('.neon', card), num = $('.after-num', card), ps = $$('path:not(.mercury)', svg), o = { v: 0 };
  ps.forEach(p => { const l = p.getTotalLength() + 1; gsap.set(p, { strokeDasharray: l, strokeDashoffset: l }); });
  gsap.set($$('.mercury, .fill', svg), { opacity: 0 }); gsap.set($$('.bolt', svg), { fillOpacity: 0 });
  num.textContent = '00';
  const tl = gsap.timeline({ paused: true, delay: i * .15 })
    .to(ps, { strokeDashoffset: 0, duration: 1.1, stagger: .07, ease: 'power2.inOut' })
    .to(o, { v: i + 1, duration: .9, ease: 'none', onUpdate: () => { num.textContent = '0' + Math.round(o.v); } }, 0)
    .call(() => svg.classList.add('is-lit'));
  if (i === 0) tl.to($$('.mercury, .fill', svg), { opacity: 1, duration: .3 })
    .fromTo($('.mercury', svg), { scaleY: 1, svgOrigin: '159 92' }, { scaleY: .3, duration: 1.4, ease: 'power2.inOut' });
  if (i === 1) tl.to($('.bolt', svg), { fillOpacity: 1, duration: .18, repeat: 3, yoyo: true, ease: 'none' }).to($('.bolt', svg), { fill: LIME, fillOpacity: 1, duration: .25 });
  if (i === 2) $$('.bars path', svg).forEach((b, n) => tl.fromTo(b, { scaleY: 1.4 - n * .05, svgOrigin: '0 168', immediateRender: false }, { scaleY: 1, duration: .45, ease: 'power2.inOut' }, n ? '-=.2' : '>'));
  once(card, () => tl.play(), 'top 78%');
});

/* ---------- 7. Интерактивная схема ---------- */
const how = () => {
  const s = { p: RM ? 1 : 0, on: 1 }, steps = $('.steps'), li = $$('li', steps), val = $('[data-how=thdi]'), sw = $('.switch');
  const bars = $$('.spectrum i'), part = (a, b) => clamp((s.p - a) / (b - a));
  const eff = () => part(.66, .92) * s.on;
  const cv = (name, f, color, amp) => {
    const c = $(`[data-w=${name}]`), x = fit(c);
    c._draw = t => {
      x.clearRect(0, 0, x.w, x.h); x.setLineDash([]); x.strokeStyle = 'rgba(210,202,194,.25)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, x.h / 2); x.lineTo(x.w, x.h / 2); x.stroke();
      const cut = f.cut ? f.cut() : [0, 1];
      x.save(); x.beginPath(); x.rect(x.w * cut[0], 0, x.w * (cut[1] - cut[0]), x.h); x.clip();
      plot(x, f, { color: color(), lw: 2.6, phase: -t * 2.2, amp, glow: color() !== GRAY }); x.restore();
    };
    loop(c, c._draw);
  };
  const load = a => wave(a, DIRTY); load.cut = () => [1 - part(0, .22), 1];
  /* фильтр выдаёт ровно ту разницу, которой не хватает до чистого тока */
  const comp = a => -(wave(a, DIRTY) - wave(a, CLEAN)) * s.on; comp.cut = () => [0, part(.62, .85)];
  cv('load', load, () => GRAY, .68);
  cv('comp', comp, () => LIME, 1.3);
  cv('grid', a => wave(a, mix(DIRTY, CLEAN, eff())), () => eff() > .55 ? LIME : GRAY, .68);
  const FROM = [0, .32, .62], TO = [.32, .62, 1];
  let only = -1;                               /* шаг, который выбрали вручную */
  const show = () => {
    const step = only >= 0 ? only : s.p < .32 ? 0 : s.p < .62 ? 1 : 2, end = only < 0 && s.p > .97;
    li.forEach((l, i) => {
      l.classList.toggle('is-on', i === step); l.style.setProperty('--pr', end || only === i && RM ? 1 : i === step ? clamp((s.p - FROM[i]) / (TO[i] - FROM[i])) : only < 0 && i < step ? 1 : 0);
      if (i === step && !end) l.setAttribute('aria-current', 'step'); else l.removeAttribute('aria-current');
    });
    steps.classList.toggle('is-stepping', !end);
    val.textContent = ru(thdi(mix(DIRTY, CLEAN, eff()))) + '%'; val.style.color = eff() > .55 ? '' : 'inherit';
    const b = part(.33, .58); bars.forEach((e, i) => { e.style.transform = `scaleY(${clamp(b * 2.2 - i * .4)})`; });
    $$('.spectrum p, .w-comp').forEach((e, i) => { e.style.opacity = i ? part(.6, .68) : b; });
    if (RM) $$('.scheme canvas').forEach(c => c._draw(0));
  };
  show();
  const scan = RM ? null : gsap.fromTo('.scan', { scale: .3, opacity: 1 }, { scale: 1.7, opacity: 0, duration: 1.3, ease: 'power1.out', repeat: -1, paused: true });
  if (scan) gsap.set('.scan', { opacity: 0 });
  const run = () => {
    show();
    const m = s.p > .02 && s.p < .31;
    if (m && scan.paused()) scan.play();
    if (!m && !scan.paused()) { scan.pause(0); gsap.set('.scan', { opacity: 0 }); }
  };
  const power = on => { sw.setAttribute('aria-checked', on); $('b', sw).textContent = on ? 'включён' : 'выключен'; };
  /* Схема идёт сама; шаг можно выбрать кнопкой. Прокрутку страницы не держим */
  const play = (from, to, step) => {
    only = step; power(true);
    if (RM) { s.on = 1; s.p = to; show(); return; }
    s.on = 1; s.p = from;
    gsap.to(s, { p: to, duration: (to - from) * 8.5, ease: 'none', overwrite: true, onUpdate: run });
  };
  sw.addEventListener('click', () => {
    const on = sw.getAttribute('aria-checked') !== 'true';
    power(on); only = -1;
    if (RM) { s.on = +on; s.p = 1; show(); return; }
    gsap.to(s, { on: +on, p: 1, duration: .9, ease: 'power2.inOut', overwrite: true, onUpdate: run });
  });
  li.forEach((l, i) => $('button', l).addEventListener('click', () => { touched = true; play(FROM[i], TO[i] - (i < 2 ? .005 : 0), i); }));
  $('[data-replay=how]').addEventListener('click', () => play(0, 1, -1));
  let touched = false;
  if (!RM) once($('.scheme'), () => { if (!touched) play(0, 1, -1); }, isDesk() ? 'bottom 85%' : 'top 65%');
};

/* ---------- 8. Шкаф 360° ---------- */
const spin = () => {
  if (RM || SAVE) return;                       /* остаётся картинка с тремя выносками */
  const box = $('.spin'), sq = $('.spin-box'), c = $('.spin-cv'), x = c.getContext('2d'), N = 72, step = isDesk() ? 1 : 3;
  const imgs = [], s = { f: 0 };
  /* Точки на шкафу по кадрам: [кадр, x%, y%]; кадры 61–72 продолжаются в 1–8 */
  const ANCHOR = {
    panel: [[61, 50, 44], [64, 49, 44], [67, 47, 44], [70, 43, 43], [73, 42, 43], [76, 41, 43], [80, 38, 42]],
    vent: [[9, 58, 37], [10, 57, 38], [13, 52, 39], [16, 49, 38], [20, 45, 38]],
    cable: [[50, 56, 91], [52, 56, 91], [55, 51, 90], [58, 51, 90], [60, 50, 90]]
  };
  const LABEL = { panel: 50, vent: 28, cable: 84 };
  const parts = Object.keys(ANCHOR).map(k => ({ k, a: ANCHOR[k], els: $$(`[data-c=${k}]`, sq), dot: $(`.spin-dot[data-c=${k}]`), line: $(`path[data-c=${k}]`) }));
  let shown = -1, side = 0;
  new ResizeObserver(() => { side = sq.clientWidth; shown = -1; draw(); }).observe(sq);
  /* Нужный кадр ещё грузится — берём ближайший готовый */
  const nearest = n => { for (let d = 0; d <= N / 2; d += step) for (const i of [(n + d) % N, (n - d + N) % N]) if (imgs[i] && imgs[i]._ok) return i; return -1; };
  const draw = () => {
    const want = ((Math.round(s.f / step) * step) % N + N) % N, got = nearest(want), n = got < 0 ? 0 : got;
    if (n === shown) return;
    const im = imgs[n]; shown = n;
    if (im && im._ok) { x.drawImage(im, 0, 0, 900, 900); if (!c.classList.contains('is-on')) { c.classList.add('is-on'); $('.spin-img').style.opacity = 0; } }
    parts.forEach(({ a, els, dot, line, k }) => {
      let f = n + 1; if (f < a[0][0] && f + N <= a.at(-1)[0]) f += N;
      const on = f >= a[0][0] && f <= a.at(-1)[0];
      els.forEach(e => e.classList.toggle('is-off', !on));
      if (!on) return;
      let i = 1; while (i < a.length - 1 && f > a[i][0]) i++;
      const p = clamp((f - a[i - 1][0]) / (a[i][0] - a[i - 1][0])), px = mix(a[i - 1][1], a[i][1], p), py = mix(a[i - 1][2], a[i][2], p);
      dot.style.transform = `translate(${px * side / 100}px, ${py * side / 100}px)`; line.setAttribute('d', `M${px} ${py}L72 ${LABEL[k]}H92`);
    });
  };
  parts.forEach(p => { p.dot.style.left = p.dot.style.top = 0; });
  new IntersectionObserver((es, o) => {
    if (!es[0].isIntersecting) return;
    o.disconnect();
    /* Сначала каждый 12-й кадр, потом промежуточные; не больше шести сразу, чтобы прокрутка не спотыкалась */
    const all = Array.from({ length: N / step }, (_, i) => i * step), queue = [...new Set([12, 6, 3, 1].flatMap(k => all.filter(i => i % k === 0)))];
    const next = async () => {
      while (queue.length) {
        const i = queue.shift(), im = imgs[i] = new Image();
        im.fetchPriority = 'low'; im.src = `img/cabinet-360/${String(i + 1).padStart(2, '0')}.webp`;
        try { await im.decode(); im._ok = true; draw(); } catch (e) {}
      }
    };
    for (let i = 0; i < 6; i++) next();
  }, { rootMargin: '600px' }).observe(box);
  gsap.matchMedia().add(DESK, () => {
    gsap.fromTo(s, { f: 0 }, { f: N, ease: 'none', onUpdate: draw, scrollTrigger: { trigger: '.specs-in', start: 'top 55%', end: 'bottom 80%', scrub: .3 } });
  });
  if (!isDesk()) {
    let from = null, demo = null;
    once(box, () => { demo = gsap.to(s, { f: N, duration: 3.2, ease: 'power1.inOut', onUpdate: draw }); }, 'top 55%');
    sq.addEventListener('pointerdown', e => { if (demo) demo.kill(); from = { x: e.clientX, f: s.f }; });
    addEventListener('pointermove', e => { if (from) { s.f = from.f - (e.clientX - from.x) / sq.clientWidth * N * .8; draw(); } }, { passive: true });
    ['pointerup', 'pointercancel'].forEach(t => addEventListener(t, () => { from = null; }));
  }
  pauseHidden(box, gsap.fromTo('.lamp', { opacity: 1 }, { opacity: .78, duration: 1.5, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
};

/* ---------- Наклон карточек за курсором ---------- */
const tilt = () => FINE && $$('.tilt').forEach(c => {
  c.addEventListener('pointermove', e => {
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, st = c.style;
    st.setProperty('--mx', x * 100 + '%'); st.setProperty('--my', y * 100 + '%');
    st.setProperty('--ry', ((x - .5) * 8).toFixed(2) + 'deg'); st.setProperty('--rx', ((.5 - y) * 6).toFixed(2) + 'deg');
    c.classList.add('is-tilting');
  }, { passive: true });
  c.addEventListener('pointerleave', () => { c.classList.remove('is-tilting'); c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); });
});

/* ---------- 12. Форма: волна по границе поля и кнопка-осциллограмма ---------- */
const formFx = () => $$('.form').forEach(form => {
  if (RM) return;
  const c = document.createElement('canvas'); c.className = 'f-wave'; c.setAttribute('aria-hidden', 'true');
  let x = null, tw = null;
  form.addEventListener('focusin', e => {
    const f = e.target.closest('.f'); if (!f) return;
    f.append(c); c.style.top = e.target.offsetHeight - 7 + 'px';
    if (!x) x = fit(c);
    if (tw) tw.kill();
    const o = { p: -.2 };
    tw = gsap.to(o, {
      p: 1.2, duration: .9, ease: 'power1.inOut',
      onUpdate: () => {
        x.clearRect(0, 0, x.w, x.h); x.beginPath();
        for (let i = 0; i <= x.w; i += 1.5) { const d = (i / x.w - o.p) * 6; x.lineTo(i, 7 - wave(i / 9, DIRTY * (1 - clamp(o.p))) * 5 * Math.exp(-d * d)); }
        x.strokeStyle = theme.accent; x.lineWidth = 1.6; x.stroke();
      },
      onComplete: () => { x.clearRect(0, 0, x.w, x.h); c.remove(); }
    });
  });
});
const submit = btn => {
  if (RM) return { done: async () => {}, fail() {} };
  const c = $('.submit-cv', btn), x = c._x || (c._x = fit(c)), ok = $('.submit-ok', btn), s = { k: DIRTY, a: 1, w: 1 };
  const draw = t => {
    x.clearRect(0, 0, x.w, x.h); x.save(); x.translate(x.w * (1 - s.w) / 2, 0);
    plot(x, a => wave(a, s.k), { w: x.w * s.w, color: '#171216', lw: 3, cycles: 4, phase: t * 6, amp: .72 * s.a }); x.restore();
  };
  loops.add(draw); gsap.set(c, { opacity: 1 });
  const clean = gsap.to(s, { k: 0, duration: 1, ease: 'power2.inOut' });
  const stop = () => { loops.delete(draw); gsap.set(c, { opacity: 0 }); };
  return {
    async done() {
      await clean;
      await gsap.to(s, { a: 0, w: .08, duration: .3, ease: 'power2.in' });
      stop(); gsap.set(ok, { opacity: 1 });
      await gsap.fromTo($('path', ok), { strokeDashoffset: 100.5 }, { strokeDashoffset: 0, duration: .35 });
      await gsap.delayedCall(.35, () => {}); gsap.set(ok, { opacity: 0 });
    },
    fail() { clean.kill(); stop(); }
  };
};

/* ---------- 13. Подвал ---------- */
const footer = () => {
  if (RM) return;
  $$('.fact').forEach(f => f.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><path class="corner" pathLength="100" stroke-dasharray="100 200" d="M0 26V8L8 0h26"/><svg x="100%" y="100%" overflow="visible"><path class="corner" pathLength="100" stroke-dasharray="100 200" d="M0-26v18l-8 8h-26"/></svg></svg>'));
  const foot = $('.footer'), g = $('.giant');
  const follow = e => {
    const r = g.getBoundingClientRect();
    gsap.to(foot, { '--gx': (e.clientX - r.left) / r.width * 100 + '%', '--gy': (e.clientY - r.top) / r.height * 100 + '%', duration: .4, overwrite: true });
  };
  /* ПК: свет за курсором. Телефон и планшет: свет сам пробегает по буквам по кругу */
  gsap.matchMedia().add({ desk: DESK, small: 'not all and ' + DESK }, c => {
    if (c.conditions.desk && FINE) { foot.addEventListener('pointermove', follow, { passive: true }); return () => foot.removeEventListener('pointermove', follow); }
    pauseHidden(g, gsap.fromTo(foot, { '--gx': '-35%', '--gy': '50%' }, { '--gx': '135%', duration: 3.6, ease: 'sine.inOut', repeat: -1 }));
  });
};

const start = () => {
  /* порядок = порядок на странице */
  if (!RM) partners();
  result();
  if (!RM) icons();
  how(); spin(); tilt(); formFx(); footer();
  if (!RM) reveals();
  $$('.ask-ic, .map').forEach(e => onVisible(e, v => e.classList.toggle('is-vis', v)));
  $$('.nav a').forEach(a => { const s = $(a.getAttribute('href')); if (s) ScrollTrigger.create({ trigger: s, start: 'top 45%', end: 'bottom 45%', toggleClass: { targets: a, className: 'is-active' } }); });
  ScrollTrigger.refresh();
  const t = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  if (t) { const y = t.getBoundingClientRect().top + scrollY - 100; if (lenis) lenis.resize(), lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y); }
  if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());
};
(window.siteReady || Promise.resolve()).then(start);

/* Доступ для main.js: якоря, подсветка карточек, форма */
window.atomAnim = { wave, thdi, DIRTY, CLEAN, RM, scrollTo, submit, lenis };
document.dispatchEvent(new Event('atom:anim'));
})();
