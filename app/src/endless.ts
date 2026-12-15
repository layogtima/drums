// Endless: four bars at a time, written while you play, for as long as you play.
//
// The bars come from the book itself (every distinct bar in 4/4, engraved alone by
// src/export_app.py into endless.json). A phrase is four of them, joined two to a line,
// chosen by a small story that goes round and round: settle into a groove, answer it,
// move somewhere new, take a turn of your own, go quiet, bring it home. Each time round
// it asks a little more of you, or a little less if the last few passes were rough.
//
// With the demo on it stops teaching and starts showing off: the busiest grooves and
// fills from the show-off pieces, a crash on every new groove, no rests.

import type { Bar, Exercise, Sys } from './data';
import { buildTimeline, type Timeline } from './timeline';

type Kind = 'groove' | 'fill' | 'sparse' | 'free' | 'other';

interface LibBar {
  svg: string;
  top: number;
  height: number;
  bar: Bar;
  kind: Kind;
  crash: boolean;
  level: number;
  dense: number;
  from: string;
}

interface Library {
  w: number;
  crop: number;
  x0: number;
  x1: number;
  staff: [number, number];
  bars: LibBar[];
}

export interface Phrase {
  pass: number;
  ex: Exercise;
  tl: Timeline;
  /** The chapter's name, short. */
  chapter: string;
  /** One line about what to listen for. */
  line: string;
}

export const ENDLESS_ID = 'E';

let lib: Library | null = null;

/** Fetch the bars (once). Small, but only wanted when someone picks Endless. */
export async function loadEndless(): Promise<void> {
  if (lib) return;
  lib = (await import('./endless.json')).default as unknown as Library;
}

export const endlessReady = (): boolean => lib !== null;

/** How hard a bar is to play, 1 to 3, from how many separate moments it asks for. */
const tier = (b: LibBar): number => (b.dense <= 5 ? 1 : b.dense <= 9 ? 2 : 3);

/** A seeded random, so one run can be replayed while testing. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Slot = 'G' | 'C' | 'F' | 'S' | 'Y' | 'N';
// G the phrase's groove · C the groove's bar with a crash on one (or a crash groove)
// F a fill · S a sparse bar · Y your bar (improvise) · N a new groove, for the rest

interface Chapter {
  name: string;
  lines: string[];
  slots: Slot[];
}

const STORY: Chapter[] = [
  {
    name: 'Settle in.',
    lines: [
      'One groove, four times. Can you make the fourth sound exactly like the first?',
      'Nothing changes for four bars. That is the whole exercise, and the hardest part of it.',
    ],
    slots: ['G', 'G', 'G', 'G'],
  },
  {
    name: 'An answer.',
    lines: [
      'Three bars saying something, one bar answering back. Keep the answer in time.',
      'Listen to where the fill ends. Bar one of the next phrase is waiting for you there.',
    ],
    slots: ['G', 'G', 'G', 'F'],
  },
  {
    name: 'Somewhere new.',
    lines: [
      'A crash opens the door, and on the other side is a new groove. Walk through without slowing down.',
      'New groove. Does it feel faster? It isn’t. Only the notes changed.',
    ],
    slots: ['C', 'G', 'G', 'F'],
  },
  {
    name: 'Your turn.',
    lines: [
      'Two bars written, two bars blank. The blank ones are yours. Play anything, but keep the time.',
      'Make something up in the empty bars. Simple is brave. Then come back to the groove.',
    ],
    slots: ['G', 'G', 'Y', 'Y'],
  },
  {
    name: 'Quiet now.',
    lines: [
      'Fewer notes. Hear how much room the silence makes?',
      'Space is part of the music. Count the rests as carefully as the notes.',
    ],
    slots: ['S', 'S', 'S', 'F'],
  },
  {
    name: 'Bring it home.',
    lines: [
      'Everything you have, and then land it. The last bar decides how the whole thing felt.',
      'Big now. Two fills in a row, and the next bar one comes in like a door slamming.',
    ],
    slots: ['C', 'G', 'F', 'F'],
  },
];

const SHOW: Chapter[] = [
  { name: 'The drop.', lines: ['Crash, and the groove comes in.'], slots: ['C', 'G', 'G', 'F'] },
  { name: 'Break.', lines: ['Hands everywhere.'], slots: ['G', 'F', 'G', 'F'] },
  { name: 'Ride it out.', lines: ['Keep it rolling.'], slots: ['C', 'G', 'N', 'F'] },
  { name: 'Fill city.', lines: ['No groove survives this.'], slots: ['F', 'F', 'C', 'F'] },
  { name: 'Lock in.', lines: ['One groove, three times, then off a cliff.'], slots: ['G', 'G', 'G', 'F'] },
];

export class Endless {
  private phrases = new Map<number, Phrase>();
  /** The furthest pass written so far, and the furthest the story has grown harder at. */
  private top = -1;
  private climbed = 0;
  private random: () => number;
  /** How far up the difficulty the story has climbed: 1 to 3, in halves. */
  private heat = 1;
  private lastGroove: LibBar | null = null;
  /** Asked before each phrase is written: while the demo plays it, it shows off. */
  show: () => boolean = () => false;

  constructor(seed = Date.now()) {
    this.random = rng(seed);
  }

  /** The phrase for a pass, writing it (and any before it) if it does not exist yet. */
  phrase(pass: number): Phrase {
    const p = this.phrases.get(pass);
    if (p) return p;
    // The story is told in order: write every phrase up to this one.
    for (let k = Math.min(this.top + 1, pass); k <= pass; k++) this.phrases.set(k, this.write(k));
    this.top = Math.max(this.top, pass);
    // Keep a few behind for late hits; let the rest go.
    for (const k of [...this.phrases.keys()]) if (k < this.top - 3) this.phrases.delete(k);
    return this.phrases.get(pass)!;
  }

  /** Unwrite every phrase from this pass on; they are written again when asked for. */
  forget(from: number): void {
    for (const k of [...this.phrases.keys()]) if (k >= from) this.phrases.delete(k);
    this.top = Math.min(this.top, from - 1);
  }

  /** How the last pass went: the story climbs on clean ones and eases off on rough ones. */
  result(clean: boolean): void {
    this.heat = Math.min(3, Math.max(1, this.heat + (clean ? 0.25 : -0.25)));
  }

  private pick<T>(list: T[]): T {
    return list[Math.floor(this.random() * list.length)];
  }

  private pool(kind: Kind, crash?: boolean): LibBar[] {
    const L = lib!;
    const showing = this.show();
    const cap = showing ? 3 : Math.floor(this.heat);
    const floor = showing ? 2 : 1;
    let list = L.bars.filter((b) => b.kind === kind && tier(b) <= cap && tier(b) >= Math.min(floor, cap));
    if (crash !== undefined) list = list.filter((b) => b.crash === crash);
    if (showing) {
      const showy = list.filter((b) => b.from === 'show');
      if (showy.length >= 4) list = showy;
    } else if (list.length > 6) {
      // Lean towards the top of the range, so climbing is felt.
      const top = list.filter((b) => tier(b) === cap);
      if (top.length >= 3 && this.random() < 0.6) list = top;
    }
    if (list.length) return list;
    return L.bars.filter((b) => b.kind === kind);
  }

  private groove(fresh: boolean): LibBar {
    if (!fresh && this.lastGroove) return this.lastGroove;
    const list = this.pool('groove', false);
    let g = this.pick(list);
    for (let tries = 0; tries < 4 && g === this.lastGroove; tries++) g = this.pick(list);
    this.lastGroove = g;
    return g;
  }

  private write(pass: number): Phrase {
    const showing = this.show();
    // Chapter by chapter, round and round. After each full round the story asks a little more.
    const chapter = showing ? this.pick(SHOW) : STORY[pass % STORY.length];
    if (!showing && pass > this.climbed && pass % STORY.length === 0) {
      this.climbed = pass;
      this.heat = Math.min(3, this.heat + 0.5);
    }
    const bars: LibBar[] = [];
    let groove = this.groove(false);
    for (const slot of chapter.slots) {
      if (slot === 'G') bars.push(groove);
      else if (slot === 'N') bars.push((groove = this.groove(true)));
      else if (slot === 'C') {
        const crashes = this.pool('groove', true);
        const c = crashes.length ? this.pick(crashes) : this.groove(true);
        bars.push(c);
        if (c.crash) {
          // The crash bar is the doorway; the groove after it is a fresh one.
          groove = this.groove(true);
        }
      } else if (slot === 'F') bars.push(this.pick(this.pool('fill')));
      else if (slot === 'S') bars.push(this.pick(this.pool('sparse')));
      else if (slot === 'Y') {
        const free = lib!.bars.filter((b) => b.kind === 'free');
        bars.push(free.length ? free[0] : this.pick(this.pool('sparse')));
      }
    }
    const ex = compose(bars);
    return { pass, ex, tl: buildTimeline(ex), chapter: chapter.name, line: this.pick(chapter.lines) };
  }
}

