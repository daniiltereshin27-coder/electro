/* Сборка для FTP: npm run release → папка «публикация» и архив «публикация.zip».
   Настройки берутся из publish.config.json (домен, почта для заявок) и site/data/config.json (реквизиты).
   Папка «публикация» каждый раз создаётся заново — правки вносите в site/ и в настройки, а не в неё. */
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url)), src = path.join(root, 'site'), out = path.join(root, 'публикация'), zip = out + '.zip';
execFileSync(process.execPath, [path.join(root, 'build-anim.mjs')], { stdio: 'inherit' });
const p = JSON.parse(fs.readFileSync(path.join(root, 'publish.config.json'), 'utf8')), c = JSON.parse(fs.readFileSync(path.join(src, 'data/config.json'), 'utf8')), co = c.company;
const warn = [];
/* Исходники и заметки на хостинге не нужны: страница берёт сжатые файлы */
const skip = new Set(['css/style.css', 'js/main.js', 'js/anim.js', 'js/vendor', 'docs/README.txt', 'send.config.sample.php', 'send.config.php', 'sitemap.xml']);
fs.rmSync(out, { recursive: true, force: true }); fs.rmSync(zip, { force: true });
fs.cpSync(src, out, { recursive: true, filter: f => !skip.has(path.relative(src, f).replaceAll('\\', '/')) });
const edit = (f, fn) => fs.writeFileSync(path.join(out, f), fn(fs.readFileSync(path.join(out, f), 'utf8')));
const clean = h => h.replace(/<!--[\s\S]*?-->\n?/g, '');
const base = p.domain ? 'https://' + p.domain.replace(/^https?:\/\//, '').replace(/\/+$/, '') + '/' : '';
edit('index.html', h => {
  h = clean(h);
  return base ? h.replace('<meta property="og:type"', `<link rel="canonical" href="${base}">\n<meta property="og:url" content="${base}">\n<meta property="og:type"`).replace('content="img/og-image.jpg"', `content="${base}img/og-image.jpg"`) : h;
});
if (base) {
  fs.writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${base}</loc></url>\n  <url><loc>${base}politika.html</loc></url>\n</urlset>\n`);
} else warn.push('домен не указан: нет sitemap.xml, canonical и картинки при отправке ссылки в мессенджер');
edit('robots.txt', t => t.replace(/^#.*\n?/gm, '').trimEnd() + (base ? `\nSitemap: ${base}sitemap.xml` : '') + '\n');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
edit('politika.html', h => {
  h = clean(h);
  for (const [a, v] of [['[юридическое лицо]', co.legal], ['ИНН [—]', co.inn && 'ИНН ' + co.inn], ['ОГРН [—]', co.ogrn && 'ОГРН ' + co.ogrn], ['адрес: [—]', co.address && 'адрес: ' + co.address], ['[e-mail]', co.email], ['[срок]', p.data_retention], ['[Указать сервисы, через которые проходят заявки: хостинг, почта, мессенджер.]', p.data_services]]) if (v) h = h.replaceAll(a, () => esc(v));
  const left = h.match(/\[[^\]]+\]/g);
  if (left) warn.push('в политике конфиденциальности остались пропуски: ' + [...new Set(left)].join(', '));
  return h;
});
const q = s => "'" + String(s || '').replace(/[\\']/g, '\\$&') + "'";
fs.writeFileSync(path.join(out, 'send.config.php'), `<?php
/* Куда приходят заявки. Файл виден только серверу. */
return [
    'to'       => ${q(p.to)},   // почта для заявок, например info@company.ru
    'from'     => ${q(p.from)},   // ящик на вашем домене, например noreply@company.ru (иначе письма уйдут в спам)
    'tg_token' => ${q(p.tg_token)},   // необязательно: токен бота от @BotFather
    'tg_chat'  => ${q(p.tg_chat)},   // необязательно: id чата
];
`);
if (!p.to && !(p.tg_token && p.tg_chat)) warn.push('почта для заявок не указана: форма ответит «Приём заявок ещё не настроен», пока не заполнен send.config.php');
if (!co.phone) warn.push('нет телефона: значок в шапке открывает «Заказать звонок»');
const pdf = c.docs.filter(d => !fs.existsSync(path.join(src, d.file)));
if (pdf.length) warn.push('нет PDF: ' + pdf.map(d => d.file).join(', ') + ' — кнопки предлагают запросить файл');
if (process.platform === 'win32') execFileSync(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-a', '-cf', zip, '-C', out, ...fs.readdirSync(out)]);
const all = fs.readdirSync(out, { recursive: true, withFileTypes: true }).filter(e => e.isFile());
console.log(`\nГотово: ${all.length} файлов, ${(all.reduce((s, e) => s + fs.statSync(path.join(e.parentPath, e.name)).size, 0) / 1048576).toFixed(1)} МБ → публикация/`);
warn.forEach(w => console.log('! ' + w));
