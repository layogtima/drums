// An exercise flattened onto one loop of beats: where the clicks fall, what the demo
// plays, and when a listener should expect to hear something.

import type { Exercise } from './data';

export interface LoopBar {
  /** Beat the bar starts on, from the top of the loop. */
  start: number;
  len: number;
  part: number;
  /** Index within its part, as the notation numbers it. */
  index: number;
  free: boolean;
}

export interface LoopNote {
  beat: number;
  /** Instrument letters. */
  notes: string;
  accent: boolean;
  bar: number;
}

/** A moment something should sound: every note on it, across both voices. */
export interface LoopOnset {
  beat: number;
  bar: number;
  /** Beats into its bar, matching the notation's data-t. */
  t: number;
  notes: string;
}

export interface LoopClick {
  beat: number;
  /** 0 is the first beat of a bar. */
  inBar: number;
  bar: number;
  /** An "and": halfway between two beats. */
  sub: boolean;
}

export interface Timeline {
  beats: number;
  bars: LoopBar[];
  notes: LoopNote[];
  onsets: LoopOnset[];
  clicks: LoopClick[];
  /** Beats of counting before the first pass: one bar of the opening time signature. */
  countIn: number;
  /** The shortest gap between two onsets, in beats (a whole bar if there are fewer than two). */
  minGap: number;
}

export function buildTimeline(ex: Exercise): Timeline {
  const bars: LoopBar[] = [];
  const notes: LoopNote[] = [];
  const clicks: LoopClick[] = [];
  const byBeat = new Map<number, LoopOnset>();
  let start = 0;
  ex.parts.forEach((part, pi) => {
    part.bars.forEach((bar, bi) => {
      const b = bars.length;
      bars.push({ start, len: bar.len, part: pi, index: bi, free: bar.free });
      for (let k = 0; k < bar.len; k++) {
        clicks.push({ beat: start + k, inBar: k, bar: b, sub: false });
        if (k + 0.5 < bar.len) clicks.push({ beat: start + k + 0.5, inBar: k, bar: b, sub: true });
      }
      for (const ev of bar.events) {
        const beat = round(start + ev.t);
        notes.push({ beat, notes: ev.n, accent: !!ev.a, bar: b });
        const seen = byBeat.get(beat);
        if (seen) seen.notes += ev.n;
        else byBeat.set(beat, { beat, bar: b, t: ev.t, notes: ev.n });
      }
      start = round(start + bar.len);
    });
  });
  const onsets = [...byBeat.values()].sort((a, b) => a.beat - b.beat);
  notes.sort((a, b) => a.beat - b.beat);
  let minGap = bars[0]?.len ?? 4;
  for (let i = 1; i < onsets.length; i++) minGap = Math.min(minGap, onsets[i].beat - onsets[i - 1].beat);
  // The loop wraps: the last note is followed by the first.
  if (onsets.length > 1) minGap = Math.min(minGap, start - onsets[onsets.length - 1].beat + onsets[0].beat);
  return { beats: start, bars, notes, onsets, clicks, countIn: bars[0]?.len ?? 4, minGap };
}

const round = (v: number): number => Math.round(v * 1e4) / 1e4;

/** The bar a loop beat falls in. */
export function barAt(tl: Timeline, beat: number): LoopBar {
  let found = tl.bars[0];
  for (const bar of tl.bars) {
    if (bar.start <= beat + 1e-9) found = bar;
    else break;
  }
  return found;
}
