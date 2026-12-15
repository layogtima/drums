import { describe, expect, it } from 'vitest';
import { Pacer, SHARP } from '../src/pace';

/** Run a pacer for some seconds on a device whose frame time depends on the sharpness in use. */
function run(p: Pacer, seconds: number, frameTime: (share: number) => number, density = 2): number[] {
  const steps: number[] = [];
  for (let t = 0; t < seconds; ) {
    const dt = frameTime(p.share);
    p.frame(dt, true, density);
    steps.push(p.step);
    t += dt;
  }
  return steps;
}

describe('how sharp the stage is drawn', () => {
  it('stays at full on a quick device', () => {
    const p = new Pacer();
    expect(Math.max(...run(p, 20, () => 1 / 60))).toBe(0);
    expect(p.off).toBe(false);
  });

  it('a thirty-a-second screen is not a slow device: one try, then full sharpness for good', () => {
    const p = new Pacer();
    const steps = run(p, 30, () => 1 / 30);
    expect(Math.max(...steps)).toBe(1);
    expect(p.step).toBe(0);
    expect(p.off).toBe(true);
    // and the blurry spell lasts about a second, not the session
    expect(steps.filter((s) => s > 0).length).toBeLessThan(45);
    expect(run(p, 30, () => 1 / 30).every((s) => s === 0)).toBe(true);
  });

  it('steps down where fewer pixels really are quicker, and keeps the gain', () => {
    const p = new Pacer();
    // Drawing costs in proportion to the pixels: 36 ms a frame at full sharpness.
    const steps = run(p, 5, (share) => 0.036 * share * share);
    expect(p.off).toBe(false);
    expect(steps[steps.length - 1]).toBeGreaterThan(0);
  });

  it('never goes below about one pixel to the point', () => {
    const p = new Pacer();
    run(p, 30, (share) => 0.08 * share * share, 1);
    // On a 1× screen the first step (0.85) is already under the floor.
    expect(p.step).toBe(0);
    const q = new Pacer();
    run(q, 30, (share) => 0.08 * share * share, 2);
    expect(2 * SHARP[q.step]).toBeGreaterThanOrEqual(0.9);
  });

  it('says nothing while nothing moves', () => {
    const p = new Pacer();
    for (let i = 0; i < 600; i++) expect(p.frame(1 / 20, false, 2)).toBe(false);
    expect(p.step).toBe(0);
  });
});
