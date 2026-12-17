// The light show inside the Android app: the visualiser and nothing else, in a page of its own. The app has
// the sound, so each frame this asks it what has been heard and struck since the last one, and any touch is
// handed back for the app to play. Built into a single page by scripts/export-android.mjs.

import { VOICE_BANDS, type Heard } from './bands';
import type { Voice } from './kits';
import { clamp } from './palette';
import { spectrum } from './spectrum';
import { Viz, type Lights } from './viz';
import { Deep } from './viz3d';

/** What the app offers the page. */
interface Phone {
  /** Since last asked: `neon still|hits and beats|the kit's wave|the microphone's wave`. */
  frame(): string;
  hit(voice: string, vel: number): void;
}

declare const Phone: Phone;

const flat = document.getElementById('flat') as HTMLCanvasElement;
const deep = document.getElementById('deep') as HTMLCanvasElement;
const ctx = flat.getContext('2d') as CanvasRenderingContext2D;
const made = Deep.make(deep);
let lights: Lights = made ?? new Viz();
deep.hidden = !made;
if (made)
  made.onLost = () => {
    // The phone took the graphics card back: the flat one carries on.
    lights = new Viz();
    deep.hidden = true;
    layout();
  };

let dpr = 1;
function layout(): void {
  dpr = Math.min(devicePixelRatio || 1, 2);
  flat.width = innerWidth * dpr;
  flat.height = innerHeight * dpr;
  lights.place(0, 0, innerWidth, innerHeight);
}
addEventListener('resize', layout);
layout();

/** 16-bit samples, written as text. */
function wave(text: string): Float32Array | null {
  if (!text) return null;
  const raw = atob(text);
  const out = new Float32Array(raw.length >> 1);
  for (let i = 0; i < out.length; i++) {
    const v = raw.charCodeAt(2 * i) | (raw.charCodeAt(2 * i + 1) << 8);
    out[i] = (v > 32767 ? v - 65536 : v) / 32768;
  }
  return out;
}

const heard = (w: Float32Array | null): Heard | null => (w ? { freq: spectrum(w), wave: w, hz: 48000 / w.length } : null);
const peak = (w: Float32Array | null): number => w?.reduce((m, v) => Math.max(m, Math.abs(v)), 0) ?? 0;

let last = 0;
function frame(ms: number): void {
  const dt = Math.min(0.05, (ms - last) / 1000);
  last = ms;
  const [look, cues, kit, mic] = Phone.frame().split('|');
  lights.neon = look[0] === '1';
  lights.still = look[1] === '1';
  for (const cue of cues.split(' ')) {
    const [name, v] = cue.split(':');
    if (name === 'beat') lights.beat(v === '1');
    else if (name in VOICE_BANDS) lights.hit(name as Voice, Number(v));
  }
  const out = wave(kit);
  const room = wave(mic);
  lights.level = Math.max(peak(out), peak(room));
  lights.hear(heard(out), heard(room));
  lights.step(dt);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  lights.draw(ctx, innerWidth, innerHeight, dpr);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

addEventListener('pointerdown', (e) => {
  const { voice, vel } = lights.voiceAt(e.clientX, e.clientY);
  Phone.hit(voice, clamp(vel, 0, 1));
});
