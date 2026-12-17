import { describe, expect, it } from 'vitest';
import { spectrum } from '../src/spectrum';

const tone = (bin: number, size: number): Float32Array =>
  Float32Array.from({ length: 2048 }, (_, i) => size * Math.sin((2 * Math.PI * bin * i) / 2048));

describe('spectrum', () => {
  it('finds a tone where it is, as loud as a browser would say', () => {
    const s = spectrum(tone(100, 0.05));
    expect(s.indexOf(Math.max(...s))).toBe(100);
    // Half of 0.05, times the window's 0.42, is -39.6 dB.
    expect(s[100]).toBe(Math.floor((255 * (20 * Math.log10(0.05 * 0.5 * 0.42) + 90)) / 70));
    expect(s[300]).toBeLessThan(20);
  });

  it('is empty for silence', () => {
    expect(Math.max(...spectrum(new Float32Array(1024)))).toBe(0);
  });
});
