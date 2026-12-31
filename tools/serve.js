// node tools/serve.js  -> http://localhost:4173
const http = require('http'), fs = require('fs'), path = require('path');
const dist = path.join(__dirname, '../dist');
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', webm: 'video/webm', mp4: 'video/mp4', ttf: 'font/ttf', txt: 'text/plain' };
http.createServer((q, s) => {
  let f = path.join(dist, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(dist)) { s.writeHead(403); return s.end(); }
  if (f.endsWith(path.sep) || f === dist) f = path.join(dist, 'index.html');
  fs.readFile(f, (e, d) => {
    if (e) { s.writeHead(404); return s.end('not found'); }
    s.writeHead(200, { 'content-type': types[f.split('.').pop()] || 'application/octet-stream' }); s.end(d);
  });
}).listen(4173, () => console.log('http://localhost:4173'));
