// End-to-end smoke test: drives the built app in headless Chrome at phone size, with
// real taps and a fake microphone playing a recording of steady hits, and checks what
// the app shows, plays and hears. Run `pnpm build` first, then `pnpm smoke`.

import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const SHOTS = process.env.SMOKE_SHOTS ?? 'smoke-shots';
const PHONE = { width: 390, height: 844 };

let failures = 0;
function check(name, ok, detail = '') {
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
}

/** Six seconds of a hit every 0.75 s (80 bpm), as a WAV for Chrome's fake microphone. It loops. */
function hitsWav(path) {
  const sr = 48000;
  const n = sr * 6;
  const pcm = new Int16Array(n);
  let seed = 11;
  for (let h = 0; h < 8; h++) {
    const start = Math.round(h * 0.75 * sr);
    for (let i = 0; i < sr * 0.12; i++) {
      seed = (seed * 16807) % 2147483647;
      const t = i / sr;
      const v = ((seed / 2147483647) * 2 - 1) * 0.5 + Math.sin(2 * Math.PI * 190 * t) * 0.5;
      pcm[start + i] = Math.round(v * Math.min(1, t / 0.001) * Math.exp(-t / 0.035) * 0.7 * 32767);
    }
  }
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + n * 2, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(sr, 24);
  head.writeUInt32LE(sr * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(n * 2, 40);
  writeFileSync(path, Buffer.concat([head, Buffer.from(pcm.buffer)]));
}

mkdirSync(SHOTS, { recursive: true });
const wav = resolve(SHOTS, 'hits.wav');
hitsWav(wav);

const server = await preview({ preview: { port: 4327, strictPort: false }, logLevel: 'silent' });
const url = `${server.resolvedUrls.local[0]}?debug`;
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: [
    '--autoplay-policy=no-user-gesture-required',
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    `--use-file-for-fake-audio-capture=${wav}`,
  ],
});

/**
 * Wait until something is true on the page, for up to `ms`. Running out of time isn't an error
 * here: the check that follows says what was wrong.
 */
const until = (p, fn, ms = 10_000, arg = null) =>
  p.waitForFunction(fn, arg, { timeout: ms, polling: 50 }).then(
    () => true,
    () => false,
  );
/** True once the music is this many beats past the count-in. */
const pastBeat = (n) => {
  const { transport, audio } = window.__hit;
  return transport.playing && transport.beatAt(audio.now) > n;
};

