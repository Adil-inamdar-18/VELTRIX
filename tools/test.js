// behaviour tests against the built preview: node tools/test.js
const { chromium } = require('playwright'); const path = require('path');
const URL = 'file://' + path.join(__dirname, '../dist/veltrix-preview.html');
const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
let pass = 0, fail = 0;
const check = (name, ok, extra = '') => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : ' ' + extra)); };
(async () => {
  const b = await chromium.launch({ args });
  const errs = [];
  const open = async (o) => {
    const c = await b.newContext(o); const p = await c.newPage(); p.setDefaultTimeout(60000);
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(URL); await p.waitForTimeout(3500); return p;
  };
  const wait = (p, ms = 1500) => p.waitForTimeout(ms);
  let p = await open({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  for (const [id, name] of [['bikes', 'Bikes'], ['riders', 'Riders'], ['types', 'Types'], ['engineering', 'Engineering'], ['blogs', 'Blogs'], ['trade', 'Trade'], ['contact', 'Contact'], ['home', 'Home']]) {
    await p.evaluate((n) => [...document.querySelectorAll('.header nav a')].find((a) => a.textContent === n).click(), name); await wait(p, 1800);
    const top = await p.evaluate((i) => document.getElementById(i).getBoundingClientRect().top, id);
    const on = await p.evaluate(() => document.querySelector('.header nav a.on')?.textContent);
    check(`nav ${name} lands on section and is marked`, top <= 80 && on === name, `top=${top} on=${on}`);
  }
  await p.hover('[data-id=bikes]'); await wait(p);
  check('bikes panel lists five bikes', (await p.$$('.bikepanel button')).length === 5);
  await p.click('.bikepanel button:nth-child(2)'); await wait(p, 4000);
  check('panel opens bike in configurator', (await p.textContent('.panel h3')) === 'Fang 1390 R');
  await p.keyboard.press('Escape'); await wait(p);
  check('Escape closes configurator', await p.isHidden('.panel'));
  for (const id of ['ridge', 'fang', 'scrub', 'trail', 'dart']) {
    await p.focus(`.labels [data-id=${id}]`); await p.keyboard.press('Enter'); await wait(p, 900);
    const h = await p.textContent('.panel h3');
    for (let k = 1; k <= 4; k++) await p.click(`.swatches button:nth-child(${k})`);
    for (let k = 1; k <= 3; k++) await p.click(`.looks button:nth-child(${k})`);
    const ok = await p.getAttribute('.looks button:nth-child(3)', 'aria-checked') === 'true' && await p.getAttribute('.swatches button:nth-child(4)', 'aria-checked') === 'true';
    check(`configure ${h}: finishes and lighting`, ok);
    await p.click('.back'); await wait(p, 900);
  }
  await p.focus('.cartbtn'); await p.keyboard.press('Enter'); await wait(p);
  check('empty cart state', (await p.textContent('.cart')).includes('Nothing here yet'));
  await p.click('[aria-label="Close cart"]');
  await p.focus('.labels [data-id=dart]'); await p.keyboard.press('Enter'); await wait(p);
  await p.click('.panel .btn');
  await p.waitForTimeout(900);
  check('add to cart turns into View cart', (await p.textContent('.panel .btn')).includes('View cart'));
  await p.click('.swatches button:nth-child(2)'); await p.click('.panel .btn'); await p.click('.panel .btn'); await wait(p);
  const total = () => p.getAttribute('.cart footer .odo', 'aria-label');
  check('two finishes, subtotal ₹6,60,000', await total() === '₹6,60,000', await total());
  await p.click('.cart li:first-child [aria-label^="One more"]');
  check('quantity up, subtotal ₹9,90,000', await total() === '₹9,90,000', await total());
  await p.click('.cart li:first-child [aria-label^="One less"]');
  check('quantity down', await total() === '₹6,60,000');
  check('header badge shows 2', (await p.textContent('.cartbtn em')) === '2');
  await p.reload(); await wait(p, 3500);
  check('cart survives reload', (await p.textContent('.cartbtn em')) === '2');
  await p.focus('.cartbtn'); await p.keyboard.press('Enter'); await p.click('.cart li:first-child button.text:has-text("Edit")'); await wait(p, 1500);
  check('Edit reopens that bike and finish', (await p.textContent('.panel h3')) === 'Dart RC 390' && await p.getAttribute('.swatches button:nth-child(4)', 'aria-checked') === 'true');
  await p.click('.back'); await p.focus('.cartbtn'); await p.keyboard.press('Enter');
  await p.click('.cart li:first-child button.hold', { delay: 900 }); await p.click('.cart li:first-child button.hold', { delay: 900 });
  check('remove all returns to empty state', (await p.textContent('.cart')).includes('Nothing here yet'));
  await p.keyboard.press('Escape');
  await p.context().close();

  p = await open({ viewport: { width: 1280, height: 720 } });
  const to = async (id, f = 0) => { await p.evaluate(([id, f]) => { const e = document.getElementById(id); scrollTo(0, e.getBoundingClientRect().top + scrollY + Math.max(0, e.offsetHeight - innerHeight) * f); }, [id, f]); await wait(p, 1500); };
  await to('riders', 0.01); await wait(p, 6000);
  for (let i = 4; i >= 1; i--) {
    await p.click(`.rooms button:nth-child(${i})`); await wait(p, 9000);
    const on = await p.textContent('.rooms button.on');
    check(`room plate ${i} walks there`, on === ['Dirt', 'Track', 'Street', 'Trust'][i - 1], 'lit=' + on);
  }
  await to('types');
  for (let i = 1; i <= 5; i++) { await p.click(`.door:nth-child(${i}) .dname`); await wait(p, 900); check(`door ${i} opens`, (await p.$$('.door.open')).length === 1 && await p.evaluate((i) => document.querySelectorAll('.door')[i - 1].classList.contains('open'), i)); }
  await p.click('.door:nth-child(1) .dname'); await wait(p); await p.click('.door.open .info li:nth-child(2) button');
  check('door model swap', (await p.getAttribute('.door.open .hero-bike', 'alt')) === 'Ridge 1290 S');
  await p.click('.door.open .btn'); await wait(p, 2500);
  check('door Configure opens configurator', (await p.textContent('.panel h3')) === 'Ridge 1290 S');
  await p.click('.back'); await wait(p);
  await to('blogs');
  const mid = () => p.evaluate(() => [...document.querySelectorAll('.card')].findIndex((c) => c.classList.contains('mid')));
  await p.click('[aria-label="Pause the wheel"]'); await wait(p, 2000);
  let a = await mid(); await p.click('[aria-label="Next reel"]'); await wait(p, 2500);
  check('wheel next', (await mid()) === (a + 1) % 12, `${a}->${await mid()}`);
  a = await mid(); await p.click('[aria-label="Previous reel"]'); await wait(p, 2500);
  check('wheel previous', (await mid()) === (a + 11) % 12);
  a = await mid(); await p.mouse.move(800, 500); await p.mouse.down(); await p.mouse.move(400, 500, { steps: 8 }); await p.mouse.up(); await wait(p, 2500);
  check('wheel drag moves and does not open a reel', (await mid()) !== a && !(await p.$('.viewer')));
  await p.click('.card.mid'); await wait(p, 2500);
  check('viewer opens', !!(await p.$('.viewer[open]')));
  check('reel video plays', await p.evaluate(() => document.querySelector('.vcard video').currentTime > 0));
  const t1 = await p.textContent('.vbottom h3'); await p.keyboard.press('ArrowRight'); await wait(p, 600);
  check('viewer arrow skips', (await p.textContent('.vbottom h3')) !== t1);
  await p.keyboard.press('m'); await wait(p, 400);
  check('M mutes', await p.evaluate(() => document.querySelector('.vcard video').muted));
  await p.click('.vtop [aria-label=Pause]'); await wait(p, 500);
  check('pause works', await p.evaluate(() => document.querySelector('.vcard video').paused));
  await p.click('.vbottom .btn'); await wait(p, 2500);
  check('See it opens the bike', !(await p.$('.viewer')) && await p.isVisible('.panel'));
  await p.click('.back');
  await to('trade'); await p.click('.half.sell .btn');
  check('sell button explains demo', (await p.textContent('.half.sell .note')).includes('demo'));
  await to('contact', 1); await p.click('.legal button'); await wait(p, 2500);
  check('back to top', await p.evaluate(() => scrollY < 5));
  await p.context().close();

  p = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  await p.tap('.burger'); await wait(p, 500);
  check('mobile menu opens with 8 links', (await p.$$('.sheet a')).length === 8);
  await p.tap('.sheet a:nth-child(4)'); await wait(p, 2000);
  check('mobile menu link scrolls and closes', !(await p.$('.sheet')) && await p.evaluate(() => Math.abs(document.getElementById('types').getBoundingClientRect().top) < 90));
  await p.context().close();

  for (const [w, h] of [[320, 568], [360, 640], [375, 667], [390, 844], [430, 932], [768, 1024], [820, 1180], [1024, 768], [1280, 720], [1366, 768], [1440, 900], [1920, 1080], [667, 375], [844, 390], [932, 430]]) {
    p = await open({ viewport: { width: w, height: h }, hasTouch: w < 1000, reducedMotion: 'reduce' });
    const bad = await p.evaluate(() => {
      const out = [];
      if (document.documentElement.scrollWidth > innerWidth) out.push('page wider than screen');
      for (const s of ['types', 'blogs', 'trade']) { const e = document.getElementById(s); if (e.offsetHeight > innerHeight + 1) out.push(s + ' taller by ' + (e.offsetHeight - innerHeight)); }
      const f = document.getElementById('contact'); if (f.offsetHeight > innerHeight + 1) out.push('footer taller by ' + (f.offsetHeight - innerHeight));
      const cut = (sel, within) => { const e = document.querySelector(sel), b = document.querySelector(within); if (e && b && e.getBoundingClientRect().bottom > b.getBoundingClientRect().bottom + 1) out.push(sel + ' cut off'); };
      cut('.door.open .btn', '#types'); cut('.half.find .btn', '#trade'); cut('.card.mid', '#blogs');
      return out;
    });
    await p.evaluate(() => scrollTo(0, document.getElementById('bikes').offsetTop + innerHeight * 0.3)); await wait(p, 2500);
    await p.evaluate(() => document.querySelector('.labels [data-id=fang]').click()); await wait(p, 1200);
    bad.push(...await p.evaluate(() => { const b = document.querySelector('.panel .btn').getBoundingClientRect(); return b.bottom > innerHeight + 1 ? ['configurator button below screen by ' + Math.round(b.bottom - innerHeight)] : []; }));
    check(`layout ${w}x${h}`, !bad.length, bad.join('; '));
    await p.context().close();
  }
  console.log(`\n${pass} passed, ${fail} failed. console errors: ${errs.length ? errs.slice(0, 8).join(' | ') : 'none'}`);
  await b.close();
})();
