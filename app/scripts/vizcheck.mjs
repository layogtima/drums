// Measures the visualiser instead of looking at it: steps it frame by frame at a steady
// 60 frames a second, plays drum hits at set frames, reads back how bright each frame is,
// and checks that it is calm at rest, never flashes, and still answers every drum.
// Run `pnpm build` first. Usage: node scripts/vizcheck.mjs
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const server = await preview({ preview: { port: 4333, strictPort: false }, logLevel: 'silent' });
const url = `${server.resolvedUrls.local[0]}?debug`;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
let failures = 0;
const check = (name, ok, detail) => {
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}  (${detail})`);
};

try {
  const page = await (
    await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })
  ).newPage();
  page.on('pageerror', (e) => console.log('pageerror', String(e)));
  await page.goto(url);
  await page.waitForFunction(() => window.__hit);
  await page.locator('#viz').click();
  await page.waitForTimeout(300);
  if (!(await page.evaluate(() => window.__hit.state().deep))) throw new Error('no WebGL 2 here: nothing to measure');

  /** Run `frames` frames; `hits` maps a frame number to voices. Returns per-frame brightness. */
  const run = (frames, hits = {}, neon = true) =>
    page.evaluate(
      ([frames, hits, neon]) => {
        const h = window.__hit;
        h.frozen = true;
        const L = h.lights;
        L.neon = neon;
        const out = [];
        for (let f = 0; f < frames; f++) {
          for (const v of hits[f] ?? []) L.hit(v, 1);
          L.hear(null, null);
          L.step(1 / 60);
          L.draw(null, innerWidth, innerHeight, 1);
          const m = L.measure();
          out.push({ mean: m.mean, tiles: m.tiles, swell: L.debug.swell });
        }
        return out;
      },
      [frames, hits, neon],
    );

  const stats = (fr) => {
    let step = 0;
    let tileStep = 0;
    let swing = 0;
    let flashes = 0;
    for (let i = 1; i < fr.length; i++) {
      step = Math.max(step, Math.abs(fr[i].mean - fr[i - 1].mean));
      for (let t = 0; t < 16; t++) tileStep = Math.max(tileStep, Math.abs(fr[i].tiles[t] - fr[i - 1].tiles[t]));
    }
    for (let t = 0; t < 16; t++) {
      const y = fr.map((f) => f.tiles[t]);
      for (let i = 0; i + 15 <= y.length; i++) {
        const w = y.slice(i, i + 15);
        swing = Math.max(swing, Math.max(...w) - Math.min(...w));
      }
      // A flash, as the accessibility rules count it: brighter by 0.1 or more and back down
      // again by as much (or the other way round), both within half a second. A slow rise and
      // fall as something drifts across a tile is not one.
      const seen = new Set();
      for (let i = 0; i < y.length; i++) {
        const w = y.slice(i, i + 30);
        for (const sign of [1, -1]) {
          let p = 0;
          for (let j = 1; j < w.length; j++) if (sign * w[j] > sign * w[p]) p = j;
          const before = w.slice(0, p + 1).map((v) => sign * (w[p] - v));
          const after = w.slice(p).map((v) => sign * (w[p] - v));
          if (Math.max(...before) >= 0.1 && Math.max(...after) >= 0.1 && !seen.has(`${sign}${i + p}`)) {
            seen.add(`${sign}${i + p}`);
            flashes++;
          }
        }
      }
    }
    const means = fr.map((f) => f.mean);
    return {
      step,
      tileStep,
      swing,
      flashes,
      range: Math.max(...means) - Math.min(...means),
      meanLevel: means.reduce((a, b) => a + b, 0) / means.length,
    };
  };
  const f3 = (x) => x.toFixed(3);

  for (const neon of [true, false]) {
    const look = neon ? 'neon' : 'ours';
    // A. at rest
    await run(240, {}, neon);
    const rest = await run(360, {}, neon);
    const r = stats(rest);
    const sw = rest.map((f) => f.swell);
    check(
      `${look}: calm at rest`,
      r.range <= 0.02 && r.step <= 0.003,
      `brightness range ${f3(r.range)}, largest step ${f3(r.step)}, mean ${f3(r.meanLevel)}`,
    );
    check(
      `${look}: alive at rest`,
      Math.max(...sw) - Math.min(...sw) > 0.005,
      `heartbeat swell range ${f3(Math.max(...sw) - Math.min(...sw))}`,
    );

    // B. four hits a second, then eighth-note hats with a crash every half second
    const four = {};
    const pattern = ['kick', 'hatC', 'snare', 'hatC'];
    for (let i = 0; i < 16; i++) four[i * 15] = [pattern[i % 4]];
    const b = stats(await run(240, four, neon));
    check(
      `${look}: no flash at four hits a second`,
      b.flashes === 0 && b.step <= 0.012 && b.tileStep <= 0.03,
      `flashes ${b.flashes}, largest frame step ${f3(b.step)}, largest tile step ${f3(b.tileStep)}, tile swing in a quarter second ${f3(b.swing)}`,
    );
    await run(240, {}, neon);
    const busy = {};
    for (let i = 0; i < 32; i++) busy[i * 7] = i % 4 === 0 ? ['hatC', 'crashL', 'kick'] : i % 2 ? ['hatC'] : ['hatC', 'snare'];
    const c = stats(await run(224, busy, neon));
    check(
      `${look}: no flash when it is busy`,
      c.flashes === 0 && c.step <= 0.012 && c.tileStep <= 0.03,
      `flashes ${c.flashes}, largest frame step ${f3(c.step)}, largest tile step ${f3(c.tileStep)}, tile swing ${f3(c.swing)}`,
    );
    await run(300, {}, neon);

    // C. each drum answers, and within three frames
    if (neon) {
      for (const v of ['kick', 'snare', 'hatC', 'tom1', 'tom2', 'floor', 'crashL', 'ride']) {
        await run(200, {}, neon);
        const fr = await run(30, { 1: [v] }, neon);
        const base = fr[0].tiles;
        const diff = (i) => fr[i].tiles.reduce((a, t, k) => a + Math.abs(t - base[k]), 0);
        const by3 = diff(3);
        const peak = Math.max(...fr.map((_, i) => diff(i)));
        // The crash also draws the camera in, slowly, so its peak comes late; it only has to have started.
        check(`answers ${v}`, by3 > 0.05 && (v === 'crashL' || by3 >= 0.3 * peak), `change by frame 3 ${f3(by3)}, at its peak ${f3(peak)}`);
      }
    }
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(failures ? `\n${failures} check(s) failed` : '\nall visualiser checks passed');
process.exitCode = failures ? 1 : 0;