try {
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: PHONE,
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    permissions: ['microphone'],
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url);
  const settle = (ms = 300) => page.waitForTimeout(ms);
  const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
  const view = () => page.evaluate(() => document.body.dataset.view);
  const hit = (fn) => page.evaluate(fn);

  // ── the book ────────────────────────────────────────────────────────────
  await settle();
  check('opens on the book', (await view()) === 'book');
  check('lists every exercise, the click and Endless', (await page.locator('#book .row[data-id]').count()) === 106);
  check('no dock on the book', !(await page.locator('#dock').isVisible()));
  await shot('01-book');
  await page.locator('#parts [data-part="drill"]').tap();
  check('filters to one part', (await page.locator('#book .sec:visible').count()) === 5);
  await page.locator('#book .row[data-id="D9"]').scrollIntoViewIfNeeded();
  await settle();
  await shot('02-book-drills');
  await page.locator('#parts [data-part="all"]').tap();
  const pdfs = await page.evaluate(async () =>
    Promise.all(
      [...document.querySelectorAll('#book .paper .dl a')].map(async (a) => {
        const r = await fetch(a.href);
        const head = new Uint8Array(await r.arrayBuffer()).slice(0, 5);
        return r.ok && String.fromCharCode(...head) === '%PDF-';
      }),
    ),
  );
  check('offers the booklet as A4 and Letter PDFs', pdfs.length === 2 && pdfs.every(Boolean));
  check(
    'says which edition the PDFs are, and lists every edition',
    await page.evaluate(
      () =>
        /^This is the \w+ edition\.$/.test(document.querySelector('.paper .ed')?.textContent ?? '') &&
        document.querySelectorAll('.editions li').length >= 2,
    ),
  );
  await page.locator('#about').scrollIntoViewIfNeeded();
  await page.locator('#about').tap();
  await settle();
  check(
    'About opens, credits and all',
    await page.evaluate(() => {
      const d = document.getElementById('aboutbox');
      return (
        d.open &&
        /rahul\.fl_/.test(d.textContent) &&
        /CC BY-SA 4\.0/.test(d.textContent) &&
        /checked by a human/i.test(d.textContent) &&
        !/Claude|Anthropic/.test(d.textContent)
      );
    }),
  );
  await shot('01a-about');
  check(
    'it opens on the dedication',
    await page.evaluate(() => document.querySelector('#aboutbox h2')?.textContent === 'Dedicated to Rahul.'),
  );
  await page.locator('#aboutclose').tap();
  check(
    'it fades out before it shuts',
    await page.evaluate(
      () => document.getElementById('aboutbox').classList.contains('closing') && document.getElementById('aboutbox').open,
    ),
  );
  await page.waitForFunction(() => !document.getElementById('aboutbox').open, null, { timeout: 2000 }).catch(() => {});
  check('and closes', !(await page.evaluate(() => document.getElementById('aboutbox').open)));
  await page.evaluate(() => scrollTo(0, 0));

  // ── a page ──────────────────────────────────────────────────────────────
  await page.locator('#book .row[data-id="D11"]').tap();
  await settle();
  check('opens the page', (await view()) === 'sheet');
  check('draws two lines of notation', (await page.locator('#systems .sys').count()) === 2);
  check('starts at 80', (await page.locator('#bpm b').textContent()) === '80');
  await shot('03-page');

  await page.locator('#faster').tap();
  check('+ goes up five', (await page.locator('#bpm b').textContent()) === '85');
  await page.locator('#tempos [data-bpm="80"]').tap();
  check('a tempo chip sets the tempo', (await page.locator('#bpm b').textContent()) === '80');

  // ── play, with the demo ─────────────────────────────────────────────────
  await page.locator('[data-opt="demo"]').tap();
  await page.locator('#play').tap();
  await settle(900);
  check('counts in', /^[1-4]$/.test((await page.locator('#say').textContent()) ?? ''), await page.locator('#say').textContent());
  await until(page, pastBeat, 10_000, 1);
  const playing = await hit(() => {
    const { transport, audio } = window.__hit;
    return { playing: transport.playing, beat: transport.beatAt(audio.now), peak: audio.scope()?.peak ?? 0 };
  });
  check('is playing past the count-in', playing.playing && playing.beat > 0, `beat ${playing.beat.toFixed(2)}`);
  check('the playhead is on a line', (await page.locator('#systems .sys.on').count()) === 1);
  let loud = 0;
  for (let i = 0; i < 40; i++) {
    loud = Math.max(loud, await hit(() => window.__hit.audio.scope()?.peak ?? 0));
    await page.waitForTimeout(25);
  }
  check('makes sound', loud > 0.02, `peak ${loud.toFixed(3)}`);
  await shot('04-page-playing');

  // ── the kit ─────────────────────────────────────────────────────────────
  await page.locator('#nav [data-go="kit"]').tap();
  await settle(700);
  check('shows the kit', (await view()) === 'kit');
  await shot('05-kit-playing');
  // The acoustic kit is eight megabytes of samples: it goes live once they are all decoded.
  let kitId = '';
  for (let i = 0; i < 60 && kitId !== 'wood'; i++) {
    kitId = await hit(() => window.__hit.audio.kit.id);
    if (kitId !== 'wood') await page.waitForTimeout(250);
  }
  check('the acoustic kit goes live', kitId === 'wood', kitId);
  // The painted kit: it is cut into its pieces, and touching a painted drum plays that drum.
  check(
    'the painting is cut into its pieces',
    await hit(() => !!window.__hit.kit.art && Object.keys(window.__hit.kit.art.layers).length >= 9),
  );
  for (const id of ['snare', 'kick', 'crashL', 'floor']) {
    const at = await page.evaluate((id) => {
      const k = window.__hit.kit,
        p = k.P[id],
        v = k.view;
      return [v.ox + p.x * v.s, v.oy + p.y * v.s];
    }, id);
    const before = await page.evaluate((id) => window.__hit.kit.P[id].hitT, id);
    await page.touchscreen.tap(at[0], at[1]);
    await page.waitForTimeout(60);
    check(`touching the painted ${id} plays it`, (await page.evaluate((id) => window.__hit.kit.P[id].hitT, id)) > before);
  }
  await page.locator('#play').tap();
  check('stops', !(await hit(() => window.__hit.transport.playing)));
  await page.locator('[data-opt="demo"]').tap();

  // ── you are the judge: the page's own switches, over the music ───────────
  await page.locator('#nav [data-go="book"]').tap();
  await page.locator('#book .row[data-id="W1"]').tap();
  await settle(400);
  const bar = await hit(() => {
    const r = (el) => el.getBoundingClientRect();
    const bar = r(document.querySelector('.pagebar'));
    const sys = r(document.getElementById('systems'));
    const last = r(document.getElementById('justnotes'));
    return {
      above: bar.bottom <= sys.top + 1,
      right: Math.round(sys.right - last.right),
      dock: !!document.querySelector('#dock #line'),
      tempos: !!document.querySelector('.pagebar #tempos'),
    };
  });
  check(
    'the page has its switches over the music, on the right',
    bar.above && Math.abs(bar.right) <= 16 && !bar.dock && bar.tempos,
    JSON.stringify(bar),
  );
  await page.locator('#done').tap();
  check(
    'a tempo is marked done by hand, and circled',
    await hit(
      () =>
        document.getElementById('done').getAttribute('aria-pressed') === 'true' &&
        /80 is done/.test(document.getElementById('done').getAttribute('aria-label')) &&
        document.querySelector('#tempos [data-bpm="80"]').classList.contains('cleared') &&
        window.__hit.saved.cleared.W1.includes(80),
    ),
  );
  await page.locator('#done').tap();
  check(
    'and unmarked again',
    await hit(
      () => !window.__hit.saved.cleared.W1.includes(80) && document.getElementById('done').getAttribute('aria-pressed') === 'false',
    ),
  );
  await page.locator('#done').tap();
  await page.locator('#play').tap();
  await until(page, pastBeat, 10_000, 1);
  check('the line follows the music', await hit(() => getComputedStyle(document.querySelector('#systems .head')).display !== 'none'));
  await page.locator('#line').tap();
  await settle(200);
  check(
    'the line can be switched off, and it is remembered',
    await hit(
      () =>
        document.getElementById('systems').classList.contains('unguided') &&
        getComputedStyle(document.querySelector('#systems .head')).display === 'none' &&
        window.__hit.saved.line === false,
    ),
  );
  await shot('06-page-no-line');
  await page.locator('#line').tap();
  check(
    'and on again',
    await hit(() => !document.getElementById('systems').classList.contains('unguided') && window.__hit.saved.line === true),
  );
  // Twice through, with the kit played over it: nothing marks the notes, and nothing gives a verdict.
  await hit(() => {
    const { transport, audio } = window.__hit;
    let next = 0;
    const tick = () => {
      if (!transport.playing) return;
      const beat = transport.beatAt(audio.now - audio.outputLatency);
      if (beat >= next - 0.01) {
        next = Math.floor(beat + 0.011) + 1;
        if (beat >= -0.01) {
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyS' }));
          window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyS' }));
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await until(page, () => (window.__hit.state().session?.passes ?? 0) >= 2, 40_000);
  const played = await hit(() => ({
    passes: window.__hit.state().session?.passes ?? 0,
    marked: document.querySelectorAll('#systems .ok, #systems .early, #systems .late, #systems .miss').length,
    verdict: document.querySelectorAll('#fb, #strip, .verdict').length,
  }));
  check('counts the times through', played.passes >= 2, `${played.passes} passes`);
  check('the notes keep their colour, and nothing passes judgement', played.marked === 0 && played.verdict === 0, JSON.stringify(played));
  await page.locator('#play').tap();

  // ── just the notes ──────────────────────────────────────────────────────
  await page.locator('#justnotes').tap();
  await settle(500);
  const only = () =>
    hit(() => {
      const shown = (el) => !!el && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden';
      const kids = [...document.getElementById('sheet').children].filter(shown);
      return {
        mode: document.body.classList.contains('cleanpage'),
        kids: kids.map((k) => k.id || k.className),
        dock: shown(document.getElementById('dock')),
        nav: shown(document.getElementById('nav')),
      };
    });
  const alone = await only();
  check(
    'just the notes: only the music is on the page',
    alone.mode && alone.kids.length === 1 && alone.kids[0] === 'systems' && !alone.dock && !alone.nav,
    JSON.stringify(alone),
  );
  await shot('07-just-the-notes');
  await page.locator('#systems .sys').first().tap();
  await settle(300);
  check('a tap on the notes plays', await hit(() => window.__hit.transport.playing));
  await page.locator('#systems .sys').first().tap();
  await settle(200);
  check('and another stops', !(await hit(() => window.__hit.transport.playing)));
  // On its side, both lines of a two-line exercise are on the screen at once.
  const linesIn = () =>
    hit(() => {
      const dock = document.getElementById('dock');
      const floor =
        getComputedStyle(dock).visibility === 'hidden' || document.body.classList.contains('cleanpage')
          ? innerHeight
          : dock.getBoundingClientRect().top;
      const rs = [...document.querySelectorAll('#systems .sys')].map((el) => el.getBoundingClientRect());
      return {
        n: rs.length,
        top: Math.round(Math.min(...rs.map((r) => r.top))),
        bottom: Math.round(Math.max(...rs.map((r) => r.bottom))),
        floor: Math.round(floor),
        ok: rs.length === 2 && rs.every((r) => r.top >= -1 && r.bottom <= floor + 1 && r.height > 40),
      };
    });
  await page.setViewportSize({ width: 844, height: 390 });
  await settle(700);
  const sideOnly = await linesIn();
  check('on its side, just the notes shows both lines', sideOnly.ok, JSON.stringify(sideOnly));
  await shot('07a-just-the-notes-side');
  await page.locator('#unclean').tap();
  await settle(400);
  check('the eye in the corner brings everything back', !(await only()).mode && (await page.locator('#dock').isVisible()));
  await page.locator('#play').tap();
  await until(page, pastBeat, 10_000, 1);
  await settle(700);
  const sideAll = await linesIn();
  check('on its side with the metronome showing, both lines fit above it while it plays', sideAll.ok, JSON.stringify(sideAll));
  await shot('07b-page-side');
  await page.locator('#play').tap();
  await page.setViewportSize(PHONE);
  await settle(600);

  // ── the microphone: a recording of hits every 0.75 s lights the kit ──────
  await page.locator('#nav [data-go="book"]').tap();
  await page.locator('#book .row[data-id="M"]').tap();
  check('the click has nothing to mark done', await page.locator('#done').isHidden());
  await page.locator('#nav [data-go="kit"]').tap();
  await settle(300);
  await page.locator('.kitbar .listen').tap();
  await settle(800);
  check('the microphone opens from the kit', await hit(() => window.__hit.ear.active));
  await hit(() => {
    const { ear } = window.__hit;
    const inner = ear.onOnset;
    window.__heard = [];
    ear.onOnset = (o) => {
      window.__heard.push(o);
      inner(o);
    };
  });
  const litBefore = await hit(() => Math.max(...Object.values(window.__hit.kit.P).map((p) => p.hitT)));
  await page.locator('#play').tap();
  await until(page, () => window.__heard.length >= 11, 16_000);
  const heard = await hit(() => ({
    times: window.__heard.map((o) => o.time),
    lit: Math.max(...Object.values(window.__hit.kit.P).map((p) => p.hitT)),
    said: document.getElementById('say').textContent,
  }));
  const gaps = heard.times.slice(1).map((t, i) => t - heard.times[i]);
  const median = [...gaps].sort((a, b) => a - b)[gaps.length >> 1] ?? 0;
  check('hears the hits', heard.times.length >= 9, `${heard.times.length} onsets`);
  check('0.75 s apart', Math.abs(median - 0.75) < 0.004, `median gap ${(median * 1000).toFixed(1)} ms`);
  // The recording loops every six seconds, and Chrome's fake microphone adds a few
  // milliseconds at the seam. Every other gap should be 0.75 s to well under a millisecond:
  // the microphone's timestamps and the metronome's run on one clock.
  const off = gaps.filter((g) => Math.abs(g - 0.75) > 0.0008);
  check(
    'microphone and metronome share a clock',
    off.length <= Math.ceil(gaps.length / 8),
    `gaps ${gaps.map((g) => (g * 1000).toFixed(1)).join(' ')}`,
  );
  check('the painted kit lights up with them', heard.lit > litBefore, `${litBefore} → ${heard.lit}`);
  check('and says nothing about how they landed', !/early|late|on it/i.test(heard.said ?? ''), heard.said);
  await shot('08-kit-listening');
  await page.locator('#play').tap();
  await page.locator('.kitbar .listen').tap();
  check('the microphone closes', !(await hit(() => window.__hit.ear.active)));
  await until(page, () => (window.__hit.audio.scope()?.peak ?? 0) < 0.002, 5000);
  check('the scope goes quiet when the sound does', (await hit(() => window.__hit.audio.scope()?.peak ?? 0)) < 0.002);

  // ── notes and the log ───────────────────────────────────────────────────
  await page.locator('#nav [data-go="book"]').tap();
  await page.locator('#book .row[data-id="G2"]').tap();
  check('the note to self is out of the way until asked for', await page.locator('#notesbox').isHidden());
  await page.locator('#addnote').tap();
  await page.locator('#notes').fill('Bar 8: the fill rushes.');
  await settle(600);
  check('keeps a note', await hit(() => JSON.parse(localStorage.getItem('hitthings.v1')).notes.G2 === 'Bar 8: the fill rushes.'));
  await page.locator('#notes').blur();
  check('a sixteen-bar piece has eight lines', (await page.locator('#systems .sys').count()) === 8);
  await page.locator('#sheet').evaluate((el) => el.scrollTo(0, 0));
  await shot('09-piece');

  // ── the show-off pieces ─────────────────────────────────────────────────
  await page.locator('#nav [data-go="book"]').tap();
  await page.locator('#parts [data-part="show"]').tap();
  check('show off has its own seven chapters', (await page.locator('#book .sec:visible').count()) === 7);
  check('thirty-eight show-off pieces', (await page.locator('#book .sec:visible .row[data-id]').count()) === 38);
  await settle();
  await shot('09a-show-off');
  await page.locator('#book .row[data-id="S3"]').tap();
  await settle();
  check('a show-off piece opens with its eight lines', (await page.locator('#systems .sys').count()) === 8);
  await shot('09b-show-piece');
  await page.locator('#nav [data-go="book"]').tap();
  await page.locator('#parts [data-part="all"]').tap();
  check('the log is in the book, not the bottom bar', (await page.locator('#nav [data-go="log"]').count()) === 0);
  await page.locator('#openlog').tap();
  await settle();
  check(
    'logs what was played',
    /W1.*80 bpm.*times through/s.test((await page.locator('#log').textContent()) ?? ''),
    (await page.locator('#log .day .row').first().textContent())?.replace(/\s+/g, ' ').trim(),
  );
  await shot('10-log');

  // ── the kit's sound ─────────────────────────────────────────────────────
  await page.locator('#nav [data-go="kit"]').tap();
  await settle(500);
  check('the sounds are on show, no menu to open', await page.locator('#kits').isVisible());
  check(
    'offers five kits, the one playing underlined',
    (await page.locator('#kits [data-kit]').count()) === 5 &&
      (await page.locator('#kits [data-kit="wood"]').getAttribute('aria-pressed')) === 'true',
  );
  await shot('11-kit-sounds');
  await page.locator('#kits [data-kit="classic"]').tap();
  await settle(700);
  check('switches kit', (await hit(() => window.__hit.audio.kit.id)) === 'classic');
  // The drum machines come from Strudel's sample library, over the internet. Tried, not required.
  await page.locator('#kits [data-kit="909"]').tap();
  let machine = '';
  for (let i = 0; i < 40 && machine !== '909'; i++) {
    machine = await hit(() => window.__hit.audio.kit.id);
    if (machine !== '909') await page.waitForTimeout(250);
  }
  if (machine === '909') {
    const counts = await hit(() => window.__hit.state().kitCounts);
    check('a drum machine loads from Strudel’s library', counts.bd > 1 && counts.sd > 1, JSON.stringify(counts));
    const before = await hit(() => JSON.stringify(window.__hit.saved.variants['909'] ?? {}));
    await page.locator('#shuffle').tap();
    await until(page, (was) => JSON.stringify(window.__hit.saved.variants['909'] ?? {}) !== was, 6000, before);
    const after = await hit(() => JSON.stringify(window.__hit.saved.variants['909'] ?? {}));
    check(
      'shuffling picks new variants, without showing any codes',
      before !== after && !/bd:\d/.test(await page.locator('#kit').textContent()),
      after,
    );
    await shot('12-kit-909');
    // Every kit, by maker, slides up from More and stays open while you try them.
    await page.locator('#moremachines').tap();
    await settle(400);
    check(
      'More opens every kit, by maker, in place',
      (await page.locator('#drawer').isVisible()) &&
        (await page.locator('#drawer [data-kit]').count()) >= 60 &&
        (await page.locator('#drawer .mk').count()) > 15 &&
        (await page.locator('#drawer [data-kit="909"]').getAttribute('aria-pressed')) === 'true',
    );
    await shot('12b-drawer');
    await page.locator('#drawer [data-kit="m:RolandTR707"]').tap();
    for (let i = 0; i < 40 && machine !== 'm:RolandTR707'; i++) {
      machine = await hit(() => window.__hit.audio.kit.id);
      if (machine !== 'm:RolandTR707') await page.waitForTimeout(250);
    }
    check(
      'a tap loads it and leaves the list open to try the next',
      machine === 'm:RolandTR707' &&
        (await page.locator('#drawer').isVisible()) &&
        (await page.locator('#kits [data-kit="m:RolandTR707"]').getAttribute('aria-pressed')) === 'true',
      machine,
    );
    await page.locator('#dock').tap({ position: { x: 5, y: 5 } });
    await settle(200);
    check('a tap elsewhere closes it', !(await page.locator('#drawer').isVisible()));
  } else console.log('  note  no route to the drum machine samples: that check was skipped');
  check(
    'the sound is chosen under the painting',
    await hit(() => {
      const foot = document.getElementById('kitfoot').getBoundingClientRect();
      return foot.top > window.__hit.kit.floor().y && foot.bottom < document.getElementById('dock').getBoundingClientRect().top;
    }),
  );
  await page.locator('#kits [data-kit="wood"]').tap();
  await settle(600);
  check('back on the acoustic kit', (await hit(() => window.__hit.audio.kit.id)) === 'wood');
  await page.keyboard.press('KeyI');
  await settle(150);
  const stepped = await hit(() => window.__hit.saved.kit);
  await page.keyboard.press('KeyU');
  await settle(600);
  check('I steps to the next kit, U back', stepped === '909' && (await hit(() => window.__hit.saved.kit)) === 'wood', stepped);

  // ── the visualiser ──────────────────────────────────────────────────────
  await page.locator('#viz').tap();
  await settle(400);
  check('the visualiser takes the screen', await hit(() => document.body.classList.contains('viz') && window.__hit.state().viz));
  check(
    'only the metronome is left on it',
    !(await page.locator('#nav').isVisible()) && !(await page.locator('#kit').isVisible()) && (await page.locator('#dock').isVisible()),
  );
  await shot('18-viz-resting');
  const depth = await hit(() => window.__hit.state().deep);
  check('it is drawn in depth, or has fallen back to flat', depth !== null, depth ? 'in depth' : 'flat: no WebGL 2 here');
  if (depth) {
    await page.locator('#vizlook').tap();
    check(
      'the colours can be swapped, and it is remembered',
      (await page.locator('#vizlook').getAttribute('data-look')) === 'ours' && (await hit(() => window.__hit.saved.neon)) === false,
    );
    await page.locator('#vizlook').tap();
  }
  const mid = await hit(() => ({ x: innerWidth / 2, y: (40 + document.getElementById('dock').getBoundingClientRect().top) / 2 }));
  await page.touchscreen.tap(mid.x, mid.y);
  await settle(50);
  check(
    'touching the middle plays the bass drum',
    (await hit(() => window.__hit.lights.energy)) > 0.3 && (await hit(() => window.__hit.audio.scope()?.peak ?? 0)) > 0.01,
    await hit(() => window.__hit.lights.energy.toFixed(2)),
  );
  if ((await page.locator('[data-opt="demo"]').getAttribute('aria-pressed')) !== 'true') await page.locator('[data-opt="demo"]').tap();
  await page.locator('#play').tap();
  await until(page, () => window.__hit.lights.energy > 0.05, 12_000);
  check('the demo drives it', (await hit(() => window.__hit.lights.energy)) > 0.05, await hit(() => window.__hit.lights.energy.toFixed(2)));
  await hit(() => ['kick', 'snare', 'tom1', 'tom2', 'floor', 'hatO', 'ride'].forEach((v) => window.__hit.kit.play(v, 1)));
  await settle(70);
  await shot('19-viz-playing');
  await hit(() => ['kick', 'crashL', 'snare'].forEach((v) => window.__hit.kit.play(v, 1)));
  await settle(90);
  await shot('20-viz-crash');
  await page.locator('#play').tap();
  await page.locator('#vizclose').tap();
  await settle(300);
  check(
    'closing it brings the kit back',
    !(await hit(() => document.body.classList.contains('viz'))) && (await view()) === 'kit' && (await page.locator('#nav').isVisible()),
  );

  // ── other shapes ────────────────────────────────────────────────────────
  await page.setViewportSize({ width: 844, height: 390 });
  await settle(700);
  await shot('13-kit-landscape');
  // The caption under the kit (the sound row) ends above the metronome, at any shape.
  const clear = (pg) =>
    pg.evaluate(() => {
      const foot = document.getElementById('kitfoot').getBoundingClientRect();
      const dock = document.getElementById('dock').getBoundingClientRect();
      return { foot: Math.round(foot.bottom), dock: Math.round(dock.top), ok: foot.height > 0 && foot.bottom <= dock.top + 1 };
    });
  const land = await clear(page);
  check('on its side, the sound row stays clear of the metronome', land.ok, JSON.stringify(land));
  await page.setViewportSize({ width: 320, height: 640 });
  await settle(700);
  const narrow = await page.evaluate(() => {
    const row = document.querySelector('#dock .transport');
    const right = Math.max(...[...row.children].map((c) => c.getBoundingClientRect().right));
    return { right: Math.round(right), row: row.scrollWidth, fits: row.clientWidth, page: document.documentElement.scrollWidth };
  });
  check(
    'the metronome fits a 320-wide phone',
    narrow.right <= 320 && narrow.row <= narrow.fits + 1 && narrow.page <= 320,
    JSON.stringify(narrow),
  );
  const narrowFoot = await clear(page);
  check('and the sound row is still clear of it', narrowFoot.ok, JSON.stringify(narrowFoot));
  await shot('13a-kit-320');
  const errorsPhone = errors.filter((e) => !/raw\.githubusercontent|Failed to load resource/.test(e));
  check('no errors on the page', errorsPhone.length === 0, errorsPhone.slice(0, 3).join(' | '));
  await context.close();

  // ── a desk ──────────────────────────────────────────────────────────────
  const desk = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const wide = await desk.newPage();
  const deskErrors = [];
  wide.on('pageerror', (e) => deskErrors.push(String(e)));
  wide.on('console', (m) => m.type() === 'error' && deskErrors.push(m.text()));
  await wide.goto(url);
  await wide.waitForTimeout(600);
  const boxes = await wide.evaluate(() =>
    Object.fromEntries(
      ['book', 'sheet', 'kit', 'dock', 'nav'].map((id) => {
        const r = document.getElementById(id).getBoundingClientRect();
        return [id, { x: r.left, y: r.top, w: r.width, h: r.height }];
      }),
    ),
  );
  check(
    'book, page and kit sit side by side',
    boxes.book.w > 250 && boxes.sheet.x >= boxes.book.w - 1 && boxes.kit.x >= boxes.sheet.x + boxes.sheet.w - 1 && boxes.kit.w > 350,
    JSON.stringify(boxes),
  );
  check('the metronome sits under the kit', boxes.dock.w > 350 && Math.abs(boxes.dock.x - boxes.kit.x) < 2 && boxes.dock.y > 400);
  check('the page is wider than a phone', boxes.sheet.w > 500, `${boxes.sheet.w}`);
  check(
    'the desk has one quiet bar instead of the phone tabs',
    !(await wide.locator('#nav').isVisible()) && (await wide.locator('#deskbar [data-side]:visible').count()) === 2,
  );
  const floor = await wide.evaluate(() => window.__hit.kit.floor());
  check(
    'the kit stands in its own column',
    !!floor && floor.x0 >= boxes.kit.x - 2 && floor.x1 <= 1440 + 2 && floor.y < boxes.dock.y,
    JSON.stringify(floor),
  );
  await wide.screenshot({ path: `${SHOTS}/14-desk.png` });
  await wide.locator('#book .row[data-id="D20"]').click();
  await wide.waitForTimeout(300);
  check('picking from the book changes the page', ((await wide.locator('#sheet .tag .id').first().textContent()) ?? '') === 'D20');
  check('and marks it in the book', (await wide.locator('#book .row.here').getAttribute('data-id')) === 'D20');
  await wide.keyboard.press('KeyS');
  await wide.keyboard.press('KeyB');
  await wide.waitForTimeout(120);
  check('the keyboard plays the kit', (await wide.evaluate(() => window.__hit.audio.scope()?.peak ?? 0)) > 0.01);
  await wide.keyboard.press('Space');
  await until(wide, pastBeat, 10_000, 1);
  for (const code of ['KeyA', 'KeyS', 'KeyD', 'KeyJ', 'KeyK']) {
    await wide.keyboard.press(code);
    await wide.waitForTimeout(90);
  }
  await wide.screenshot({ path: `${SHOTS}/15-desk-playing.png` });
  await wide.keyboard.press('Space');
  check('the top bar has no Page or Log', (await wide.locator('#deskbar [data-side="log"], #deskbar [data-side="page"]').count()) === 0);
  await wide.locator('#openlog').click();
  await wide.waitForTimeout(300);
  check(
    'the log opens in the middle, from the book',
    (await wide.locator('#log').isVisible()) && (await wide.locator('#book').isVisible()),
  );
  await wide.screenshot({ path: `${SHOTS}/16-desk-log.png` });
  await wide.locator('#logback').click();
  check('its ‹ gives the page back', (await wide.evaluate(() => window.__hit.state().view)) === 'sheet');
  if (await wide.locator('#deskbar .full').isVisible()) {
    await wide.locator('#deskbar .full').click();
    await wide.waitForTimeout(300);
    const on = await wide.evaluate(
      () => !!document.fullscreenElement && document.querySelector('#deskbar .full').getAttribute('aria-label') === 'Leave full screen',
    );
    await wide.locator('#deskbar .full').click();
    await wide.waitForTimeout(300);
    const off = await wide.evaluate(
      () => !document.fullscreenElement && document.querySelector('#deskbar .full').getAttribute('aria-label') === 'Full screen',
    );
    check('full screen goes in and comes out', on && off);
  } else check('full screen goes in and comes out', false, 'no Full control on the desk');
  // Folding columns away: the book, the kit, the page, and focus mode.
  {
    const pageW = () => wide.evaluate(() => document.getElementById('sheet').getBoundingClientRect().width);
    const before = await pageW();
    const side = (id) => wide.locator(`#deskbar [data-side="${id}"]`);
    const bx = await wide.evaluate(() => document.querySelector('#deskbar [data-side="book"]').getBoundingClientRect().left);
    const kx = await wide.evaluate(() => innerWidth - document.querySelector('#deskbar [data-side="kit"]').getBoundingClientRect().right);
    check('the book and kit switches sit at the edges they fold to', bx < 40 && kx < 40, `${bx} ${kx}`);
    check(
      'they are panel icons, not words with dots',
      await wide.evaluate(() =>
        [...document.querySelectorAll('#deskbar .side')].every(
          (b) => b.querySelector('svg .pane') && !b.textContent.trim() && getComputedStyle(b, '::before').content === 'none',
        ),
      ),
    );
    const settled = () =>
      wide.waitForFunction(() => !document.body.classList.contains('folding'), null, { timeout: 3000 }).then(() => wide.waitForTimeout(60));
    await side('book').click();
    await wide.waitForTimeout(140);
    const mid = await wide.evaluate(() => ({
      folding: document.body.classList.contains('folding'),
      book: parseFloat(getComputedStyle(document.body).gridTemplateColumns),
    }));
    check('it slides rather than snaps', mid.folding && mid.book > 5 && mid.book < 340, JSON.stringify(mid));
    await settled();
    check(
      'the book folds away and the page grows',
      (await wide.evaluate(() => document.body.classList.contains('nobook') && !document.getElementById('book').offsetParent)) &&
        (await side('book').getAttribute('aria-pressed')) === 'false' &&
        (await pageW()) > before + 100,
    );
    await wide.keyboard.press('BracketRight');
    await settled();
    check(
      '] folds the kit away; the metronome stays',
      await wide.evaluate(
        () =>
          document.body.classList.contains('nokit') &&
          !document.getElementById('kit').offsetParent &&
          !!document.getElementById('dock').offsetParent &&
          !window.__hit.kit.visible,
      ),
    );
    await wide.screenshot({ path: `${SHOTS}/17-desk-focus.png` });
    await wide.evaluate(() => {
      const k = window.__hit.kit;
      const f = k.onStrike;
      window.__struck = 0;
      k.onStrike = (...a) => {
        window.__struck++;
        f?.(...a);
      };
      window.__unstrike = () => {
        k.onStrike = f;
      };
    });
    await wide.keyboard.press('KeyS');
    await wide.waitForTimeout(50);
    check('the keys still play the folded kit', (await wide.evaluate(() => (window.__unstrike(), window.__struck))) > 0);
    await wide.reload();
    await wide.waitForFunction(() => window.__hit);
    check(
      'focus mode is remembered',
      await wide.evaluate(() => document.body.classList.contains('nobook') && document.body.classList.contains('nokit')),
    );
    await wide.keyboard.press('Backslash');
    await settled();
    check(
      '\\ brings everything back',
      await wide.evaluate(
        () =>
          !document.body.classList.contains('nobook') &&
          !document.body.classList.contains('nokit') &&
          !!document.getElementById('book').offsetParent &&
          !!document.getElementById('kit').offsetParent,
      ),
    );
    // The page has the same two switches as the kit, over the music: widen it, or hide everything but the notes.
    const row = await wide.evaluate(() => {
      const r = (el) => el.getBoundingClientRect();
      const t = r(document.getElementById('tempos'));
      const acts = r(document.querySelector('.pagebar .acts'));
      const sys = r(document.getElementById('systems'));
      return {
        oneLine: Math.abs(t.top + t.height / 2 - (acts.top + acts.height / 2)) < 12,
        left: t.right <= acts.left,
        above: acts.bottom <= sys.top + 1,
      };
    });
    check('the tempos sit left of the page’s switches, over the music', row.oneLine && row.left && row.above, JSON.stringify(row));
    await wide.locator('#widenpage').click();
    await settled();
    check(
      'the page’s own switch gives it the whole desk',
      await wide.evaluate(
        () =>
          document.body.classList.contains('nobook') &&
          document.body.classList.contains('nokit') &&
          !!document.getElementById('sheet').offsetParent &&
          !!document.getElementById('dock').offsetParent,
      ),
    );
    await wide.locator('#widenpage').click();
    await settled();
    check(
      'and puts the book and the kit back',
      await wide.evaluate(() => !document.body.classList.contains('nobook') && !document.body.classList.contains('nokit')),
    );
    await wide.locator('#justnotes').click();
    await wide.waitForTimeout(700);
    await wide.mouse.move(720, 450);
    await wide.waitForTimeout(2200);
    const bare = await wide.evaluate(() => {
      const shown = (el) => !!el && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden';
      return {
        kids: [...document.getElementById('sheet').children].filter(shown).map((k) => k.id || k.className),
        dock: shown(document.getElementById('dock')),
        bar: shown(document.getElementById('deskbar')),
        book: !!document.getElementById('book').offsetParent,
        kit: !!document.getElementById('kit').offsetParent,
      };
    });
    check(
      'the eye leaves only the notes on the desk',
      bare.kids.length === 1 && bare.kids[0] === 'systems' && !bare.dock && !bare.bar && !bare.book && !bare.kit,
      JSON.stringify(bare),
    );
    await wide.mouse.move(720, 895);
    await wide.waitForTimeout(450);
    const peeked = await wide.evaluate(() => {
      const u = document.getElementById('unclean');
      const r = u.getBoundingClientRect();
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      const d = document.getElementById('dock').getBoundingClientRect();
      return {
        eye: !!top?.closest('#unclean') && getComputedStyle(u).visibility === 'visible',
        dock: Math.round(d.width),
        wide: innerWidth,
      };
    });
    check('with the controls peeking, the eye is not behind them', peeked.eye, JSON.stringify(peeked));
    check('and the metronome is a band across the foot, not a box', peeked.dock >= peeked.wide - 1, JSON.stringify(peeked));
    await wide.screenshot({ path: `${SHOTS}/17a-desk-just-the-notes.png` });
    await wide.locator('#unclean').click();
    await settled();
    check(
      'the eye brings everything back as it was',
      await wide.evaluate(
        () =>
          !document.body.classList.contains('clean') &&
          !document.body.classList.contains('nobook') &&
          !document.body.classList.contains('nokit'),
      ),
    );
    await wide.locator('#widen').click();
    await settled();
    const kitOnly = await wide.evaluate(() => ({
      page: !!document.getElementById('sheet').offsetParent,
      kit: document.getElementById('kit').getBoundingClientRect().width,
    }));
    check('the kit’s own switch gives it the whole desk', !kitOnly.page && kitOnly.kit > 1000, JSON.stringify(kitOnly));
    await wide.screenshot({ path: `${SHOTS}/18-desk-kit.png` });
    await wide.waitForTimeout(500);
    const deskFoot = await wide.evaluate(() => {
      const foot = document.getElementById('kitfoot').getBoundingClientRect();
      const dock = document.getElementById('dock').getBoundingClientRect();
      return { foot: Math.round(foot.bottom), dock: Math.round(dock.top), ok: foot.height > 0 && foot.bottom <= dock.top + 1 };
    });
    check('with the desk to itself, the sound row stays clear of the metronome', deskFoot.ok, JSON.stringify(deskFoot));
    await side('kit').click();
    await settled();
    check(
      'page and kit are never both away',
      await wide.evaluate(() => !!document.getElementById('sheet').offsetParent && !document.getElementById('kit').offsetParent),
    );
    await side('kit').click();
    await wide.keyboard.press('BracketLeft');
    await settled();
    await wide.locator('#widen').click();
    await wide.locator('#widen').click();
    await settled();
    check(
      'and gives the desk back as it was',
      await wide.evaluate(
        () =>
          !document.body.classList.contains('nobook') &&
          !document.body.classList.contains('nopage') &&
          !document.body.classList.contains('nokit'),
      ),
    );
    // The visualiser's metronome runs the full width, even when the kit was folded away first.
    await wide.keyboard.press('BracketRight');
    await settled();
    await wide.evaluate(() => document.getElementById('viz').click());
    await wide.waitForTimeout(400);
    check(
      'the visualiser’s metronome is full width, whatever was folded',
      await wide.evaluate(
        () =>
          document.body.classList.contains('viz') &&
          Math.round(document.getElementById('dock').getBoundingClientRect().width) === innerWidth,
      ),
    );
    await wide.keyboard.press('Escape');
    await wide.waitForTimeout(400);
    await wide.keyboard.press('BracketRight');
    await settled();
    // Hide the controls: just the kit, the whole screen; the edge, C or Esc bring them back.
    const shown = (sel) => wide.evaluate((q) => getComputedStyle(document.querySelector(q)).visibility === 'visible', sel);
    await wide.locator('#kit button.hide').click();
    await wide.mouse.move(720, 450);
    await until(
      wide,
      () => ['#deskbar', '#dock', '#kit .kitbar'].every((q) => getComputedStyle(document.querySelector(q)).visibility !== 'visible'),
      6000,
    );
    check(
      'hide leaves only the kit',
      !(await shown('#deskbar')) &&
        !(await shown('#dock')) &&
        !(await shown('#kit .kitbar')) &&
        (await wide.evaluate(() => document.body.classList.contains('nopage'))),
    );
    await wide.mouse.move(720, 895);
    await wide.waitForTimeout(350);
    check('the bottom edge brings the controls back for a moment', await shown('#dock'));
    await wide.keyboard.press('KeyC');
    await wide.waitForTimeout(150);
    check(
      'C brings everything back as it was',
      await wide.evaluate(
        () =>
          !document.body.classList.contains('clean') &&
          !document.body.classList.contains('nopage') &&
          !document.body.classList.contains('nobook'),
      ),
    );
    await wide.locator('#labels').click();
    check(
      'the names on the drums can be hidden, and it is remembered',
      await wide.evaluate(() => !window.__hit.kit.labels && window.__hit.saved.labels === false),
    );
    await wide.locator('#labels').click();
  }
  await wide.locator('#viz').click();
  await wide.waitForTimeout(400);
  check('the visualiser has its own Full control', await wide.locator('#vizbar .full').isVisible());
  await wide.locator('#vizbar .hide').click();
  await wide.waitForTimeout(500);
  check(
    'the visualiser can hide its controls too',
    await wide.evaluate(
      () =>
        getComputedStyle(document.getElementById('vizbar')).visibility === 'hidden' &&
        getComputedStyle(document.getElementById('dock')).visibility === 'hidden',
    ),
  );
  await wide.keyboard.press('Escape');
  await wide.waitForTimeout(150);
  check(
    'Esc shows them again, still in the visualiser',
    await wide.evaluate(() => document.body.classList.contains('viz') && !document.body.classList.contains('clean')),
  );
  check(
    'the visualiser fills the desk',
    await wide.evaluate(
      () =>
        document.body.classList.contains('viz') &&
        !document.getElementById('book').offsetParent &&
        !!document.getElementById('dock').offsetParent,
    ),
  );
  await wide.keyboard.press('KeyS');
  await wide.waitForTimeout(50);
  check('the keyboard still plays in it', (await wide.evaluate(() => window.__hit.lights.energy)) > 0.3);
  if ((await wide.locator('[data-opt="demo"]').getAttribute('aria-pressed')) !== 'true') await wide.locator('[data-opt="demo"]').click();
  await wide.keyboard.press('Space');
  await until(wide, pastBeat, 12_000, 2);
  await wide.evaluate(() => ['kick', 'snare', 'tom1', 'tom2', 'floor', 'hatO', 'ride'].forEach((v) => window.__hit.kit.play(v, 1)));
  await wide.waitForTimeout(70);
  await wide.screenshot({ path: `${SHOTS}/21-viz-desk.png` });
  await wide.keyboard.press('Space');
  await wide.keyboard.press('Escape');
  await wide.waitForTimeout(300);
  check(
    'Esc leaves it, and the desk is back',
    await wide.evaluate(
      () =>
        !document.body.classList.contains('viz') &&
        document.body.classList.contains('wide') &&
        !!document.getElementById('book').offsetParent,
    ),
  );
  if ((await wide.locator('[data-opt="demo"]').getAttribute('aria-pressed')) === 'true') await wide.locator('[data-opt="demo"]').click();
  // ── next page, and the book follows ──────────────────────────────────────
  if (await wide.evaluate(() => document.body.classList.contains('nobook'))) await wide.keyboard.press('BracketLeft');
  await wide.locator('#parts [data-part="drill"]').click();
  await wide.locator('#book .row[data-id="D31"]').click();
  await wide.waitForTimeout(300);
  await wide.evaluate(() => {
    document.getElementById('book').scrollTop = 0;
  });
  await wide.locator('#sheet #next').click();
  await wide.waitForTimeout(900);
  const followed = await wide.evaluate(() => {
    const id = window.__hit.state().ex.id;
    const row = document.querySelector(`#book .row[data-id="${id}"]`);
    const r = row.getBoundingClientRect();
    const box = document.getElementById('book').getBoundingClientRect();
    return { id, here: row.classList.contains('here'), inView: r.top >= box.top && r.bottom <= box.bottom, part: window.__hit.saved.part };
  });
  check(
    'next page: its line in the book is marked and scrolled into view, even from another part',
    followed.id !== 'D31' && followed.here && followed.inView && followed.part !== 'drill',
    JSON.stringify(followed),
  );
  await wide.locator('#parts [data-part="all"]').click();

  // ── the keyboard ─────────────────────────────────────────────────────────
  // A button reached with the keyboard is pressed by Enter and Space; the music does not start instead.
  await wide.locator('[data-opt="sub"]').focus();
  const subBefore = await wide.locator('[data-opt="sub"]').getAttribute('aria-pressed');
  await wide.keyboard.press('Enter');
  await wide.waitForTimeout(120);
  const pressed = {
    sub: await wide.locator('[data-opt="sub"]').getAttribute('aria-pressed'),
    playing: await wide.evaluate(() => window.__hit.transport.playing),
  };
  check('Enter presses the button that has the focus', pressed.sub !== subBefore && !pressed.playing, JSON.stringify(pressed));
  await wide.keyboard.press('Space');
  await wide.waitForTimeout(120);
  check(
    'and so does Space',
    (await wide.locator('[data-opt="sub"]').getAttribute('aria-pressed')) === subBefore &&
      !(await wide.evaluate(() => window.__hit.transport.playing)),
  );
  await wide.evaluate(() => document.activeElement?.blur?.());
  // While About is open, the keys belong to it.
  await wide.locator('#about').scrollIntoViewIfNeeded();
  await wide.locator('#about').click();
  await wide.waitForTimeout(450);
  const usedBefore = await wide.evaluate(() => Object.values(window.__hit.saved.kitUse).reduce((a, n) => a + n, 0));
  const kitWas = await wide.evaluate(() => window.__hit.saved.kit);
  await wide.keyboard.press('KeyF');
  await wide.keyboard.press('KeyJ');
  await wide.keyboard.press('KeyI');
  await wide.keyboard.press('BracketLeft');
  await wide.waitForTimeout(200);
  const behind = await wide.evaluate(() => ({
    open: document.getElementById('aboutbox').open,
    used: Object.values(window.__hit.saved.kitUse).reduce((a, n) => a + n, 0),
    kit: window.__hit.saved.kit,
    book: !document.body.classList.contains('nobook'),
    playing: window.__hit.transport.playing,
  }));
  check(
    'with About open, the keys do nothing behind it',
    behind.open && behind.used === usedBefore && behind.kit === kitWas && behind.book && !behind.playing,
    JSON.stringify(behind),
  );
  await wide.keyboard.press('Escape');
  await wide.waitForFunction(() => !document.getElementById('aboutbox').open, null, { timeout: 2000 }).catch(() => {});
  check(
    'Esc closes About, and only About',
    await wide.evaluate(
      () =>
        !document.getElementById('aboutbox').open && !document.body.classList.contains('viz') && !document.body.classList.contains('clean'),
    ),
  );
  await wide.evaluate(() => document.getElementById('book').scrollTo(0, 0));

  // ── endless ──────────────────────────────────────────────────────────────
  // Endless loads its bars the first time. Something chosen while it loads is what stays.
  await wide.evaluate(() => {
    document.querySelector('#book .row[data-id="E"]').click();
    document.querySelector('#book .row[data-id="W1"]').click();
  });
  await wide.waitForTimeout(900);
  const overtaken = await wide.evaluate(() => ({ id: window.__hit.state().ex.id, run: !!window.__hit.state().run }));
  check('choosing a page while Endless loads keeps the page', overtaken.id === 'W1' && !overtaken.run, JSON.stringify(overtaken));
  await wide.locator('#book .row[data-id="E"]').click();
  await until(wide, () => !!window.__hit.state().run && !!document.getElementById('chapter')?.textContent, 8000);
  const endless = () =>
    wide.evaluate(() => ({
      pass: window.__hit.state().shownPass,
      chapter: document.getElementById('chapter')?.textContent ?? '',
      line: document.getElementById('chapterline')?.textContent ?? '',
      now: document.querySelectorAll('#systems .sys:not(.ahead)').length,
      ahead: document.querySelectorAll('#systems .sys.ahead').length,
      next: document.querySelector('#systems .upnext')?.textContent ?? '',
      ts: document.querySelectorAll('#systems .sys:not(.ahead) text.ts').length,
    }));
  const e0 = await endless();
  check(
    'Endless opens on its first chapter, with the next phrase waiting underneath',
    e0.chapter === 'Settle in.' && e0.line.length > 20 && e0.now === 2 && e0.ahead === 2 && e0.next.startsWith('Next:'),
    JSON.stringify(e0),
  );
  check('and its time signature is on the first line only', e0.ts === 2, `${e0.ts} figures`);
  await wide.evaluate(() => {
    const t = window.__hit.transport;
    t.opts.countIn = false;
    t.setBpm(240);
  });
  await wide.keyboard.press('Space');
  await until(wide, () => window.__hit.state().shownPass >= 1 && document.getElementById('chapter')?.textContent !== 'Settle in.', 12_000);
  const e1 = await endless();
  check('every four bars it turns the page to a new phrase', e1.pass >= 1 && e1.chapter !== e0.chapter, JSON.stringify(e1));
  await wide.locator('[data-opt="demo"]').click();
  const SHOWING_OFF = ['The drop.', 'Break.', 'Ride it out.', 'Fill city.', 'Lock in.'];
  await until(wide, (names) => names.includes(document.getElementById('chapter')?.textContent ?? ''), 20_000, SHOWING_OFF);
  const e2 = await endless();
  check('with the demo on, it shows off', SHOWING_OFF.includes(e2.chapter), JSON.stringify(e2));
  await wide.screenshot({ path: `${SHOTS}/18-endless-desk.png` });
  await wide.keyboard.press('Space');
  await wide.waitForTimeout(300);
  check('stopping sets up a fresh story from the top', (await endless()).pass === 0);
  await wide.locator('[data-opt="demo"]').click();
  await wide.evaluate(() => {
    const t = window.__hit.transport;
    t.opts.countIn = true;
    t.setBpm(80);
  });

  await wide.setViewportSize({ width: 1920, height: 1080 });
  await wide.locator('#book .row[data-id="G2"]').click();
  await wide.waitForTimeout(500);
  await wide.screenshot({ path: `${SHOTS}/17-desk-large.png` });
  await wide.setViewportSize({ width: 1000, height: 800 });
  await wide.waitForTimeout(400);
  check(
    'a narrow window falls back to one view at a time',
    !(await wide.evaluate(() => document.body.classList.contains('wide'))) && (await wide.locator('#nav [data-go]:visible').count()) === 3,
  );
  check('no errors on the desk', deskErrors.length === 0, deskErrors.slice(0, 3).join(' | '));
} finally {
  await browser.close();
  await new Promise((done) => server.httpServer.close(done));
}

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
