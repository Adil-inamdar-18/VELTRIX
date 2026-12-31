// node tools/build.js   -> dist/ (static site) and dist/bikeville-preview.html (single file)
const fs = require('fs'); const path = require('path'); const esbuild = require('esbuild');
const root = path.join(__dirname, '..'), dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true }); fs.mkdirSync(dist);
esbuild.buildSync({ entryPoints: [path.join(root, 'src/main.tsx')], bundle: true, minify: true, jsx: 'automatic', outfile: path.join(dist, 'app.js'), define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'warning', nodePaths: (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean) });
const css = fs.readFileSync(path.join(root, 'src/styles/site.css'), 'utf8');
fs.writeFileSync(path.join(dist, 'site.css'), css);
fs.cpSync(path.join(root, 'public/assets'), path.join(dist, 'assets'), { recursive: true });
const head = '<!doctype html><html lang="en" class="loading"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bikeville — ride in</title><link rel="icon" href="data:,">';
fs.writeFileSync(path.join(dist, 'index.html'), head + '<link rel="stylesheet" href="/site.css"></head><body><div id="root"></div><script src="/app.js" defer></script></body></html>');
const map = {}; const types = { webp: 'image/webp', webm: 'video/webm', ttf: 'font/ttf' };
for (const f of fs.readdirSync(path.join(root, 'public/assets'), { recursive: true })) {
  const t = types[f.split('.').pop()];
  if (t) map[f.split(path.sep).join('/')] = `data:${t};base64,` + fs.readFileSync(path.join(root, 'public/assets', f)).toString('base64');
}
const inlineCss = css.replace(/url\('\/assets\/([^']+)'\)/g, (_, f) => `url('${map[f]}')`);
const js = fs.readFileSync(path.join(dist, 'app.js'), 'utf8').replace(/<\/script/g, '<\\/script');
fs.writeFileSync(path.join(dist, 'bikeville-preview.html'), head + `<style>${inlineCss}</style></head><body><div id="root"></div><script>window.__ASSETS=${JSON.stringify(map)}</script><script>${js}</script></body></html>`);
console.log('built', (fs.statSync(path.join(dist, 'bikeville-preview.html')).size / 1e6).toFixed(1), 'MB preview');
