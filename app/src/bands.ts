// What the sound is made of, in twelve bands from the lowest thump to the highest hiss,
// for the visualizer to take its shape from. Pure arithmetic: no audio objects in here.

import type { Voice } from './kits';

/** One look at a sound: its spectrum (in the analyser's 0..255 decibel scale) and its wave. */
export interface Heard {
  freq: Uint8Array;
  wave: Float32Array;
  /** How many Hz each spectrum bin is wide. */
  hz: number;
}

export const BANDS = 12;
export const WAVE = 32;
const LO = 40;
const HI = 16000;

/** Where each band starts and ends, as spectrum bins: BANDS + 1 numbers, each band at least one bin wide. */
export function edges(hz: number, bins: number): Uint16Array {
  const out = new Uint16Array(BANDS + 1);
  for (let k = 0; k <= BANDS; k++) {
    const f = LO * (HI / LO) ** (k / BANDS);
    out[k] = Math.min(bins, Math.max(k === 0 ? 0 : out[k - 1] + 1, Math.round(f / hz)));
  }
  return out;
}

/**
 * What each drum sounds like, roughly, band by band. Used when a note has no sound of
 * its own to look at (the written notes with the demo switched off), so the picture still
 * answers it, and in the right shape.
 */
export const VOICE_BANDS: Record<Voice, readonly number[]> = {
  kick: [0.9, 1, 0.7, 0.35, 0.15, 0.08, 0.06, 0.1, 0.12, 0.06, 0.03, 0.02],
  snare: [0.08, 0.18, 0.45, 0.7, 0.8, 0.7, 0.6, 0.55, 0.6, 0.5, 0.35, 0.2],
  rim: [0, 0.04, 0.1, 0.2, 0.4, 0.7, 0.8, 0.6, 0.4, 0.3, 0.2, 0.1],
  hatC: [0, 0, 0, 0.02, 0.05, 0.08, 0.15, 0.3, 0.55, 0.85, 1, 0.8],
  hatO: [0, 0, 0.02, 0.04, 0.08, 0.12, 0.25, 0.45, 0.7, 0.95, 1, 0.9],
  hatPedal: [0, 0, 0, 0.02, 0.04, 0.06, 0.12, 0.25, 0.45, 0.6, 0.55, 0.4],
  crashL: [0.04, 0.08, 0.12, 0.2, 0.3, 0.45, 0.6, 0.75, 0.85, 0.9, 0.85, 0.7],
  crashR: [0.04, 0.08, 0.12, 0.2, 0.3, 0.45, 0.6, 0.75, 0.85, 0.9, 0.85, 0.7],
  ride: [0, 0.04, 0.1, 0.15, 0.25, 0.5, 0.7, 0.6, 0.55, 0.6, 0.55, 0.4],
  rideBell: [0, 0.02, 0.05, 0.1, 0.3, 0.8, 1, 0.6, 0.4, 0.35, 0.3, 0.2],
  tom1: [0.08, 0.2, 0.45, 0.7, 1, 0.5, 0.3, 0.25, 0.2, 0.1, 0.05, 0.02],
  tom2: [0.1, 0.3, 0.7, 1, 0.6, 0.35, 0.25, 0.2, 0.15, 0.08, 0.04, 0.02],
  floor: [0.25, 0.6, 1, 0.6, 0.35, 0.2, 0.15, 0.12, 0.1, 0.05, 0.03, 0.01],
};

/** Seconds a band takes to rise, and to fall: the low ones are slow to let go, like the sound. */
const RISE = 0.012;
const FALL = [0.14, 0.14, 0.14, 0.14, 0.11, 0.11, 0.11, 0.11, 0.08, 0.08, 0.08, 0.08];

export class Bands {
  /** Each band now, 0..1, smoothed and scaled to how loud things have been lately. */
  readonly v = new Float32Array(BANDS);
  /** The sound's wave, slowed down to 32 points, about -1..1. */
  readonly wave = new Float32Array(WAVE);
  /** Whether there was sound to look at, last time. */
  flowing = false;

  private raw = new Float32Array(BANDS);
  private ref = 0.25;
  private floor = new Float32Array(BANDS);
  private cut: Uint16Array | null = null;
  private cutFor = '';

  /** Take one look. `quietRoom`: learn the room's hum (a microphone) and ignore it. */
  feed(h: Heard | null, dt: number, quietRoom = false): void {
    this.flowing = !!h;
    if (h) {
      const key = `${h.hz}:${h.freq.length}`;
      if (key !== this.cutFor) {
        this.cut = edges(h.hz, h.freq.length);
        this.cutFor = key;
      }
      const cut = this.cut as Uint16Array;
      let top = 0;
      for (let k = 0; k < BANDS; k++) {
        let sum = 0;
        for (let i = cut[k]; i < cut[k + 1]; i++) sum += h.freq[i];
        let x = sum / Math.max(1, cut[k + 1] - cut[k]) / 255;
        if (quietRoom) {
          // Down at once, up only over a few seconds: what stays is the room, not the drums.
          this.floor[k] = x < this.floor[k] ? x : this.floor[k] + (x - this.floor[k]) * (1 - Math.exp(-dt / 4));
          x = Math.max(0, x - this.floor[k] - 0.08);
        }
        this.raw[k] = x;
        top = Math.max(top, x);
      }
      this.ref = Math.max(this.ref * Math.exp(-dt / 6), top, 0.25);
      this.waveFrom(h.wave);
    } else {
      this.raw.fill(0);
      for (let i = 0; i < WAVE; i++) this.wave[i] *= Math.exp(-dt / 0.1);
    }
    for (let k = 0; k < BANDS; k++) {
      const x = this.raw[k] / this.ref;
      const tau = x > this.v[k] ? RISE : FALL[k];
      this.v[k] += (x - this.v[k]) * (1 - Math.exp(-dt / tau));
    }
  }

  /** From the first upward crossing, 1024 samples averaged down to 32: a low, slow outline of the sound. */
  private waveFrom(w: Float32Array): void {
    let start = 0;
    for (let i = 1; i < w.length / 2; i++) {
      if (w[i - 1] <= 0 && w[i] > 0) {
        start = i;
        break;
      }
    }
    const n = Math.min(1024, w.length - start);
    const per = Math.max(1, Math.floor(n / WAVE));
    for (let j = 0; j < WAVE; j++) {
      let s = 0;
      for (let i = 0; i < per; i++) s += w[start + j * per + i] ?? 0;
      const x = Math.max(-1, Math.min(1, (s / per) * 3));
      this.wave[j] += (x - this.wave[j]) * 0.35;
    }
  }
}
