// Stills of the visualiser in a few states, at phone and desktop size, for looking at.
// Run `pnpm build` first. Usage: node scripts/vizshots.mjs [outDir]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const OUT = process.argv[2] ?? 'smoke-shots/viz';
mkdirSync(OUT, { recursive: true });
const server = await preview({ preview: { port: 4331, strictPort: false }, logLevel: 'silent' });
const url = `${server.resolvedUrls.local[0]}?debug`;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  for (const [name, viewport, scale] of [
    ['desk', { width: 1440, height: 900 }, 1],
    ['phone', { width: 390, height: 844 }, 2],
  ]) {
    const page = await (await browser.newContext({ ignoreHTTPSErrors: true, viewport, deviceScaleFactor: scale })).newPage();
    page.on('pageerror', (e) => console.log('pageerror', String(e)));
    page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && console.log(m.type(), m.text()));
    await page.goto(url);
    await page.waitForFunction(() => window.__hit);
    if (name === 'phone') await page.locator('#nav button[data-go="kit"]').click();
    await page.locator('#viz').click();
    await wait(1500);
    console.log(name, await page.evaluate(() => ({ deep: window.__hit.state().deep, cls: document.body.className })));
    const shot = (n) => page.screenshot({ path: `${OUT}/${name}-${n}.png` });
    const hit = (v, vel = 1) => page.evaluate(([v, vel]) => window.__hit.lights.hit(v, vel), [v, vel]);
    await shot('1-rest');
    await hit('kick');
    await wait(60);
    await shot('2-kick');
    await wait(900);
    await hit('snare');
    await wait(90);
    await shot('3-snare');
    await wait(900);
    await hit('tom1');
    await hit('tom2');
    await hit('floor');
    await hit('hatO');
    await wait(80);
    await shot('4-toms-hat');
    await wait(900);
    await hit('crashL');
    await wait(120);
    await shot('5-crash');
    await wait(1100);
    await shot('6-plunge');
    await wait(3000);
    // the camera's stages
    for (let s = 1; s <= 2; s++) {
      await page.evaluate(() => {
        for (let i = 0; i < 4; i++) window.__hit.lights.beat(true);
      });
      await wait(2200);
      await hit('kick', 0.8);
      await hit('snare', 0.7);
      await wait(70);
      await shot(`7-stage${s}`);
    }
    if (name === 'desk') {
      await page.evaluate(() => document.getElementById('vizlook').click());
      await page.evaluate(() => {
        for (let i = 0; i < 8; i++) window.__hit.lights.beat(true);
      });
      await wait(3000);
      await shot('8-ours-rest');
      await hit('kick');
      await hit('snare');
      await hit('tom1');
      await hit('hatO');
      await wait(80);
      await shot('8-ours');
      // how fast it draws
      console.log(
        'desk fps',
        await page.evaluate(
          () =>
            new Promise((res) => {
              let n = 0;
              const t0 = performance.now();
              const f = () => {
                n++;
                if (performance.now() - t0 < 2000) requestAnimationFrame(f);
                else res(Math.round(n / 2));
              };
              requestAnimationFrame(f);
            }),
        ),
      );
    }
    await page.close();
  }
} finally {
  const { execSync } = await import('node:child_process');
  const sheet = (out, files, w, layout) =>
    execSync(
      `ffmpeg -v error -y ${files.map((f) => `-i ${OUT}/${f}.png`).join(' ')} -filter_complex "${files.map((_, i) => `[${i}]scale=${w}:-2[s${i}]`).join(';')};${files.map((_, i) => `[s${i}]`).join('')}xstack=inputs=${files.length}:layout=${layout}" -frames:v 1 ${OUT}/${out}.png`,
    );
  sheet('desk-sheet-a', ['desk-1-rest', 'desk-2-kick', 'desk-3-snare', 'desk-4-toms-hat'], 720, '0_0|w0_0|0_h0|w0_h0');
  sheet('desk-sheet-b', ['desk-5-crash', 'desk-6-plunge', 'desk-7-stage1', 'desk-7-stage2'], 720, '0_0|w0_0|0_h0|w0_h0');
  sheet(
    'phone-sheet',
    ['phone-1-rest', 'phone-2-kick', 'phone-3-snare', 'phone-4-toms-hat', 'phone-5-crash', 'phone-7-stage2'],
    390,
    '0_0|w0_0|w0+w1_0|w0+w1+w2_0|w0+w1+w2+w3_0|w0+w1+w2+w3+w4_0',
  );
  sheet('ours-sheet', ['desk-8-ours-rest', 'desk-8-ours'], 720, '0_0|w0_0');
  await browser.close();
  await server.close();
}
