// Moving pictures and stills for the README, saved to ../docs/media/.
// Run `pnpm build` first. Needs Google Chrome and ffmpeg.
// Usage: node scripts/readme-media.mjs            (everything)
//        node scripts/readme-media.mjs desk viz   (only some)
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const OUT = new URL('../../docs/media/', import.meta.url).pathname;
const TMP = new URL('../.cache/readme-media/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });

const server = await preview({ preview: { port: 4334, strictPort: false }, logLevel: 'silent' });
const url = `${server.resolvedUrls.local[0]}?debug`;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const only = process.argv.slice(2);
const want = (name) => !only.length || only.includes(name);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ff = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args]);

async function open(viewport, { phone = false, video = false, scale = 2 } = {}) {
  const ctx = await browser.newContext({
    ignoreHTTPSErrors: true, viewport, deviceScaleFactor: video ? 1 : scale, hasTouch: phone, isMobile: phone,
    ...(video ? { recordVideo: { dir: TMP, size: viewport } } : {}),
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', String(e)));
  await page.goto(url);
  await page.waitForFunction(() => window.__hit);
  return page;
}
const still = async (page, name) => {
  await page.evaluate(() => document.activeElement?.blur());
  await page.screenshot({ path: `${OUT}${name}.jpg`, type: 'jpeg', quality: 88 });
};

// Close the page, then turn its recording into an animated WebP (for the README)
// and an MP4 (for anyone who wants the video), cut to [from, from + length] seconds.
async function clip(page, name, from, length, width, { fps = 20, quality = 72 } = {}) {
  const video = page.video();
  await page.context().close();
  const raw = `${TMP}${name}.webm`;
  await video.saveAs(raw);
  const cut = ['-ss', String(from), '-t', String(length), '-i', raw];
  ff(...cut, '-vf', `fps=${fps},scale=${width}:-2:flags=lanczos`, '-c:v', 'libwebp_anim', '-quality', String(quality), '-compression_level', '4', '-loop', '0', `${OUT}${name}.webp`);
  ff(...cut, '-vf', `fps=30,scale=${width}:-2:flags=lanczos`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-preset', 'slow', '-movflags', '+faststart', '-an', `${OUT}${name}.mp4`);
}

const setOpt = (page, opt, on) => page.evaluate(([opt, on]) => {
  const b = document.querySelector(`[data-opt="${opt}"]`);
  if (b && (b.getAttribute('aria-pressed') === 'true') !== on) b.click();
}, [opt, on]);

// The banner: the book's own pages fanned out beside the painted kit, on the cover's purple.
// Uses the A4 PDF in ../out/, so build the booklet first if it has changed.
async function banner() {
  const pdf = new URL('../../out/hit-things-on-time-A4.pdf', import.meta.url).pathname;
  const img = (file, type) => `data:${type};base64,${readFileSync(file).toString('base64')}`;
  const pageOf = (n) => {
    execFileSync('pdftoppm', ['-r', '150', '-jpeg', '-jpegopt', 'quality=92', '-f', String(n), '-l', String(n), '-singlefile', pdf, `${TMP}p${n}`]);
    return img(`${TMP}p${n}.jpg`, 'image/jpeg');
  };
  const kitArt = img(new URL('../src/assets/kit-painted.webp', import.meta.url).pathname, 'image/webp');
  const html = `<!doctype html><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1600px; height: 800px; overflow: hidden; position: relative; background: #421454;
    font-family: "Avenir Next", Avenir, "Helvetica Neue", sans-serif; color: #fff; }
  .wash { position: absolute; border-radius: 50%; filter: blur(60px); opacity: .55; }
  .w1 { width: 760px; height: 620px; left: 760px; top: -200px; background: radial-gradient(#802C62, transparent 70%); }
  .w2 { width: 520px; height: 460px; left: -160px; top: 470px; background: radial-gradient(#802C62, transparent 70%); }
  .w3 { width: 380px; height: 300px; left: 1240px; top: 520px; background: radial-gradient(#FF5B4255, transparent 70%); }
  .grain { position: absolute; inset: 0; filter: url(#paper); opacity: .14; mix-blend-mode: soft-light; }
  .copy { position: absolute; left: 96px; top: 170px; width: 760px; }
  .kicker { font-size: 15px; font-weight: 700; letter-spacing: .24em; text-transform: uppercase; color: #FFD749; }
  h1 { font-size: 112px; font-weight: 800; line-height: .88; letter-spacing: -.045em; margin: 26px 0 30px -4px; }
  .line { font-size: 26px; font-weight: 600; line-height: 1.3; color: #FF5B42; max-width: 520px; }
  .foot { position: absolute; left: 96px; bottom: 72px; font-size: 16px; font-weight: 600; letter-spacing: .08em; color: #ffffffb0; }
  .foot b { color: #FFD749; font-weight: 700; }
  .pg { position: absolute; width: 300px; box-shadow: 0 30px 60px #14051c99, 0 4px 12px #14051c66; border-radius: 3px; }
  .a { left: 1220px; top: 40px; transform: rotate(7deg); }
  .b { left: 1015px; top: 26px; transform: rotate(-2deg); }
  .c { left: 790px; top: 60px; transform: rotate(-9deg); }
  .kit { position: absolute; left: 1010px; top: 405px; width: 560px; filter: drop-shadow(0 26px 30px #14051caa); }
  </style>
  <svg width="0" height="0" style="position:absolute"><filter id="paper"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" seed="4"/><feColorMatrix type="saturate" values="0"/></filter></svg>
  <div class="wash w1"></div><div class="wash w2"></div><div class="wash w3"></div>
  <img class="pg a" src="${pageOf(20)}"><img class="pg b" src="${pageOf(19)}"><img class="pg c" src="${pageOf(1)}">
  <img class="kit" src="${kitArt}">
  <div class="grain"></div>
  <div class="copy"><p class="kicker">A drum book + a practice room</p><h1>Hit things.<br>On time.</h1>
  <p class="line">Twenty-four pages to print. An app that plays along, and listens back.</p></div>
  <p class="foot"><b>drums.layogtima.com</b> &nbsp;·&nbsp; free &nbsp;·&nbsp; copyleft &nbsp;·&nbsp; print as many as you like</p>`;
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 800 }, deviceScaleFactor: 1.5 })).newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.screenshot({ path: `${OUT}banner.jpg`, type: 'jpeg', quality: 86 });
  await page.context().close();
}

