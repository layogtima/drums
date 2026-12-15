// Where the time goes: draws per second and the cost of each draw, at rest and while drums are hit.
// Run `pnpm build` first. Usage: node scripts/perf.mjs
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const server = await preview({ preview: { port: 4339, strictPort: false }, logLevel: 'silent' });
const url = `${server.resolvedUrls.local[0]}?debug`;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function measure(label, viewport, scale, phone, setup) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport, deviceScaleFactor: scale, hasTouch: phone, isMobile: phone });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', String(e)));
  await page.goto(url);
  await page.waitForFunction(() => window.__hit);
  if (setup) await setup(page);
  await wait(2500);
  await page.evaluate(() => {
    const h = window.__hit;
    const t = (window.__t = { room: [], kit: [], frames: [], viz: [] });
    const wrap = (obj, name, key) => {
      const f = obj[name].bind(obj);
      obj[name] = (...a) => {
        const s = performance.now();
        const r = f(...a);
        t[key].push(performance.now() - s);
        return r;
      };
    };
    wrap(h.room, 'draw', 'room');
    wrap(h.kit, 'draw', 'kit');
    if (h.lights?.draw) wrap(h.lights, 'draw', 'viz');
    let last = performance.now();
    const loop = (now) => {
      t.frames.push(now - last);
      last = now;
      if (!window.__stop) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  const m0 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  // 3 s at rest, then 3 s of hits, eight a second.
  await wait(3000);
  const rest = await page.evaluate(() => {
    const t = window.__t;
    const r = { room: t.room.splice(0), kit: t.kit.splice(0), viz: t.viz.splice(0), frames: t.frames.splice(0) };
    return r;
  });
  const hits = ['kick', 'hatC', 'snare', 'hatC', 'kick', 'tom1', 'snare', 'crashL'];
  for (let i = 0; i < 24; i++) {
    await page.evaluate(
      (v) => {
        const h = window.__hit;
        if (h.state().viz) h.lights.hit(v, 0.9);
        else h.kit.show(v, 0.9);
      },
      hits[i % 8],
    );
    await wait(125);
  }
  const busy = await page.evaluate(() => {
    const t = window.__t;
    window.__stop = true;
    return { room: t.room, kit: t.kit, viz: t.viz, frames: t.frames };
  });
  const sharpness = await page.evaluate(() =>
    (document.getElementById('stage').width / innerWidth / Math.min(devicePixelRatio, 2)).toFixed(2),
  );
  const m1 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const stat = (a) =>
    a.length
      ? `${a.length.toString().padStart(3)} draws, avg ${(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2)} ms, max ${Math.max(...a).toFixed(1)} ms`
      : '  0 draws';
  const fr = (a) => {
    const s = [...a].sort((x, y) => x - y);
    return `${(1000 / (a.reduce((x, y) => x + y, 0) / a.length)).toFixed(0)} fps, worst ${s[s.length - 1].toFixed(0)} ms, ${a.filter((x) => x > 25).length} frames over 25 ms`;
  };
  console.log(`\n${label}  (stage drawn at ${sharpness} of full sharpness after the hits)`);
  for (const [k, v] of [
    ['rest', rest],
    ['hits', busy],
  ]) {
    console.log(`  ${k}: ${fr(v.frames)}`);
    console.log(`        room ${stat(v.room)}`);
    console.log(`        kit  ${stat(v.kit)}`);
    if (v.viz.length) console.log(`        viz  ${stat(v.viz)}`);
  }
  const d = (k) => (m1[k] - m0[k]).toFixed(2);
  console.log(
    `  over 6 s: script ${d('ScriptDuration')} s, style ${d('RecalcStyleDuration')} s, layout ${d('LayoutDuration')} s, all tasks ${d('TaskDuration')} s`,
  );
  await ctx.close();
}

try {
  await measure('desk 1440×900 @2x', { width: 1440, height: 900 }, 2, false);
  await measure('phone 390×844 @3x, kit', { width: 390, height: 844 }, 3, true, (p) => p.locator('#nav [data-go="kit"]').tap());
  await measure('phone 390×844 @3x, page', { width: 390, height: 844 }, 3, true, (p) => p.locator('#nav [data-go="sheet"]').tap());
  await measure('desk visualiser', { width: 1440, height: 900 }, 2, false, (p) => p.evaluate(() => window.__hit.setViz(true)));
} finally {
  await browser.close();
  await server.close();
}
