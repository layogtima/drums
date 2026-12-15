import { beforeAll, describe, expect, it } from 'vitest';
import { Endless, loadEndless } from '../src/endless';

beforeAll(loadEndless);

describe('endless', () => {
  it('writes four bars of 4/4 a pass, two lines of two, for as long as asked', () => {
    const run = new Endless(7);
    for (let pass = 0; pass < 60; pass++) {
      const p = run.phrase(pass);
      expect(p.tl.beats).toBe(16);
      expect(p.ex.parts[0].bars).toHaveLength(4);
      expect(p.ex.parts[0].systems).toHaveLength(2);
      expect(p.ex.parts[0].bars.every((b) => b.len === 4)).toBe(true);
      expect(p.line.length).toBeGreaterThan(10);
    }
  });

  it('tells the story in order, and the same phrase twice is the same phrase', () => {
    const run = new Endless(3);
    const names = [0, 1, 2, 3, 4, 5].map((k) => run.phrase(k).chapter);
    expect(names).toEqual(['Settle in.', 'An answer.', 'Somewhere new.', 'Your turn.', 'Quiet now.', 'Bring it home.']);
    expect(run.phrase(5)).toBe(run.phrase(5));
  });

  it('settles into one groove before it answers it', () => {
    const bars = new Endless(11).phrase(0).ex.parts[0].bars;
    expect(new Set(bars.map((b) => JSON.stringify(b.events))).size).toBe(1);
  });

  it('shows off while the demo plays, and rewrites from where it is told to', () => {
    let demo = false;
    const run = new Endless(5);
    run.show = () => demo;
    expect(run.phrase(0).chapter).toBe('Settle in.');
    demo = true;
    run.forget(1);
    for (let k = 1; k < 12; k++) {
      expect(['The drop.', 'Break.', 'Ride it out.', 'Fill city.', 'Lock in.']).toContain(run.phrase(k).chapter);
      expect(run.phrase(k).ex.parts[0].bars.some((b) => b.free)).toBe(false);
    }
  });
});
