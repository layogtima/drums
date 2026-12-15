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
const card = `<!doctype html><meta charset="utf-8"><style>
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; overflow: hidden; position: relative; background: #421454; color: #fff;
  font-family: "Avenir Next", Avenir, "Helvetica Neue", Arial, sans-serif; }
.wash { position: absolute; border-radius: 50%; filter: blur(50px); opacity: .55; }
.w1 { width: 620px; height: 520px; left: 600px; top: -170px; background: radial-gradient(#802C62, transparent 70%); }
.w2 { width: 420px; height: 380px; left: -140px; top: 380px; background: radial-gradient(#802C62, transparent 70%); }
.copy { position: absolute; left: 64px; top: 92px; width: 600px; }
.kicker { font-size: 15px; font-weight: 700; letter-spacing: .22em; text-transform: uppercase; color: #FFD749; }
h1 { font-size: 96px; font-weight: 800; line-height: .9; letter-spacing: -.045em; margin: 22px 0 26px -3px; }
.line { font-size: 25px; font-weight: 600; line-height: 1.3; color: #FF5B42; max-width: 500px; }
.foot { position: absolute; left: 64px; bottom: 58px; font-size: 18px; font-weight: 700; letter-spacing: .06em; color: #FFD749; }
.pg { position: absolute; width: 210px; box-shadow: 0 24px 48px #14051c99, 0 4px 10px #14051c66; border-radius: 3px; }
.a { left: 900px; top: 60px; transform: rotate(6deg); }
.b { left: 720px; top: 52px; transform: rotate(-7deg); }
.kit { position: absolute; left: 690px; top: 300px; width: 450px; filter: drop-shadow(0 20px 24px #14051caa); }
</style>
<div class="wash w1"></div><div class="wash w2"></div>
<img class="pg a" src="${page(19)}"><img class="pg b" src="${page(1)}">
<img class="kit" src="${kit}">
<div class="copy"><p class="kicker">A drum book + a practice room</p><h1>Hit things.<br>On time.</h1>
<p class="line">A free book to print, and an app that plays along and listens back.</p></div>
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
