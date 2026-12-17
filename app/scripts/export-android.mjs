// Hands the book to the native Android app (../../android-native): the exercises with their engraved
// music, the booklet's side boxes as plain blocks, and the painted shapes from the stylesheet.
// Also writes what buildTimeline() makes of every exercise, for the Kotlin copy to be tested against.

import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, runnerImport } from 'vite';
import { buildTimeline } from '../src/timeline.ts';
import * as tall from './kit-tall.mjs';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const native = join(app, '..', 'android-native', 'app', 'src');
const assets = join(native, 'main', 'assets');
const tests = join(native, 'test', 'resources');
for (const dir of [assets, tests]) mkdirSync(dir, { recursive: true });

const write = (dir, name, value) => {
  const text = JSON.stringify(value);
  writeFileSync(join(dir, name), text);
  console.log(`${name}  ${(text.length / 1024).toFixed(0)} KB`);
};

const bare = (html) =>
  html
    .replace(/<[^>]*>/g, '')
    .replaceAll('&amp;', '&')
    .trim();

/** One row of a step grid: its label, and a word or a lit square for each step. */
function gridRow(html) {
  const cells = [...html.matchAll(/<t([hd])([^>]*)>(.*?)<\/t[hd]>/gs)];
  return {
    label: bare(cells[0][3]),
    steps: cells.slice(1).map(([, kind, attrs, text]) => (kind === 'h' ? bare(text) : /class="[^"]*\bon\b/.test(attrs) ? '●' : '')),
  };
}

/** The side boxes are written for a browser. The app wants to know only what each piece is. */
function blocks(html) {
  const out = [];
  const piece =
    /<span class="id">(.*?<\/span><span class="ttl">.*?<\/span><span class="when">.*?)<\/span>|<h3>(.*?)<\/h3>|<p[^>]*>(.*?)<\/p>|<ol>(.*?)<\/ol>|<ul>(.*?)<\/ul>|<table[^>]*>(.*?)<\/table>/gs;
  for (const [, title, h3, p, ol, ul, table] of html.matchAll(piece)) {
    const list = ol ?? ul;
    if (title ?? h3) out.push({ type: 'heading', text: h3 ?? bare(title.replace('</span>', ': ').replace('</span>', ', ')) });
    else if (p) out.push({ type: 'text', text: p });
    else if (list) out.push({ type: ol ? 'steps' : 'list', items: [...list.matchAll(/<li>(.*?)<\/li>/gs)].map((m) => m[1]) });
    else if (table) out.push({ type: 'grid', rows: [...table.matchAll(/<tr[^>]*>(.*?)<\/tr>/gs)].map((m) => gridRow(m[1])) });
  }
  // Every word must have found a place.
  const words = (s) =>
    s
      .replace(/<[^>]*>/g, ' ')
      .split(/\s+/)
      .filter(Boolean).length;
  const kept = out.reduce(
    (n, b) =>
      n +
      words(b.text ?? '') +
      (b.items ?? []).reduce((m, i) => m + words(i), 0) +
      (b.rows ?? []).reduce((m, r) => m + words(r.label) + r.steps.filter((s) => s && s !== '●').length, 0),
    0,
  );
  const lost = words(html) - kept;
  if (lost > 0) console.warn(`  ${lost} words left out of "${out[0]?.text}"`);
  return out;
}

const book = JSON.parse(readFileSync(join(app, 'src', 'book.json'), 'utf8'));
const sections = book.sections.map((s) => ({
  ...s,
  items: s.items.map((item) => (item.kind === 'html' ? { kind: 'box', blocks: blocks(item.html) } : item)),
}));
write(assets, 'book.json', { ...book, sections });

// The bars Endless writes its phrases from.
write(assets, 'endless.json', JSON.parse(readFileSync(join(app, 'src', 'endless.json'), 'utf8')));

// The two kits that ship with the app: how each voice sounds, and the recordings themselves.
const { module: kits } = await runnerImport(join(app, 'src', 'kits.ts'), { configFile: false, logLevel: 'error' });
const sounds = join(assets, 'sounds');
rmSync(sounds, { recursive: true, force: true });
const here = 'file:///';
const shipped = ['wood', 'classic'].map((id) => {
  const def = kits.KITS[id];
  const bank = kits.localBank(id, here);
  const voices = Object.entries(def.parts).map(([voice, parts]) => {
    const { s, gain, pan, rate = 1, send = 0 } = parts.find((p) => bank[p.s]);
    const layers = bank[s].map((takes) => takes.map((url) => url.slice(`${here}sounds/`.length)));
    return { voice, gain, pan, rate, send: send * def.room, layers };
  });
  return { id, name: def.name, blurb: def.blurb, drift: def.drift, voices };
});
for (const file of new Set(shipped.flatMap((k) => k.voices.flatMap((v) => v.layers.flat())))) {
  mkdirSync(dirname(join(sounds, file)), { recursive: true });
  copyFileSync(join(app, 'public', 'sounds', file), join(sounds, file));
}
write(assets, 'kits.json', shipped);

