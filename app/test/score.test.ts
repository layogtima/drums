import { describe, expect, it } from 'vitest';
import { Scorer, grade, sayEven, sayHit, sayLean, summarize, verdict } from '../src/score';

/** Sixteen quarter notes at 80 bpm, one pass. */
function pass(scorer: Scorer, offsets: (number | null)[], spb = 0.75, t0 = 10): void {
  scorer.span(0, t0, t0 + offsets.length * spb);
  offsets.forEach((_, i) => scorer.expect(t0 + i * spb, i, 0));
  offsets.forEach((ms, i) => {
    if (ms !== null) scorer.hit(t0 + i * spb + ms / 1000);
  });
}

describe('scoring a pass', () => {
  it('calls steady playing on the click clean', () => {
    const s = new Scorer();
    pass(s, [5, -8, 12, 0, -4, 9, -11, 3, 6, -2, 1, -7, 10, -5, 2, 0]);
    const stats = s.close(0);
    expect(stats.hit).toBe(16);
    expect(stats.clean).toBe(true);
    expect(Math.abs(stats.mean)).toBeLessThan(5);
    expect(verdict(stats)).toMatch(/^Clean/);
  });

  it('notices rushing', () => {
    const s = new Scorer();
    pass(
      s,
      Array.from({ length: 16 }, (_, i) => -48 + (i % 3) * 4),
    );
    const stats = s.close(0);
    expect(stats.clean).toBe(false);
    expect(stats.mean).toBeLessThan(-40);
    expect(verdict(stats)).toMatch(/^Rushing/);
  });

  it('notices dragging', () => {
    const s = new Scorer();
    pass(
      s,
      Array.from({ length: 16 }, () => 52),
    );
    expect(verdict(s.close(0))).toBe('Dragging a little. Lean forward into the beat.');
  });

  it('notices scatter that averages out', () => {
    const s = new Scorer();
    pass(
      s,
      Array.from({ length: 16 }, (_, i) => (i % 2 ? 55 : -55)),
    );
    const stats = s.close(0);
    expect(Math.abs(stats.mean)).toBeLessThan(1);
    expect(stats.spread).toBeGreaterThan(50);
    expect(verdict(stats)).toBe('Uneven: some notes came early, some late. Try it a touch slower.');
  });

  it('counts missing notes and reports each once', () => {
    const s = new Scorer();
    pass(s, [0, null, 0, null, 0, 0, 0, 0, null, 0, 0, 0, 0, 0, 0, 0]);
    const late = s.missed(100);
    expect(late.map((j) => j.key)).toEqual([1, 3, 8]);
    expect(s.missed(100)).toEqual([]);
    const stats = s.close(0);
    expect(stats.missed).toBe(3);
    expect(stats.clean).toBe(false);
    expect(verdict(stats)).toBe('3 notes slipped by without being played.');
  });

  it('tells a flam from an extra note', () => {
    const s = new Scorer(0.1);
    s.span(0, 0, 4);
    for (let i = 0; i < 4; i++) s.expect(i, i, 0);
    expect(s.hit(0.004).kind).toBe('note');
    expect(s.hit(0.045).kind).toBe('flam'); // a second limb, late to the same note
    expect(s.hit(0.5).kind).toBe('extra'); // nothing is written here
    const stats = s.close(0);
    expect(stats.flams).toBe(1);
    expect(stats.extras).toBe(1);
  });

  it('lets improvised bars and the count-in be', () => {
    const s = new Scorer(0.1);
    s.span(0, 10, 18);
    s.allow(14, 18);
    s.expect(10, 0, 0);
    expect(s.hit(15.37).kind).toBe('free');
    expect(s.hit(5).kind).toBe('free'); // before the pass began
    expect(s.close(0).extras).toBe(0);
  });

  it('gives each hit to the nearest unplayed note', () => {
    const s = new Scorer(0.12);
    s.span(0, 0, 2);
    s.expect(0, 0, 0);
    s.expect(0.2, 1, 0);
    const a = s.hit(0.09);
    const b = s.hit(0.11);
    expect(a).toMatchObject({ kind: 'note', key: 0 });
    expect(b).toMatchObject({ kind: 'note', key: 1 });
  });

  it('says so when nothing was heard', () => {
    const stats = summarize(
      0,
      [
        { key: 0, pass: 0, ms: null },
        { key: 1, pass: 0, ms: null },
      ],
      0,
      0,
    );
    expect(stats.heard).toBe(false);
    expect(verdict(stats)).toMatch(/didn’t hear a thing/);
  });

  it('grades single hits', () => {
    expect(grade(0)).toBe('ok');
    expect(grade(-24)).toBe('ok');
    expect(grade(-40)).toBe('early');
    expect(grade(31)).toBe('late');
    expect(grade(null)).toBe('miss');
  });

  it('says it in words, never in milliseconds', () => {
    expect(sayHit(4)).toBe('On it.');
    expect(sayHit(-38)).toBe('A touch early.');
    expect(sayHit(70)).toBe('Late.');
    expect(sayHit(-140)).toBe('Way early.');
    expect(sayLean(3)).toBe('on the click');
    expect(sayLean(-45)).toBe('a little early');
    expect(sayLean(90)).toBe('late');
    expect(sayEven(10)).toBe('very even');
    expect(sayEven(48)).toBe('uneven');
    const said: string[] = [];
    for (let ms = -200; ms <= 200; ms += 7) {
      said.push(sayHit(ms), sayLean(ms), sayEven(Math.abs(ms)));
      const s = new Scorer();
      pass(
        s,
        Array.from({ length: 16 }, (_, i) => ms / 4 + (i % 2 ? ms / 3 : -ms / 3)),
      );
      said.push(verdict(s.close(0)));
    }
    for (const line of said) expect(line).not.toMatch(/\d\s*ms\b|millisecond|±/);
  });
});
