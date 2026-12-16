import { describe, expect, it } from 'vitest';
import { BOOK, EXERCISES, clickOnly, exerciseById } from '../src/data';
import { barAt, buildTimeline, type Timeline } from '../src/timeline';
import { isCleared, load, save, streak, type LogEntry, type Saved } from '../src/store';

describe('the book', () => {
  it('holds every exercise the booklet prints, and the show-off pieces', () => {
    expect(EXERCISES.length).toBe(104);
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(104);
    expect(BOOK.sections.map((s) => s.part)).toContain('lab');
  });

  it('keeps every note inside its bar and on a line of notation', () => {
    for (const ex of EXERCISES) {
      for (const part of ex.parts) {
        const drawn = part.systems.reduce((n, s) => n + s.bars.length, 0);
        expect(drawn, ex.id).toBe(part.bars.length);
        for (const bar of part.bars) {
          for (const ev of bar.events) expect(ev.t + ev.d, ex.id).toBeLessThanOrEqual(bar.len + 1e-6);
        }
        for (const sys of part.systems) expect(sys.svg, ex.id).not.toContain('#000');
      }
    }
  });

  it('tags a drawn note for every note it expects', () => {
    for (const ex of EXERCISES) {
      ex.parts.forEach((part) => {
        const svg = part.systems.map((s) => s.svg).join('');
        part.bars.forEach((bar, bi) => {
          // A "same again" bar has notes to play but nothing new drawn.
          const repeat = bar.events.length > 0 && !svg.includes(`data-b="${bi}"`);
          if (repeat) return;
          for (const ev of bar.events) {
            const t = String(Math.round(ev.t * 100) / 100);
            expect(svg.includes(`data-b="${bi}" data-t="${t}"`), `${ex.id} bar ${bi + 1} beat ${ev.t}`).toBe(true);
          }
        });
      });
    }
  });
});

/** The beats on which something sounds, in order. */
const moments = (tl: Timeline): number[] => [...new Set(tl.notes.map((n) => n.beat))].sort((a, b) => a - b);
/** Every instrument that sounds on a beat, as sorted letters. */
const soundingAt = (tl: Timeline, beat: number): string =>
  [
    ...tl.notes
      .filter((n) => n.beat === beat)
      .map((n) => n.notes)
      .join(''),
  ]
    .sort()
    .join('');

describe('timelines', () => {
  it('lays the beat out on four bars of four', () => {
    const tl = buildTimeline(exerciseById('D11')!);
    expect(tl.beats).toBe(16);
    expect(tl.bars.length).toBe(4);
    expect(moments(tl).length).toBe(16);
    expect(soundingAt(tl, 0)).toBe('bh');
    expect(soundingAt(tl, 1)).toBe('hs');
    expect(tl.clicks.filter((c) => !c.sub).length).toBe(16);
    expect(tl.countIn).toBe(4);
  });

  it('finds eighth notes', () => {
    const tl = buildTimeline(exerciseById('D22')!);
    expect(moments(tl).length).toBe(32);
    expect(moments(tl)[1] - moments(tl)[0]).toBe(0.5);
  });

  it('follows changes of time signature', () => {
    const tl = buildTimeline(exerciseById('X12')!);
    const lens = tl.bars.map((b) => b.len);
    expect(lens.slice(0, 4)).toEqual([5, 5, 5, 5]);
    expect(lens.slice(4)).toEqual([7, 7]);
    expect(tl.beats).toBe(34);
    expect(tl.countIn).toBe(5);
    expect(barAt(tl, 20).len).toBe(7);
    expect(barAt(tl, 19.5).len).toBe(5);
  });

  it('expects nothing in bars that are yours', () => {
    const tl = buildTimeline(exerciseById('G4')!);
    const free = tl.bars.filter((b) => b.free);
    expect(free.length).toBe(4);
    for (const n of tl.notes) expect(tl.bars[n.bar].free).toBe(false);
    // "Same again" bars are played, though nothing new is drawn.
    expect(new Set(tl.notes.filter((n) => n.bar === 1).map((n) => n.beat)).size).toBe(4);
  });

  it('makes a metronome of any length', () => {
    const tl = buildTimeline(clickOnly(7));
    expect(tl.beats).toBe(7);
    expect(tl.notes.length).toBe(0);
    expect(tl.bars[0].free).toBe(true);
  });
});

describe('what is remembered', () => {
  const memory = (): Storage => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as unknown as Storage;
  };

  it('round-trips', () => {
    const store = memory();
    const s: Saved = load(store);
    s.cleared.D11 = [80];
    s.notes.D11 = 'left hand late';
    save(s, store);
    const back = load(store);
    expect(back.notes.D11).toBe('left hand late');
    expect(isCleared(back, 'D11', 70)).toBe(true);
    expect(isCleared(back, 'D11', 80)).toBe(true);
    expect(isCleared(back, 'D11', 90)).toBe(false);
  });

  it('counts days in a row', () => {
    const day = 86_400_000;
    const now = new Date(2026, 11, 14, 20).getTime();
    const at = (d: number): LogEntry => ({
      at: now - d * day,
      id: 'D11',
      title: '',
      bpm: 80,
      seconds: 60,
      passes: 0,
    });
    expect(streak([at(0), at(1), at(2), at(4)], now)).toBe(3);
    expect(streak([at(1), at(2)], now)).toBe(2); // today is still open
    expect(streak([at(3)], now)).toBe(0);
    expect(streak([], now)).toBe(0);
  });
});
