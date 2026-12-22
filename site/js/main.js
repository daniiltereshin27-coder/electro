/* Данные из config.json, форма, меню, цели Метрики. Анимации — в anim.js */
(function () {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const icon = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const store = {
  get(s, k) { try { return window[s].getItem(k); } catch (e) { return null; } },
  set(s, k, v) { try { window[s].setItem(k, v); } catch (e) {} }
};

/* ---------- Метрика: включается, когда есть номер счётчика и согласие ---------- */
let metrika = null;
const goal = (name, params) => { if (window.ym && metrika) ym(metrika, 'reachGoal', name, params); };
const startMetrika = id => {
  if (!id || metrika || store.get('localStorage', 'atom-cookie') !== 'all') return;
  metrika = id;
  window.ym = window.ym || function () { (ym.a = ym.a || []).push(arguments); }; ym.l = Date.now();
  const s = document.createElement('script'); s.async = true; s.src = 'https://mc.yandex.ru/metrika/tag.js'; document.head.append(s);
  ym(id, 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true });
};
document.addEventListener('click', e => { const g = e.target.closest('[data-goal]'); if (g) goal(g.dataset.goal); });

/* ---------- UTM-метки живут до отправки заявки ---------- */
const utm = {};
new URLSearchParams(location.search).forEach((v, k) => { if (/^(utm_\w+|yclid|gclid)$/.test(k)) utm[k] = v.slice(0, 200); });
if (Object.keys(utm).length) store.set('sessionStorage', 'atom-utm', JSON.stringify(utm));

/* ---------- Меню ---------- */
const burger = $('.burger');
const menu = on => { root.classList.toggle('menu-open', on); burger.setAttribute('aria-expanded', on); };
burger.addEventListener('click', () => menu(!root.classList.contains('menu-open')));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { menu(false); burger.focus(); } });
document.addEventListener('click', e => { if (!e.target.closest('.header')) menu(false); });

/* ---------- Якоря ---------- */
const flash = el => { el.classList.remove('is-flash'); void el.offsetWidth; el.classList.add('is-flash'); setTimeout(() => el.classList.remove('is-flash'), 1500); };
const go = (id, focus) => {
  const el = id === 'top' ? 0 : document.getElementById(id);
  if (el === null) return;
  const done = () => {
    if (!el) return;
    if (el.classList.contains('sphere')) flash(el);
    if (!el.hasAttribute('tabindex')) el.tabIndex = -1;
    el.style.outline = 'none';
    if (focus) el.focus({ preventScroll: true });
  };
  if (window.atomAnim) atomAnim.scrollTo(el, done);
  else { if (el) el.scrollIntoView(); else window.scrollTo(0, 0); done(); }
};
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault(); menu(false);
  if (a.dataset.modal) { openModal(a.dataset.modal, a.dataset); return; }
  const id = a.getAttribute('href').slice(1);
  if (a.classList.contains('node')) goal('hero_sphere_click_' + a.dataset.id);
  history.pushState(null, '', id === 'top' ? location.pathname + location.search : '#' + id);
  go(id, e.detail === 0);
});

/* ---------- Вопросы ---------- */
$$('.qa button').forEach(b => b.addEventListener('click', () => {
  const on = b.closest('.qa').classList.toggle('is-open');
  b.setAttribute('aria-expanded', on);
  if (on) goal('faq_open', { question: b.textContent });
  setTimeout(() => window.ScrollTrigger && ScrollTrigger.refresh(), 500);
}));

/* ---------- Cookie ---------- */
const cookie = $('.cookie');
let cfg = {};
if (!store.get('localStorage', 'atom-cookie')) setTimeout(() => { cookie.hidden = false; }, 6500);
cookie.addEventListener('click', e => {
  const b = e.target.closest('[data-cookie]'); if (!b) return;
  store.set('localStorage', 'atom-cookie', b.dataset.cookie); cookie.hidden = true; startMetrika(cfg.metrikaId);
});

/* ---------- Данные ---------- */
const size = n => n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' МБ' : Math.max(1, Math.round(n / 1024)) + ' КБ';
const rub = n => n.toLocaleString('ru-RU');
const ext = f => f.split('.').pop();

