/* Локальный просмотр сайта: node dev-server.mjs → http://localhost:5173
   Только для разработки. send.php здесь НЕ выполняется: вместо него заглушка,
   которая отвечает «ок» и никуда ничего не отправляет. */
import http from 'node:http'; import zlib from 'node:zlib'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'site'), port = +process.env.PORT || 5173;
const mime = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json; charset=utf-8', svg: 'image/svg+xml', webp: 'image/webp', jpg: 'image/jpeg', woff2: 'font/woff2', mp4: 'video/mp4', webm: 'video/webm', pdf: 'application/pdf', txt: 'text/plain; charset=utf-8', xml: 'application/xml' };
http.createServer((q, r) => {
  const url = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (url === '/send.php' && q.method === 'POST') { q.resume(); q.on('end', () => { r.writeHead(200, { 'content-type': mime.json }); r.end('{"ok":true,"dev":true}'); }); return; }
  const f = path.join(root, url.endsWith('/') ? url + 'index.html' : url), ext = path.extname(f).slice(1);
  if (!f.startsWith(root + path.sep) || !mime[ext] || !fs.existsSync(f)) { r.writeHead(404); return r.end('404'); }
  const size = fs.statSync(f).size, m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ''), h = { 'content-type': mime[ext], 'accept-ranges': 'bytes', 'cache-control': 'no-cache' };
  if (/^(html|css|js|json|svg|xml|txt)$/.test(ext) && q.method === 'GET' && /gzip/.test(q.headers['accept-encoding'] || '')) {
    const z = zlib.gzipSync(fs.readFileSync(f)); delete h['accept-ranges']; h['content-encoding'] = 'gzip'; h['content-length'] = z.length; r.writeHead(200, h); return r.end(z);
  }
  const a = m ? +m[1] : 0, b = m && m[2] ? +m[2] : size - 1;
  if (m) h['content-range'] = `bytes ${a}-${b}/${size}`;
  h['content-length'] = b - a + 1; r.writeHead(m ? 206 : 200, h);
  q.method === 'HEAD' ? r.end() : fs.createReadStream(f, { start: a, end: b }).pipe(r);
}).listen(port, 'localhost', () => console.log('http://localhost:' + port));
