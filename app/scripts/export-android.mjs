// Hands the book to the native Android app (../../android-native): the exercises with their engraved
// music, the booklet's side boxes as plain blocks, and the painted shapes from the stylesheet.
// Also writes what buildTimeline() makes of every exercise, for the Kotlin copy to be tested against.

import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';
import { buildTimeline } from '../src/timeline.ts';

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

const css = readFileSync(join(app, 'src', 'style.css'), 'utf8');
const shape = (name) => {
  const found = css.match(new RegExp(`--${name}: url\\("data:[^"]*?path d='([^']+)'`));
  if (!found) throw new Error(`No --${name} in style.css`);
  return found[1];
};
write(assets, 'paint.json', { drops: ['drop1', 'drop2', 'drop3'].map(shape), brush: shape('brush') });

const exercises = book.sections.flatMap((s) => s.items.filter((i) => i.kind === 'ex'));
write(tests, 'timelines.json', Object.fromEntries(exercises.map((e) => [e.id, buildTimeline(e)])));