/* Файла ещё нет на сервере — вместо битой ссылки предлагаем запросить его в заявке */
const noFile = (a, title) => {
  a.removeAttribute('download'); a.removeAttribute('data-goal'); a.href = '#request'; a.dataset.modal = 'doc'; a.dataset.title = title;
};
const renderDocs = async docs => {
  const box = $('[data-docs]'), list = (docs || []).filter(d => d.file), cat = $('.hero-btns [data-doc]');
  box.innerHTML = list.map((d, i) => `<li data-rise><article class="card tilt doc">
    <div class="cover" aria-hidden="true"><i class="cover-page"></i><div class="cover-book"><img src="img/pdf-cover-480.webp" srcset="img/pdf-cover-480.webp 480w, img/pdf-cover.webp 900w" sizes="250px" width="900" height="1200" loading="lazy" alt=""></div><span class="pdf">${esc(ext(d.file).toUpperCase())}</span></div>
    <h3>${esc(d.title)}</h3><p data-size>&nbsp;</p>
    <a class="btn btn-line" href="${esc(d.file)}" data-goal="doc_download_${i + 1}" download aria-label="Скачать: ${esc(d.title)}"><span>Скачать</span><svg class="i i-dl" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path class="arr" d="M12 3v12M7 10l5 5 5-5"/></svg></a>
  </article></li>`).join('');
  $('#docs').hidden = !list.length;
  $$('.doc .btn').forEach(b => b.addEventListener('click', () => { b.classList.remove('is-dropping'); void b.offsetWidth; b.classList.add('is-dropping'); }));
  const askCatalog = title => { noFile(cat, title); cat.firstChild.data = 'Запросить каталог '; };
  if (!list.some(d => d.file === cat.dataset.doc)) askCatalog('каталог АФГ');
  await Promise.all(list.map(async (d, i) => {
    const li = box.children[i], a = $('.btn', li), p = $('[data-size]', li), type = ext(d.file).toUpperCase();
    let n = null;
    try {
      const r = await fetch(d.file, { method: 'HEAD' });
      if (r.ok && !/text\/html/.test(r.headers.get('content-type') || '')) n = +r.headers.get('content-length') || 0;
    } catch (e) {}
    if (n !== null) { p.textContent = type + (n ? ' · ' + size(n) : ''); return; }
    p.textContent = type + ' · пришлём по запросу';
    $('span', a).textContent = 'Запросить'; a.setAttribute('aria-label', 'Запросить: ' + d.title);
    $('.i-dl', a).outerHTML = icon('chevron-right'); noFile(a, d.title);
    if (cat.dataset.doc === d.file) askCatalog(d.title);
  }));
};
const renderModels = models => {
  const list = models || [], cur = list.map(m => m.current), max = Math.max(...cur), min = Math.min(...cur);
  $('#prices').hidden = !list.length;
  $('[data-models]').innerHTML = list.map(m => `<li data-rise><article class="card tilt model" style="--s:${(.8 + .2 * (max > min ? (m.current - min) / (max - min) : 1)).toFixed(3)}">
    <div class="media dark"><div class="model-cab"><img src="img/afg-cabinet-420.webp" width="420" height="560" loading="lazy" alt=""></div></div>
    <div class="model-body"><h3>${esc(m.name)}</h3><p>Ток компенсации ${esc(m.current)}&nbsp;А</p>${m.mount ? `<p>Исполнение: ${esc(m.mount)}</p>` : ''}${m.leadTime ? `<p>Срок поставки: ${esc(m.leadTime)}</p>` : ''}
      <div class="model-row">${m.priceFrom ? `<span class="price">от <span data-price="${+m.priceFrom}">${rub(+m.priceFrom)}</span> ₽</span>` : '<span class="price is-ask">Цена по запросу</span>'}
      <a class="btn btn-line btn-sm" href="#request" data-modal="model" data-model="${esc(m.name)}" data-goal="click_model_${esc(m.id)}" aria-label="Запросить КП на ${esc(m.name)}">Запросить КП</a></div></div>
  </article></li>`).join('');
};
const renderCompany = (c, stats) => {
  if (c.name) { $('[data-company]').textContent = c.name; document.title = document.title.replace(/\| .*$/, '| ' + c.name); }
  if (c.phone) { const p = $('[data-phone]'); p.textContent = c.phone; p.href = 'tel:' + c.phone.replace(/[^\d+]/g, ''); p.hidden = false;
    const h = $('[data-call]'); h.href = p.href; delete h.dataset.modal; h.setAttribute('aria-label', 'Позвонить: ' + c.phone); }
  if (c.email) {
    const a = $('[data-engineer]');
    a.href = `mailto:${c.email}?subject=${encodeURIComponent('Вопрос инженеру по АФГ')}`; delete a.dataset.modal;
  }
  $('[data-contacts]').innerHTML = [
    ['mail', 'E-mail', c.email && `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`],
    ['map-pin', 'Адрес', c.address && esc(c.address)],
    ['clock', 'Режим работы', c.hours && esc(c.hours)]
  ].filter(r => r[2]).map(r => `<div>${icon(r[0])}<dt>${r[1]}</dt><dd>${r[2]}</dd></div>`).join('');
  $('[data-legal]').textContent = ['© 2026 ' + (c.legal || c.name || 'Sinergy Electric'), c.inn && 'ИНН ' + c.inn, c.ogrn && 'ОГРН ' + c.ogrn].filter(Boolean).join(' · ');
  /* stats: [{ "value": 10, "suffix": "+", "label": "лет на рынке" }] */
  $('[data-facts]').insertAdjacentHTML('afterbegin', stats.map(s => `<li class="card fact" data-rise><b><span data-count="${+s.value}">${rub(+s.value)}</span>${esc(s.suffix || '')}</b><span>${esc(s.label)}</span></li>`).join(''));
  /* Карта: geo = [долгота, широта]; без координат ищем по адресу */
  if (!c.address && !c.geo) return;
  const m = $('[data-map]'); m.hidden = false; if (!c.geo) $('.pin', m).remove();
  new IntersectionObserver((es, o) => {
    if (!es[0].isIntersecting) return;
    o.disconnect();
    const f = document.createElement('iframe'); f.title = 'Офис на карте'; f.loading = 'lazy';
    f.src = 'https://yandex.ru/map-widget/v1/?z=16&' + (c.geo ? 'll=' + c.geo.join('%2C') : 'text=' + encodeURIComponent(c.address)); m.prepend(f);
  }, { rootMargin: '200px' }).observe(m);
};
const jsonLd = (c, models) => {
  const base = location.origin + location.pathname, img = new URL('img/afg-cabinet.webp', location.href).href;
  const org = { '@type': 'Organization', name: c.name || 'Sinergy Electric', url: base, legalName: c.legal || undefined, telephone: c.phone || undefined, email: c.email || undefined, address: c.address || undefined, taxID: c.inn || undefined };
  const goods = models.filter(m => m.priceFrom).map(m => ({
    '@type': 'Product', name: `Активный фильтр гармоник ${m.name}`, image: img, description: `Ток компенсации ${m.current} А, сеть 380 В`,
    offers: { '@type': 'Offer', price: m.priceFrom, priceCurrency: 'RUB', url: base + '#prices' }
  }));
  const s = document.createElement('script'); s.type = 'application/ld+json';
  s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': [org, ...goods] }); document.head.append(s);
};
/* anim.js ждёт этот промис: карточки должны быть в разметке до расчёта триггеров */
window.siteReady = fetch('data/config.json')
  .then(r => r.ok ? r.json() : Promise.reject(r.status))
  .catch(e => { console.error('config.json не загружен (сайт нужно открывать через сервер):', e); return {}; })
  .then(c => {
    cfg = c;
    renderModels(c.models); renderDocs(c.docs); renderCompany(c.company || {}, c.stats || []); jsonLd(c.company || {}, c.models || []); startMetrika(c.metrikaId);
  });

