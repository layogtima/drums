// The booklet, as data. book.json is written by ../src/export_app.py from the same
// source the printed pages are built from, so the app and the paper never disagree.
// The show-off pieces (../src/songs.py) are the one thing here that is not in print.

import raw from './book.json?raw';

/** One note (or several struck together by one voice): `t` and `d` in beats from the bar's start. */
export interface Ev {
  t: number;
  d: number;
  /** Instrument letters, as in the engraver: h r c s k t f b p. */
  n: string;
  /** Voice: 0 stems up, 1 stems down. */
  v: number;
  /** Accented. */
  a?: number;
}

export interface Bar {
  /** Length in beats. */
  len: number;
  /** A slashed bar: improvise. Nothing is expected, nothing is wrong. */
  free: boolean;
  events: Ev[];
}

/** One line of notation: the SVG and where its bars sit inside it. */
export interface Sys {
  svg: string;
  bars: { index: number; x0: number; x1: number }[];
  top: number;
  height: number;
  width: number;
  /** Top and bottom staff lines, in the SVG's units. */
  staff: [number, number];
}

export interface Part {
  time: [number, number];
  bars: Bar[];
  systems: Sys[];
}

export interface Exercise {
  kind: 'ex';
  id: string;
  title: string;
  level: 1 | 2 | 3;
  tempos: number[];
  when?: string;
  note?: string;
  hist?: string;
  twist?: string;
  parts: Part[];
}

export interface Html {
  kind: 'html';
  html: string;
}

export type PartId = 'warm' | 'drill' | 'wild' | 'show' | 'lab';

export interface Section {
  part: PartId;
  tag: string;
  title: string;
  intro: string;
  items: (Exercise | Html)[];
}

export interface Edition {
  number: number;
  name: string;
  date: string;
  what: string;
}

export interface Book {
  sections: Section[];
  manifesto: string[];
  /** The edition the PDFs are, when they were made, and every edition so far, newest first. */
  edition: { number: number; name: string; made: string; history: Edition[] };
}

export const BOOK = JSON.parse(raw) as Book;

/** The metronome on its own: one free bar, so nothing is expected and nothing is judged. */
export function clickOnly(beats = 4): Exercise {
  return {
    kind: 'ex',
    id: 'M',
    title: 'Just the click',
    level: 1,
    tempos: [60, 80, 100, 120],
    note: 'No page. No rules. Play anything, as long as it lands.',
    parts: [{ time: [beats, 4], bars: [{ len: beats, free: true, events: [] }], systems: [] }],
  };
}

export const EXERCISES: Exercise[] = BOOK.sections.flatMap((s) => s.items.filter((i): i is Exercise => i.kind === 'ex'));

export function exerciseById(id: string): Exercise | undefined {
  return EXERCISES.find((e) => e.id === id);
}

export const PART_NAMES: Record<PartId, string> = { warm: 'Warm up', drill: 'Drill', wild: 'Go wild', show: 'Show off', lab: 'Lab' };
