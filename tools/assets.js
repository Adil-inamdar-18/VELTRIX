// node tools/assets.js  (needs Playwright Chromium and ffmpeg)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const A = path.join(__dirname, '../public/assets');
const save = (file, url) => fs.writeFileSync(path.join(A, file), Buffer.from(url.split(',')[1], 'base64'));
(async () => {
  require('esbuild').buildSync({ entryPoints: [path.join(__dirname, 'studio.ts')], bundle: true, outfile: path.join(__dirname, '.studio.js') });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  const font = fs.readFileSync(path.join(A, 'fonts/Anton-Regular.ttf')).toString('base64');
  await p.setContent(`<style>@font-face{font-family:Anton;src:url(data:font/ttf;base64,${font})}</style><body></body>`);
  await p.addScriptTag({ path: path.join(__dirname, '.studio.js') });
  const shot = async (file, o, w, h) => save(file, await p.evaluate(([o, w, h]) => window.compose(o, w, h), [o, w, h]));
  for (const id of ['ridge', 'fang', 'scrub', 'trail', 'dart']) {
    await shot(`bikes/${id}-3q.webp`, { id, yaw: -0.55 }, 900, 620);
    await shot(`bikes/${id}-side.webp`, { id, yaw: -0.12, fov: 24 }, 900, 600);
    await shot(`bikes/${id}-front.webp`, { id, yaw: -1.25, fov: 21 }, 560, 760);
    await shot(`bikes/${id}-rear.webp`, { id, yaw: 2.5 }, 900, 620);
    for (const finish of ['orange', 'black', 'white', 'blue']) await shot(`bikes/${id}-${finish}.webp`, { id, yaw: -0.45, finish }, 320, 224);
  }
  const P = [
    { id: 'scrub', yaw: -0.3, rider: true, wheelie: 0.55, bg: 'dirt', eye: [0, 1.0, 6.4], at: [0, 1.1, 0], fov: 33, shadow: false },
    { id: 'fang', yaw: -0.9, rider: true, bg: 'road', t: 0.2, smoke: true },
    { id: 'trail', yaw: -0.2, rider: true, bg: 'dirt', t: 0.5 },
    { id: 'dart', yaw: 0.65 - 3.14 + 2.5, rider: true, bg: 'track', t: 0.3 },
    { id: 'fang', yaw: 0, rider: true, wheelie: 0.6, bg: 'sunset', eye: [0, 1.0, 6.6], at: [0, 1.15, 0], fov: 33, shadow: false },
    { id: 'dart', yaw: 0, rider: true, wheelie: -0.38, bg: 'yard', eye: [0, 1.2, 6.6], at: [0, 1.0, 0], fov: 33, shadow: false },
  ];
  for (let i = 0; i < P.length; i++) await shot(`photos/rider-${i + 1}.webp`, P[i], 720, 970);
  await shot('photos/trade-sell.webp', { id: 'ridge', yaw: -0.55, bg: 'sunset', eye: [1.5, 1.2, 6.8], at: [1.5, 0.9, 0], fov: 34 }, 1600, 960);
  await shot('photos/trade-find.webp', { id: 'fang', yaw: -0.75, rider: true, bg: 'dirt', t: 0.4, eye: [-1.6, 1.3, 6.8], at: [-1.6, 1.1, 0], fov: 34 }, 1600, 960);
  await shot('photos/detail-engine.webp', { id: 'fang', yaw: 0, bg: 'studio', eye: [0.3, 0.75, 1.9], at: [0.02, 0.58, 0], fov: 34, shadow: false }, 640, 480);
  await shot('photos/detail-wheel.webp', { id: 'fang', yaw: -0.4, bg: 'studio', eye: [1.5, 0.7, 2.2], at: [0.9, 0.45, 0], fov: 30, shadow: false }, 640, 480);
  await shot('photos/detail-suspension.webp', { id: 'ridge', yaw: -0.7, bg: 'studio', eye: [0.9, 1.2, 2.4], at: [0.55, 0.85, 0], fov: 32, shadow: false }, 640, 480);
  await p.setViewportSize({ width: 1600, height: 900 });
  save('photos/hero-poster.webp', await p.evaluate(() => window.poster(1600, 900)));

  // reels: rendered frame by frame, with synthesised engine sound
  const FPS = 20, N = 80;
  const reels = [
    (t) => ({ id: 'scrub', yaw: -0.35 - t * 0.3, rider: true, wheelie: 0.25 + 0.35 * Math.sin(t * Math.PI), bg: 'dirt', t, eye: [0, 1.2, 8.6], at: [0, 1.0, 0], fov: 33, shadow: false }),
    (t) => ({ id: 'ridge', yaw: -1.15 + Math.sin(t * 6.28) * 0.1, rider: true, bg: 'road', t, eye: [0, 1.3, 7.4 - t], at: [0, 0.95, 0], fov: 30 }),
    (t) => ({ id: 'fang', yaw: -0.5 - Math.sin(t * 3.14) * 0.4, rider: true, bg: 'yard', t: t * 0.1, smoke: true, eye: [0, 1.4, 8.4], at: [0, 0.95, 0], fov: 33 }),
    (t) => ({ id: 'dart', yaw: -1.2 + t * 2.0, bg: 'studio', t, eye: [0, 1.25, 6.2 - Math.sin(t * 3.14)], at: [0, 0.65, 0], fov: 36 }),
  ];
  const tmp = fs.mkdtempSync('/tmp/reel-');
  for (let k = 0; k < reels.length; k++) {
    for (let f = 0; f < N; f++) {
      const url = await p.evaluate(([o]) => window.compose(o, 360, 640, 'image/jpeg'), [reels[k](f / N)]);
      fs.writeFileSync(path.join(tmp, `f${String(f).padStart(3, '0')}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
      if (f === 20) await shot(`reels/reel-${k + 1}.webp`, reels[k](f / N), 360, 640);
    }
    const hz = [62, 48, 55, 40][k];
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(tmp, 'f%03d.jpg'),
      '-f', 'lavfi', '-i', `aevalsrc=0.12*(sin(2*PI*${hz}*t+3*sin(2*PI*${hz / 2}*t))+0.5*sin(2*PI*${hz * 3}*t)*sin(2*PI*1.3*t))+0.02*random(0):d=${N / FPS}`,
      '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '38', '-pix_fmt', 'yuv420p', '-c:a', 'libopus', '-b:a', '48k', '-shortest', path.join(A, `reels/reel-${k + 1}.webm`)]);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(A, `reels/reel-${k + 1}.webm`), '-c:v', 'libx264', '-crf', '27', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-movflags', '+faststart', path.join(A, `reels/reel-${k + 1}.mp4`)]);
  }
  fs.rmSync(tmp, { recursive: true }); fs.rmSync(path.join(__dirname, '.studio.js'));
  console.log('done', errors.join('\n')); await b.close();
})();
