// Stills of the app for the printed booklet's companion pages, saved to ../src/assets/.
// Run `pnpm build` first. Usage: node scripts/bookshots.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const OUT = new URL('../../src/assets/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const server = await preview({ preview: { port: 4333, strictPort: false }, logLevel: 'silent' });
const url = `${server.resolvedUrls.local[0]}?debug`;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
// Pass names to take only some: node scripts/bookshots.mjs phone-kit phone-page
const only = process.argv.slice(2);
const want = (name) => !only.length || only.includes(name);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(viewport, scale, phone = false) {
  const page = await (
    await browser.newContext({ ignoreHTTPSErrors: true, viewport, deviceScaleFactor: scale, hasTouch: phone, isMobile: phone })
  ).newPage();
  page.on('pageerror', (e) => console.log('pageerror', String(e)));
  await page.goto(url);
  await page.waitForFunction(() => window.__hit);
  return page;
}
const save = async (page, name) => (
  await page.evaluate(() => document.activeElement?.blur()),
  page.screenshot({ path: `${OUT}${name}.jpg`, type: 'jpeg', quality: 90 })
);

try {
  // 1. The visualiser, tall, in the booklet's own colours, with nothing else on screen.
  if (want('viz')) {
    const page = await open({ width: 720, height: 1020 }, 3);
    await page.locator('#nav button[data-go="kit"]').click();
    await page.locator('#viz').click();
    await wait(800);
    if ((await page.locator('#vizlook').getAttribute('data-look')) !== 'ours') await page.locator('#vizlook').click();
    await page.addStyleTag({ content: '#vizbar, #dock, #toast { display: none !important; }' });
    await page.evaluate(() => {
      for (let i = 0; i < 8; i++) window.__hit.lights.beat(true);
    });
    const hit = (v, vel = 1) => page.evaluate(([v, vel]) => window.__hit.lights.hit(v, vel), [v, vel]);
    for (let i = 0; i < 6; i++) {
      await hit('kick', 0.9);
      await wait(220);
      await hit('hatC', 0.6);
      await wait(220);
      await hit('snare', 0.9);
      await wait(220);
      await hit('hatC', 0.6);
      await wait(220);
    }
    await hit('kick');
    await hit('snare', 0.8);
    await hit('tom1', 0.8);
    await hit('floor', 0.8);
    await hit('hatO', 0.7);
    await wait(110);
    await save(page, 'viz');
    await page.close();
  }

  // 2. Phone: the kit being played, names showing.
  if (want('phone-kit')) {
    const page = await open({ width: 390, height: 844 }, 3, true);
    await page.locator('#nav button[data-go="kit"]').click();
    await wait(600);
    await page.evaluate(() => window.__hit.kit.play('kick', 1));
    await wait(300);
    for (const k of ['KeyA', 'KeyS', 'KeyD']) {
      await page.keyboard.press(k);
      await wait(140);
    }
    await wait(60);
    await save(page, 'phone-kit');
    await page.close();
  }

  // 3. Phone: a page of music, Glitterball.
  if (want('phone-page')) {
    const page = await open({ width: 390, height: 844 }, 3, true);
    await page.locator('#parts [data-part="show"]').click();
    await page.locator('#book .row[data-id="S3"]').click();
    await wait(700);
    await save(page, 'phone-page');
    await page.close();
  }

  // 4. Phone: the book, the list of everything.
  if (want('phone-book')) {
    const page = await open({ width: 390, height: 844 }, 3, true);
    await wait(500);
    await save(page, 'phone-book');
    await page.close();
  }
  console.log('saved to', OUT);
} finally {
  await browser.close();
  await server.close();
}
