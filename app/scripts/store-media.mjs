// Pictures for the Google Play listing, saved to ../android/store/.
//   icon-512.png            the store icon (Play wants 512×512)
//   feature-graphic.png     1024×500, shown at the top of the listing
//   phone-1…5.png           1080×2160 phone screenshots (Play allows up to 2:1)
//   tablet-1…2.png          2560×1600 tablet screenshots
// Run `pnpm build` first. Needs Google Chrome. Usage: pnpm store-media
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const OUT = new URL('../../android/store/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const server = await preview({ preview: { port: 4334, strictPort: false }, logLevel: 'silent' });
const url = `${server.resolvedUrls.local[0]}?debug`;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const data = (file, type) => `data:${type};base64,${readFileSync(file).toString('base64')}`;

async function open(viewport, scale, phone = true) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport, deviceScaleFactor: scale, hasTouch: phone, isMobile: phone });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', String(e)));
  await page.goto(url);
  await page.waitForFunction(() => window.__hit);
  await wait(500);
  return page;
}
const save = async (page, name) => {
  await page.evaluate(() => document.activeElement?.blur());
  await page.addStyleTag({ content: '#toast { display: none !important; }' });
  await page.screenshot({ path: `${OUT}${name}.png` });
  await page.context().close();
};
async function viz(page) {
  await page
    .locator('#nav button[data-go="kit"]')
    .click()
    .catch(() => {});
  await page.locator('#viz').click();
  await wait(800);
  await page.addStyleTag({ content: '#vizbar, #dock, #vizhint { visibility: hidden !important; }' });
  await page.evaluate(() => {
    for (let i = 0; i < 8; i++) window.__hit.lights.beat(true);
  });
  const hit = (v, vel = 1) => page.evaluate(([v, vel]) => window.__hit.lights.hit(v, vel), [v, vel]);
  for (let i = 0; i < 6; i++) {
    for (const [v, vel] of [
      ['kick', 0.9],
      ['hatC', 0.6],
      ['snare', 0.9],
      ['hatC', 0.6],
    ]) {
      await hit(v, vel);
      await wait(220);
    }
  }
  for (const v of ['kick', 'snare', 'tom1', 'floor', 'hatO']) await hit(v, 0.85);
  await wait(110);
}

const PHONE = { width: 360, height: 720 };
try {
  // Phone 1: a page of music.
  let p = await open(PHONE, 3);
  await p.locator('#parts [data-part="show"]').click();
  await p.locator('#book .row[data-id="S3"]').click();
  await wait(700);
  await save(p, 'phone-1');

  // Phone 2: the painted kit, being played.
  p = await open(PHONE, 3);
  await p.locator('#nav button[data-go="kit"]').click();
  await wait(700);
  await p.evaluate(() => window.__hit.kit.play('kick', 1));
  await wait(250);
  for (const k of ['KeyA', 'KeyS', 'KeyD']) {
    await p.keyboard.press(k);
    await wait(140);
  }
  await save(p, 'phone-2');

  // Phone 3: the visualiser.
  p = await open(PHONE, 3);
  await viz(p);
  await save(p, 'phone-3');

  // Phone 4: the book.
  p = await open(PHONE, 3);
  await save(p, 'phone-4');

  // Phone 5: just the notes.
  p = await open(PHONE, 3);
  await p.locator('#parts [data-part="show"]').click();
  await p.locator('#book .row[data-id="S4"]').click();
  await wait(500);
  await p.locator('#justnotes').click();
  await wait(900);
  await p.addStyleTag({ content: '#unclean { opacity: 0 !important; }' });
  await save(p, 'phone-5');

  // Tablets, on their side: the whole desk, then the visualiser.
  p = await open({ width: 1280, height: 800 }, 2, false);
  await p.locator('#book .row[data-id="S3"]').click();
  await wait(800);
  await save(p, 'tablet-1');
  p = await open({ width: 1280, height: 800 }, 2, false);
  await viz(p);
  await save(p, 'tablet-2');

  // The feature graphic: the share card's look, at Play's size. No text that small screens would lose.
  const kit = data(new URL('../src/assets/kit-painted.webp', import.meta.url).pathname, 'image/webp');
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
  const g = await ctx.newPage();
  await g.setContent(
    `<!doctype html><meta charset="utf-8"><style>
* { box-sizing: border-box; margin: 0; }
body { width: 1024px; height: 500px; overflow: hidden; position: relative; background: #421454; color: #fff;
  font-family: "Avenir Next", Avenir, "Helvetica Neue", Arial, sans-serif; }
.wash { position: absolute; border-radius: 50%; filter: blur(60px); opacity: .6; }
.w1 { width: 680px; height: 520px; left: 440px; top: -110px; background: radial-gradient(#802C62, transparent 70%); }
.w2 { width: 420px; height: 380px; left: -150px; top: 280px; background: radial-gradient(#802C62, transparent 70%); }
h1 { position: absolute; left: 56px; top: 150px; font-size: 96px; font-weight: 800; line-height: .88; letter-spacing: -.045em; }
.kit { position: absolute; left: 430px; bottom: -18px; width: 610px; filter: drop-shadow(0 22px 28px #14051caa); }
</style><div class="wash w1"></div><div class="wash w2"></div><img class="kit" src="${kit}"><h1>Hit things.<br>On time.</h1>`,
    { waitUntil: 'load' },
  );
  await g.screenshot({ path: `${OUT}feature-graphic.png`, omitBackground: false });
  await ctx.close();

  copyFileSync(new URL('../public/icon-512.png', import.meta.url).pathname, `${OUT}icon-512.png`);
  console.log('saved to', OUT);
} finally {
  await browser.close();
  await server.close();
}