// Every drum machine in Strudel's library: what it is called and where its recordings are. The app fetches a
// machine's own few files when it is first picked, and keeps them.
const map = await (await fetch(kits.MACHINES_URL)).json();
const SOUNDS = ['bd', 'sd', 'rim', 'hh', 'oh', 'cr', 'rd', 'cb', 'ht', 'mt', 'lt'];
write(assets, 'machines.json', {
  base: map._base,
  parts: Object.fromEntries(
    Object.entries(kits.KITS['909'].parts).map(([voice, parts]) => [
      voice,
      parts.map(({ rate = 1, send = 0, ...p }) => ({ ...p, rate, send })),
    ]),
  ),
  machines: kits.MACHINE_LIST.map(([bank, maker, model]) => ({
    id: `m:${bank}`,
    maker,
    model,
    room: kits.kitDef(kits.machineId(bank)).room,
    sounds: Object.fromEntries(SOUNDS.map((s) => [s, map[`${bank}_${s}`]]).filter(([, files]) => files?.length)),
  })),
});

const css = readFileSync(join(app, 'src', 'style.css'), 'utf8');
const shape = (name) => {
  const found = css.match(new RegExp(`--${name}: url\\("data:[^"]*?path d='([^']+)'`));
  if (!found) throw new Error(`No --${name} in style.css`);
  return found[1];
};
write(assets, 'paint.json', { drops: ['drop1', 'drop2', 'drop3'].map(shape), brush: shape('brush') });

// The painted kit: the painting, where each piece is in it, and what each plays.
const { module: kit } = await runnerImport(join(app, 'src', 'kit-shapes.ts'), { configFile: false, logLevel: 'error' });
const prim = (p) => ('ell' in p ? { ell: p.ell } : { poly: p.poly });
write(assets, 'kit.json', {
  width: kit.W,
  height: kit.H,
  pieces: kit.DEFS.map(({ keys: _keys, cap: _cap, ...d }) => ({ ...d, ...kit.GEO[d.id] })),
  paint: Object.fromEntries(
    Object.entries(kit.PAINT).map(([id, p]) => [
      id,
      { mask: p.mask.map(([sign, m]) => ({ add: sign === '+', ...prim(m) })), pivot: p.pivot, label: p.label, dark: !!p.dark },
    ]),
  ),
  patch: kit.PATCH.map(({ into, clip, from, replace }) => ({ into, clip: prim(clip), from, replace: !!replace })),
  claim: kit.CLAIM,
  rod: kit.HAT_ROD,
  tint: kit.TINT,
  plays: kit.VOICE_PIECE,
  midi: kit.GM,
  octave: kit.OCTAVE,
  tall: { frame: tall.frame, moves: tall.moves, stands: tall.stands.map(({ clip, by }) => ({ clip: { poly: clip }, by })) },
});
copyFileSync(join(app, 'src', 'assets', 'kit-painted.webp'), join(assets, 'kit-painted.webp'));

// The light show, as one page with everything in it: the app opens it without a network, and feeds it the sound.
const made = await build({
  configFile: false,
  root: app,
  logLevel: 'error',
  build: {
    write: false,
    target: 'es2022',
    lib: { entry: join(app, 'src', 'android-lights.ts'), formats: ['iife'], name: 'lights' },
  },
});
const js = [made].flat()[0].output.find((o) => o.type === 'chunk').code;
const page = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<title>Light show</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#150619;touch-action:none}canvas{position:fixed;inset:0;width:100%;height:100%}</style>
</head>
<body>
<canvas id="flat"></canvas><canvas id="deep"></canvas>
<script>${js.replaceAll('</script', '<\\/script')}</script>
</body>
</html>
`;
writeFileSync(join(assets, 'lights.html'), page);
console.log(`lights.html  ${(page.length / 1024).toFixed(0)} KB`);

const exercises = book.sections.flatMap((s) => s.items.filter((i) => i.kind === 'ex'));
write(tests, 'timelines.json', Object.fromEntries(exercises.map((e) => [e.id, buildTimeline(e)])));