/** Four engraved bars, two to a line, as one exercise. */
function compose(bars: LibBar[]): Exercise {
  const L = lib!;
  const systems: Sys[] = [];
  for (let i = 0; i < bars.length; i += 2) systems.push(line(L, bars[i], bars[i + 1], i));
  return {
    kind: 'ex',
    id: ENDLESS_ID,
    title: 'Endless',
    level: 2,
    tempos: [60, 70, 80, 90, 100],
    parts: [{ time: [4, 4], bars: bars.map((b) => b.bar), systems }],
  };
}

function line(L: Library, a: LibBar, b: LibBar, first: number): Sys {
  const top = Math.min(a.top, b.top);
  const height = Math.max(a.top + a.height, b.top + b.height) - top;
  const shift = L.w - 0.4 - L.crop;
  // The time signature belongs on the phrase's first line only.
  const tagged = (svg: string, index: number): string => {
    const out = svg.replaceAll('data-b="0"', `data-b="${index}"`);
    return index === 0 ? out : out.replace(/<text[^>]*class="ts"[^>]*>[^<]*<\/text>/g, '');
  };
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" class="music" viewBox="0 ${top} 100 ${height}">` +
    `<svg x="0" y="${a.top}" width="${L.w}" height="${a.height}" viewBox="0 ${a.top} ${L.w} ${a.height}">${tagged(a.svg, first)}</svg>` +
    `<svg x="${L.w - 0.4}" y="${b.top}" width="${L.w - L.crop}" height="${b.height}" viewBox="${L.crop} ${b.top} ${L.w - L.crop} ${b.height}">${tagged(b.svg, first + 1)}</svg>` +
    `</svg>`;
  return {
    svg,
    bars: [
      { index: first, x0: L.x0, x1: L.x1 },
      { index: first + 1, x0: L.x0 + shift, x1: L.x1 + shift },
    ],
    top,
    height,
    width: 100,
    staff: L.staff,
  };
}
