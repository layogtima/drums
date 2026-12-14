import { describe, expect, it } from 'vitest';
import { BANDS, Bands, edges, VOICE_BANDS } from '../src/bands';

const HZ = 48000 / 2048;

/** A spectrum with one loud peak at `f` Hz, in the analyser's 0..255 scale. */
function peak(f: number): Uint8Array {
  const freq = new Uint8Array(1024);
  const at = Math.round(f / HZ);
  for (let i = -1; i <= 1; i++) freq[at + i] = 230;
  return freq;
}

describe('bands', () => {
  it('splits the spectrum into twelve rising bands, none empty', () => {
    const e = edges(HZ, 1024);
    expect(e.length).toBe(BANDS + 1);
    for (let k = 0; k < BANDS; k++) expect(e[k + 1]).toBeGreaterThan(e[k]);
  });

  it('puts a low thump in the lowest bands and a hiss in the highest', () => {
    const low = new Bands();
    const high = new Bands();
    for (let i = 0; i < 10; i++) {
      low.feed({ freq: peak(60), wave: new Float32Array(2048), hz: HZ }, 1 / 60);
      high.feed({ freq: peak(9000), wave: new Float32Array(2048), hz: HZ }, 1 / 60);
    }
    const top = (b: Bands): number => b.v.indexOf(Math.max(...b.v));
    expect(top(low)).toBeLessThanOrEqual(1);
    expect(top(high)).toBeGreaterThanOrEqual(9);
  });

  it('learns the hum of a room and stops seeing it', () => {
    const b = new Bands();
    const hum = { freq: peak(120), wave: new Float32Array(1024), hz: HZ };
    for (let i = 0; i < 60 * 20; i++) b.feed(hum, 1 / 60, true);
    expect(Math.max(...b.v)).toBeLessThan(0.05);
  });

  it('lets go when the sound stops', () => {
    const b = new Bands();
    for (let i = 0; i < 10; i++) b.feed({ freq: peak(200), wave: new Float32Array(2048), hz: HZ }, 1 / 60);
    for (let i = 0; i < 60; i++) b.feed(null, 1 / 60);
    expect(Math.max(...b.v)).toBeLessThan(0.01);
  });

  it('knows roughly what every drum sounds like', () => {
    for (const shape of Object.values(VOICE_BANDS)) expect(shape.length).toBe(BANDS);
    const top = (v: readonly number[]): number => v.indexOf(Math.max(...v));
    expect(top(VOICE_BANDS.kick)).toBeLessThan(top(VOICE_BANDS.snare));
    expect(top(VOICE_BANDS.snare)).toBeLessThan(top(VOICE_BANDS.hatC));
    expect(top(VOICE_BANDS.floor)).toBeLessThan(top(VOICE_BANDS.tom1));
  });
});
