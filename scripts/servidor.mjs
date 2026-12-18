// Abre a prévia local igual à Cloudflare: /pagina/ -> pagina/index.html, inexistente -> 404.html
// Uso: npm run previa   (depois abra http://127.0.0.1:4660)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const tipos = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain', '.xml': 'application/xml' };
const porta = Number(process.env.PORTA || 4660);
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let arq = path.join(dist, p);
  if (!arq.startsWith(dist)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(arq) && fs.statSync(arq).isDirectory()) {
    if (!p.endsWith('/')) { res.writeHead(301, { Location: p + '/' }); return res.end(); }
    arq = path.join(arq, 'index.html');
  }
  if (!fs.existsSync(arq)) { res.writeHead(404, { 'Content-Type': tipos['.html'] }); return fs.createReadStream(path.join(dist, '404.html')).pipe(res); }
  res.writeHead(200, { 'Content-Type': tipos[path.extname(arq)] || 'application/octet-stream' });
  fs.createReadStream(arq).pipe(res);
}).listen(porta, '127.0.0.1', () => console.log(`Prévia em http://127.0.0.1:${porta}`));
