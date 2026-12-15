// Share image and app icons, written to public/ so the site serves them.
//   og.jpg                1200×630, for link previews (Open Graph, X, messaging apps)
//   apple-touch-icon.png  180×180, for an iPhone's Home Screen (it ignores SVG icons)
//   icon-192.png, icon-512.png   for the web app manifest (both safe to mask)
//   favicon.ico           32×32, for browsers that do not take the SVG favicon
// Uses the A4 PDF in ../out/ for the book's cover, so build the booklet first if it has changed.
// Needs Google Chrome, poppler (pdftoppm) and ffmpeg. Usage: node scripts/share-media.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const PUB = new URL('../public/', import.meta.url).pathname;
const TMP = mkdtempSync(join(tmpdir(), 'share-media-'));
const pdf = new URL('../../out/hit-things-on-time-A4.pdf', import.meta.url).pathname;
const data = (file, type) => `data:${type};base64,${readFileSync(file).toString('base64')}`;
const page = (n) => {
  execFileSync('pdftoppm', ['-r', '110', '-jpeg', '-jpegopt', 'quality=92', '-f', String(n), '-l', String(n), '-singlefile', pdf, join(TMP, `p${n}`)]);
  return data(join(TMP, `p${n}.jpg`), 'image/jpeg');
};
const kit = data(new URL('../src/assets/kit-painted.webp', import.meta.url).pathname, 'image/webp');

// Everything written on the card is repeated in og:image:alt in index.html: change both together.
// One thing to look at (the kit), one thing to read (the title), one thing to type (the address).
const card = `<!doctype html><meta charset="utf-8"><style>
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; overflow: hidden; position: relative; background: #421454; color: #fff;
  font-family: "Avenir Next", Avenir, "Helvetica Neue", Arial, sans-serif; }
.wash { position: absolute; border-radius: 50%; filter: blur(60px); opacity: .6; }
.w1 { width: 760px; height: 600px; left: 520px; top: -120px; background: radial-gradient(#802C62, transparent 70%); }
.w2 { width: 460px; height: 420px; left: -160px; top: 360px; background: radial-gradient(#802C62, transparent 70%); }
h1 { position: absolute; left: 62px; top: 64px; font-size: 112px; font-weight: 800; line-height: .88; letter-spacing: -.045em; }
.foot { position: absolute; left: 66px; bottom: 56px; font-size: 22px; font-weight: 700; letter-spacing: .04em; color: #FFD749; }
.pg { position: absolute; left: 935px; top: 34px; width: 205px; transform: rotate(7deg); border-radius: 3px;
  box-shadow: 0 24px 48px #14051c99, 0 4px 10px #14051c66; }
.kit { position: absolute; left: 470px; bottom: -22px; width: 710px; filter: drop-shadow(0 24px 30px #14051caa); }
</style>
<div class="wash w1"></div><div class="wash w2"></div>
<img class="kit" src="${kit}">
<h1>Hit things.<br>On time.</h1>
<p class="foot">drums.layogtima.com</p>`;

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await p.setContent(card, { waitUntil: 'load' });
  await p.screenshot({ path: join(PUB, 'og.jpg'), type: 'jpeg', quality: 86 });

  // The icon, drawn at each size it is needed in. Its dots sit well inside the middle 80%, so it masks safely.
  const icon = data(join(PUB, 'icon.svg'), 'image/svg+xml');
  for (const [name, size] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512], ['favicon-32.png', 32]]) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<style>*{margin:0}</style><img src="${name === 'favicon-32.png' ? data(join(PUB, 'favicon.svg'), 'image/svg+xml') : icon}" width="${size}" height="${size}" style="display:block">`, { waitUntil: 'load' });
    await p.screenshot({ path: join(name === 'favicon-32.png' ? TMP : PUB, name), omitBackground: true });
  }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(TMP, 'favicon-32.png'), join(PUB, 'favicon.ico')]);
  console.log('wrote og.jpg, apple-touch-icon.png, icon-192.png, icon-512.png and favicon.ico to public/');
} finally {
  await browser.close();
  rmSync(TMP, { recursive: true, force: true });
}