try {
  if (want('banner')) await banner();

  // 1. The desk: Glitterball with the demo on. Notation, playhead, the painted kit answering.
  if (want('desk')) {
    const page = await open({ width: 1440, height: 900 }, { video: true });
    await page.locator('#parts [data-part="show"]').click();
    await page.locator('#book .row[data-id="S3"]').click();
    await page.keyboard.press('BracketLeft');
    await page.locator('#tempos [data-bpm]').nth(3).click();
    await setOpt(page, 'demo', true);
    await setOpt(page, 'countIn', false);
    await wait(1200);
    await page.locator('#play').click();
    await wait(9500);
    await page.locator('#play').click();
    await clip(page, 'desk', 1.6, 7, 1100, { fps: 15, quality: 70 });
    const s = await open({ width: 1440, height: 900 });
    await still(s, 'desk');
    await s.close();
  }

  // 2. The visualiser, driven by Motor City.
  if (want('viz')) {
    const page = await open({ width: 960, height: 960 }, { video: true });
    await page.locator('#parts [data-part="show"]').click();
    await page.locator('#book .row[data-id="S4"]').click();
    await page.locator('#tempos [data-bpm]').nth(3).click();
    await setOpt(page, 'demo', true);
    await setOpt(page, 'countIn', false);
    await page.evaluate(() => window.__hit.setViz(true));
    await page.addStyleTag({ content: '#vizbar, #dock, #toast { opacity: 0 !important; }' });
    await wait(1500);
    await page.evaluate(() => document.querySelector('#play').click());
    await wait(10000);
    await clip(page, 'visualiser', 2.2, 6, 540, { fps: 15, quality: 55 });
  }

  // 3. A phone, tapping the painted kit.
  if (want('phone')) {
    const page = await open({ width: 390, height: 844 }, { phone: true, video: true });
    await page.locator('#nav button[data-go="kit"]').click();
    await wait(2200);
    const beat = [['kick', 'hatC'], ['hatC'], ['snare', 'hatC'], ['hatC'], ['kick', 'hatC'], ['kick', 'hatC'], ['snare', 'hatC'], ['tom1']];
    for (let bar = 0; bar < 3; bar++) {
      for (const step of beat) {
        await page.evaluate((vs) => vs.forEach((v) => window.__hit.kit.play(v, 0.9)), step);
        await wait(230);
      }
    }
    for (const v of ['tom1', 'tom2', 'floor', 'floor', 'crashL']) {
      await page.evaluate((v) => window.__hit.kit.play(v, 1), v);
      await wait(v === 'crashL' ? 900 : 180);
    }
    await clip(page, 'phone-kit', 2.0, 7, 360, { fps: 15, quality: 60 });
  }

  // 4. Phone stills: the book, a page, the kit.
  if (want('stills')) {
    const book = await open({ width: 390, height: 844 }, { phone: true, scale: 2 });
    await wait(600);
    await still(book, 'phone-book');
    await book.locator('#parts [data-part="show"]').click();
    await book.locator('#book .row[data-id="S3"]').click();
    await wait(800);
    await still(book, 'phone-page');
    await book.locator('#nav button[data-go="kit"]').click();
    await wait(900);
    await book.evaluate(() => { window.__hit.kit.play('kick', 1); window.__hit.kit.play('crashL', 0.9); });
    await wait(260);
    await book.evaluate(() => window.__hit.kit.play('snare', 1));
    await wait(120);
    await still(book, 'phone-kit');
    await book.close();
  }
  console.log('saved to', OUT, readdirSync(OUT).join(' '));
} finally {
  await browser.close();
  await server.close();
  rmSync(TMP, { recursive: true, force: true });
}
