/* Сборка того, что загружает страница. Запускать после правки style.css, main.js или anim.js: npm install, затем npm run build
   css/style.css -> css/style.min.css; js/main.js -> js/main.min.js; GSAP + ScrollTrigger + Lenis + js/anim.js -> js/anim.bundle.js (лимит ТЗ: 60 КБ gzip)
   К ссылкам в HTML добавляется ?v=<хеш>: браузер держит файлы в кеше год, а после правки сразу берёт новые. */
import fs from 'node:fs'; import zlib from 'node:zlib'; import { createHash } from 'node:crypto';
import { minify } from 'terser'; import { transform } from 'esbuild';
const at = f => new URL('./site/' + f, import.meta.url), read = f => fs.readFileSync(at(f), 'utf8').replace(/\/\/# sourceMappingURL.*/g, '');
const opt = { ecma: 2020, compress: { passes: 3, ecma: 2020 }, mangle: true, format: { comments: /^!/ } };
const out = {
  'js/anim.bundle.js': (await minify(['vendor/gsap.min.js', 'vendor/ScrollTrigger.min.js', 'vendor/lenis.min.js', 'anim.js'].map(f => read('js/' + f)).join('\n;\n'), opt)).code,
  'js/main.min.js': (await minify(read('js/main.js'), opt)).code,
  'css/style.min.css': (await transform(read('css/style.css'), { loader: 'css', minify: true, charset: 'utf8' })).code
};
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 8);
for (const [f, code] of Object.entries(out)) {
  fs.writeFileSync(at(f), code);
  console.log(f + ':', (zlib.gzipSync(code, { level: 9 }).length / 1024).toFixed(1), 'КБ gzip');
}
for (const page of ['index.html', 'politika.html']) {
  let h = fs.readFileSync(at(page), 'utf8');
  for (const [f, code] of Object.entries(out)) h = h.replace(new RegExp('"' + f.replaceAll('.', '\\.') + '(\\?v=\\w+)?"', 'g'), `"${f}?v=${hash(code)}"`);
  fs.writeFileSync(at(page), h);
}
