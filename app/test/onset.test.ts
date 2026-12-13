import { describe, expect, it } from 'vitest';
import { OnsetDetector, band, type Onset } from '../src/onset';

const SR = 48000;

/** A drum-ish hit: a sine (or noise) with a 1 ms attack that dies away. */
function hit(buf: Float32Array, at: number, kind: 'kick' | 'snare' | 'hat', level = 0.6): void {
  const start = Math.round(at * SR);
  const len = Math.round(0.18 * SR);
  let seed = 7;
  const noise = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647) * 2 - 1;
  };
  let hp = 0;
  let prev = 0;
  for (let i = 0; i < len && start + i < buf.length; i++) {
    const t = i / SR;
    const attack = Math.min(1, t / 0.001);
    let v: number;
    if (kind === 'kick') v = Math.sin(2 * Math.PI * 62 * t) * Math.exp(-t / 0.07);
    else if (kind === 'snare') v = (Math.sin(2 * Math.PI * 190 * t) * 0.5 + noise() * 0.5) * Math.exp(-t / 0.05);
    else {
      // Hi-hat: noise with the lows taken out.
      const n = noise();
      hp = 0.5 * (hp + n - prev);
      prev = n;
      v = hp * Math.exp(-t / 0.025);
    }
    buf[start + i] += v * attack * level;
  }
}

function run(buf: Float32Array, block = 128): Onset[] {
  const det = new OnsetDetector(SR);
  const out: Onset[] = [];
  for (let i = 0; i + block <= buf.length; i += block) det.process(buf.subarray(i, i + block), i, (o) => out.push(o));
  return out;
}

describe('hearing hits', () => {
  it('finds each hit within a few milliseconds', () => {
    const buf = new Float32Array(SR * 4);
    const times = [0.5, 1.25, 2.0, 2.75, 3.5];
    for (const t of times) hit(buf, t, 'snare');
    const found = run(buf);
    expect(found.length).toBe(times.length);
    found.forEach((o, i) => expect(Math.abs(o.time - times[i])).toBeLessThan(0.004));
  });

  it('keeps up with eighth notes at 100 bpm', () => {
    const buf = new Float32Array(SR * 4);
    const times = Array.from({ length: 10 }, (_, i) => 0.4 + i * 0.3);
    for (const t of times) hit(buf, t, 'hat', 0.4);
    expect(run(buf).length).toBe(10);
  });

  it('hears one hit, not several, in a ringing drum', () => {
    const buf = new Float32Array(SR * 2);
    hit(buf, 0.5, 'kick', 0.9);
    expect(run(buf).length).toBe(1);
  });

  it('ignores a quiet room', () => {
    const buf = new Float32Array(SR * 2);
    let seed = 3;
    for (let i = 0; i < buf.length; i++) {
      seed = (seed * 16807) % 2147483647;
      buf[i] = ((seed / 2147483647) * 2 - 1) * 0.003;
    }
    expect(run(buf).length).toBe(0);
  });

  it('tells low from middle from high', () => {
    const buf = new Float32Array(SR * 3);
    hit(buf, 0.5, 'kick');
    hit(buf, 1.5, 'snare');
    hit(buf, 2.5, 'hat');
    expect(run(buf).map(band)).toEqual(['low', 'mid', 'high']);
  });

  it('stamps the same times whatever the block size', () => {
    const buf = new Float32Array(SR * 2);
    hit(buf, 0.7, 'snare');
    hit(buf, 1.3, 'snare');
    const a = run(buf, 128).map((o) => o.time);
    const b = run(buf, 4096).map((o) => o.time);
    expect(a).toEqual(b);
  });
});