/* ---------- Формы: блок «Заявка» и всплывающее окно работают на одном коде ---------- */
const digits = v => v.replace(/\D/g, '');
const mask = v => {
  let d = digits(v); if (!d) return '';
  if (/^[78]/.test(d)) d = d.slice(1);
  d = d.slice(0, 10);
  return '+7' + (d ? ' (' + d.slice(0, 3) : ' ') + (d.length > 3 ? ') ' + d.slice(3, 6) : '') + (d.length > 6 ? '-' + d.slice(6, 8) : '') + (d.length > 8 ? '-' + d.slice(8) : '');
};
const EXT = ['pdf', 'jpg', 'jpeg', 'png', 'xlsx', 'dwg'], MAX = 20 * 1048576;
const rules = {
  name: v => v.trim() ? '' : 'Укажите имя',
  company: v => v.trim() ? '' : 'Укажите компанию',
  phone: v => digits(v).length === 11 ? '' : 'Введите номер полностью: +7 и 10 цифр',
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Проверьте адрес: нужен вид name@company.ru'
};
const setup = form => {
const F = form.elements, phone = F.phone;
const setModel = name => { F.model.value = name || ''; $('.form-model b', form).textContent = name || ''; $('.form-model', form).hidden = !name; };
$('.form-model button', form).addEventListener('click', () => { setModel(''); (F.name || F.agree).focus(); });
phone.addEventListener('input', e => {
  const del = /^delete/.test(e.inputType || ''), pos = phone.selectionStart, end = pos === phone.value.length;
  if (del && digits(phone.value).length <= 1) { phone.value = ''; return; }
  if (del && end) { phone.value = mask(phone.value).replace(/[\s()-]+$/, ''); return; }
  const left = digits(phone.value.slice(0, pos)).length;
  phone.value = mask(phone.value);
  if (!end) { let i = 0, n = 0; while (i < phone.value.length && n < left) if (/\d/.test(phone.value[i++])) n++; phone.setSelectionRange(i, i); }
});

const mark = (inp, msg) => {
  const box = inp.closest('.f, .agree'); let e = $('.err', box);
  box.classList.toggle('is-bad', !!msg); inp.setAttribute('aria-invalid', !!msg);
  if (!msg) { if (e) { e.remove(); inp.removeAttribute('aria-describedby'); } return true; }
  if (!e) { e = document.createElement('span'); e.className = 'err'; e.id = 'err-' + (inp.id || form.id + inp.name); box.append(e); inp.setAttribute('aria-describedby', e.id); }
  e.textContent = msg; return false;
};
const names = Object.keys(rules).filter(n => F[n]);
const check = n => mark(F[n], F[n].disabled ? '' : rules[n](F[n].value));
names.forEach(n => {
  F[n].addEventListener('blur', () => F[n].value && check(n));
  F[n].addEventListener('input', () => F[n].getAttribute('aria-invalid') === 'true' && check(n));
});
F.agree.addEventListener('change', () => F.agree.checked && mark(F.agree, ''));

const drop = $('.drop', form), file = F.file, note = $('[id$=file-note]', form), noteText = note.textContent;
const showFile = () => {
  const f = file.files[0]; let bad = '';
  if (f && !EXT.includes(ext(f.name).toLowerCase())) bad = 'Такой формат не принимаем. Подойдут PDF, JPG, PNG, XLSX, DWG';
  else if (f && f.size > MAX) bad = `Файл весит ${size(f.size)}, а можно до 20 МБ. Сожмите его или пришлите частями`;
  if (bad) file.value = '';
  const ok = f && !bad;
  drop.classList.toggle('has-file', !!ok);
  $('.drop-name', form).textContent = ok ? `${f.name} · ${size(f.size)}` : 'Приложите схему или замеры';
  note.textContent = bad || noteText; note.style.color = bad ? 'var(--error)' : '';
  if (ok) goal('lead_file_attached');
};
file.addEventListener('change', showFile);
['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('is-over'); }));
['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('is-over'); }));
drop.addEventListener('drop', e => { if (e.dataTransfer.files.length) { file.files = e.dataTransfer.files; showFile(); } });

const msg = $('.form-msg', form), btn = $('.submit', form);
form.addEventListener('submit', async e => {
  e.preventDefault();
  if (btn.getAttribute('aria-busy') === 'true') return;
  msg.hidden = true;
  const ok = [...names.map(check), mark(F.agree, F.agree.checked ? '' : 'Без согласия мы не можем принять заявку')];
  if (ok.includes(false)) { $('[aria-invalid="true"]', form).focus(); return; }
  const data = new FormData(form);
  let tags = {}; try { tags = JSON.parse(store.get('sessionStorage', 'atom-utm')) || {}; } catch (x) {}
  Object.entries(tags).forEach(([k, v]) => data.append(k, v));
  data.append('page', location.href.split(/[?#]/)[0]);
  btn.setAttribute('aria-busy', 'true');
  const fx = window.atomAnim ? atomAnim.submit(btn) : null;
  let res = null;
  try { const r = await fetch(form.getAttribute('action'), { method: 'POST', body: data, headers: { Accept: 'application/json' } }); res = await r.json(); } catch (x) {}
  if (res && res.ok) {
    goal('lead_request', { topic: F.topic.value, model: F.model.value || undefined });
    if (fx) await fx.done();
    form.reset(); setModel(''); showFile();
    [...form.children].forEach(c => { if (!c.classList.contains('thanks')) c.inert = true; });
    const t = $('.thanks', form); t.hidden = false; t.focus({ preventScroll: true });
  } else {
    if (fx) fx.fail();
    msg.textContent = (res && res.error) || 'Заявка не отправилась. Проверьте интернет и попробуйте ещё раз — введённые данные сохранены.';
    msg.hidden = false;
  }
  btn.removeAttribute('aria-busy');
});
return { F, mark, setModel, reopen() { const t = $('.thanks', form); if (t.hidden) return; t.hidden = true; [...form.children].forEach(c => { c.inert = false; }); } };
};

/* ---------- Всплывающее окно ---------- */
/* Контакт один: телефон или e-mail. fields — что спрашиваем ещё, mail — начать с e-mail, tel — только телефон */
const MODALS = {
  kp: { title: 'Получить КП', text: 'Опишите задачу — рассчитаем ток фильтра и подготовим предложение', btn: 'Получить КП', topic: 'Запрос КП', fields: ['comment', 'file'] },
  select: { title: 'Подобрать фильтр', text: 'Приложите схему или замеры — рассчитаем ток фильтра бесплатно', btn: 'Отправить на расчёт', topic: 'Подбор фильтра', fields: ['sphere', 'file'] },
  specs: { title: 'Подобрать по параметрам', text: 'Пришлите схему или замеры — инженер сверит параметры с вашим объектом', btn: 'Отправить инженеру', topic: 'Подбор по характеристикам', fields: ['sphere', 'comment', 'file'] },
  model: { title: 'Запросить КП', text: 'Подготовим предложение на выбранную модель', btn: 'Получить КП', topic: 'КП на модель', fields: ['comment', 'file'] },
  doc: { title: 'Запросить каталог', text: 'Пришлём вам: ', btn: 'Запросить', topic: 'Запрос документа: ', fields: [], mail: true },
  call: { title: 'Заказать звонок', text: 'Оставьте номер — инженер перезвонит в рабочее время', btn: 'Жду звонка', topic: 'Заказ звонка', fields: [], tel: true },
  partner: { title: 'Стать партнёром', text: 'Расскажите, чем занимаетесь, — обсудим условия поставки и поддержку проектов', btn: 'Отправить заявку', topic: 'Партнёрство', fields: ['comment'], label: 'О вашей компании' },
  engineer: { title: 'Вопрос инженеру', text: 'Опишите ситуацию на объекте — ответим по существу', btn: 'Отправить вопрос', topic: 'Вопрос инженеру', fields: ['comment', 'file'], label: 'Ваш вопрос' },
  contact: { title: 'Оставить заявку', text: 'Инженер свяжется с вами в течение рабочего дня', btn: 'Отправить заявку', topic: 'Заявка из контактов', fields: ['comment'] }
};
const main = $('#lead-form'), dlg = document.createElement('dialog'), copy = main.cloneNode(true);
[copy, ...$$('[id]', copy)].forEach(e => { e.id = 'm-' + e.id; });
$$('[for]', copy).forEach(e => { e.htmlFor = 'm-' + e.htmlFor; });
$$('[aria-describedby]', copy).forEach(e => e.setAttribute('aria-describedby', 'm-' + e.getAttribute('aria-describedby')));
$('[name=name]', copy).closest('.f').remove(); $('[name=company]', copy).closest('.f').remove();
const way = document.createElement('div'), wayBtn = document.createElement('button');
way.className = 'way f-wide'; wayBtn.className = 'way-btn'; wayBtn.type = 'button';
$('[name=phone]', copy).closest('.f').before(way); way.append($('[name=phone]', copy).closest('.f'), $('[name=email]', copy).closest('.f'), wayBtn);
dlg.className = 'modal'; dlg.setAttribute('aria-labelledby', 'm-title');
dlg.dataset.lenisPrevent = '';
dlg.innerHTML = `<div class="modal-head"><h2 id="m-title"></h2><p></p></div><button class="icon-btn modal-x" type="button" aria-label="Закрыть">${icon('x')}</button>`;
dlg.append(copy); document.body.append(dlg);
setup(main);
const pop = setup(copy), lenis = () => window.atomAnim && atomAnim.lenis;
const setWay = mail => {
  const F = pop.F;
  [[F.phone, !mail], [F.email, mail]].forEach(([inp, on]) => { inp.disabled = !on; inp.closest('.f').classList.toggle('is-away', !on); if (!on) pop.mark(inp, ''); });
  wayBtn.innerHTML = icon(mail ? 'phone' : 'mail') + '<span>' + (mail ? 'Позвонить по телефону' : 'Отправить на e-mail') + '</span>';
  return mail ? F.email : F.phone;
};
wayBtn.addEventListener('click', () => setWay(pop.F.email.disabled).focus({ preventScroll: true }));
function openModal(kind, data) {
  const c = MODALS[kind], F = pop.F, doc = kind === 'doc' ? data.title : '';
  pop.reopen(); pop.setModel(data.model);
  $('h2', dlg).textContent = doc && !/каталог/i.test(doc) ? 'Запросить документ' : c.title;
  $('.modal-head p', dlg).textContent = doc ? c.text + '«' + doc + '»' : c.text;
  $('.submit-t', dlg).textContent = c.btn; F.topic.value = c.topic + doc;
  ['sphere', 'comment', 'file'].forEach(n => { const on = c.fields.includes(n); F[n].disabled = !on; F[n].closest('.f-wide').hidden = !on; });
  $('label[for="m-f-comment"]', dlg).textContent = c.label || 'Комментарий';
  F.comment.placeholder = c.label ? ' ' : main.elements.comment.placeholder;
  if (dlg.open) finish();
  const contact = setWay(!!c.mail); wayBtn.hidden = !!c.tel;
  dlg.classList.add('is-wait'); dlg.showModal(); dlg.scrollTop = 0;
  let n = 3; requestAnimationFrame(function f() { if (--n) requestAnimationFrame(f); else dlg.classList.remove('is-wait'); });
  if (matchMedia('(pointer: fine)').matches) contact.focus({ preventScroll: true });
  if (lenis()) lenis().stop();
}
/* Размытие фона видеокарта готовит при первом показе (до 0,15 с). Делаем это заранее, в простое, чтобы первое окно открылось без рывка */
if (root.classList.contains('anim')) setTimeout(() => (window.requestIdleCallback || setTimeout)(() => {
  const w = document.createElement('i'); w.className = 'warm'; document.body.append(w); setTimeout(() => w.remove(), 300);
}), 5000);
let closing = 0;
const finish = () => { clearTimeout(closing); closing = 0; dlg.classList.remove('is-closing'); dlg.close(); };
const close = () => {
  if (closing) return;
  if (!root.classList.contains('anim')) { finish(); return; }
  dlg.classList.add('is-closing'); closing = setTimeout(finish, 200);
};
dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
dlg.addEventListener('close', () => { if (lenis()) lenis().start(); });
$('.modal-x', dlg).addEventListener('click', close);
/* Клик мимо окна закрывает его; введённое остаётся в полях */
let downOut = false;
const outside = e => { const r = dlg.getBoundingClientRect(); return e.target === dlg && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
dlg.addEventListener('pointerdown', e => { downOut = outside(e); });
dlg.addEventListener('click', e => { if (downOut && outside(e)) close(); });
/* Страница под окном не прокручивается */
['wheel', 'touchmove'].forEach(t => dlg.addEventListener(t, e => { if (e.target.tagName !== 'TEXTAREA' && (e.target === dlg || dlg.scrollHeight <= dlg.clientHeight)) e.preventDefault(); }, { passive: false }));
})();
