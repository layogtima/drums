// The room: dark, still, and it listens. It is drawn in lines only.
//
// Every hit leaves as its own edge: the outline of the drum that was struck lifts off and
// travels out across the whole page, behind the notation and the book as well, with a few
// fainter copies following close behind it, the way a tape echo repeats a note. The
// metronome's click and whatever the microphone hears do the same from where they are.
// There is no glow, no haze and nothing that floats.
//
// Under the kit, the floor is one line that takes the shape of what is playing (coral)
// and of what the microphone hears (yellow), drawn the way nodewaves draws its speaker.

import { ABYSS, CORAL, DEEP, PLUM, WHITE, YELLOW, clamp, glow, mix, rgb, type RGB } from './palette';

interface Ripple {
  x: number;
  y: number;
  /** The edge it left from. Zero for a point. */
  rx: number;
  ry: number;
  t: number;
  amp: number;
  color: RGB;
}

export interface Scope {
  data: Float32Array;
  peak: number;
}

/** Where the floor is, in CSS pixels. */
export interface Floor {
  y: number;
  x0: number;
  x1: number;
}

const CROSS = 2.8; // seconds an edge takes to cross the page, corner to corner
const LIFE = 3.2; // seconds it lasts: a little longer, so it leaves the page before it is gone
const WAVES = 12; // at once
/** The leading edge and its echoes: how far behind (in gaps), and how faint. */
const ECHOES: [number, number][] = [
  [0, 1],
  [1, 0.5],
  [2.3, 0.27],
  [4, 0.14],
];
const TAU = Math.PI * 2;
const REST = rgb(mix(PLUM, WHITE, 0.4));
const CORAL_RGB = rgb(CORAL);
const YELLOW_RGB = rgb(YELLOW);

export class Room {
  private ripples: Ripple[] = [];
  private size = '';
  private dark: CanvasGradient | null = null;
  /** Eased levels for the two scope lines. */
  private outEnv = 0;
  private micEnv = 0;

  /**
   * An edge leaves from (x, y), in CSS pixels. Give it the radii of the thing that was
   * struck and it starts as that outline; leave them out and it starts from a point.
   */
  ripple(x: number, y: number, color: string, amp: number, now: number, rx = 0, ry = 0): void {
    // Its colour, taken a third of the way to white: lines this fine need the light.
    this.ripples.push({ x, y, rx, ry, t: now, amp: Math.min(1, amp), color: rgb(mix(color, WHITE, 0.32)) });
    if (this.ripples.length > WAVES) this.ripples.shift();
  }

  /** Whether anything is moving. */
  get active(): boolean {
    return this.ripples.length > 0 || this.outEnv > 0.002 || this.micEnv > 0.002;
  }

  draw(ctx: CanvasRenderingContext2D, w: number, h: number, now: number, floor: Floor | null, out: Scope | null, mic: Scope | null): void {
    const size = `${w}x${h}`;
    if (size !== this.size) {
      this.size = size;
      this.dark = ctx.createLinearGradient(0, 0, 0, h);
      this.dark.addColorStop(0, DEEP);
      this.dark.addColorStop(1, ABYSS);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.dark as CanvasGradient;
    ctx.fillRect(0, 0, w, h);

    // An edge crosses the page in the same time on a phone and on a desk.
    this.ripples = this.ripples.filter((r) => now - r.t < LIFE);
    const diag = Math.hypot(w, h);
    const speed = diag / CROSS;
    const gap = clamp(diag * 0.011, 9, 19);
    for (const r of this.ripples) {
      const age = now - r.t;
      const fade = (1 - age / LIFE) ** 1.4 * r.amp;
      const gone = age * speed;
      ECHOES.forEach(([behind, faint], i) => {
        // The echoes fall a little further behind as they travel.
        const grow = gone - behind * gap * (1 + age * 0.7);
        if (grow <= 0) return;
        ctx.strokeStyle = glow(r.color, 0.5 * faint * fade);
        ctx.lineWidth = i === 0 ? 0.9 : 0.7;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.rx + grow, r.ry + grow, 0, 0, TAU);
        ctx.stroke();
      });
    }

    if (!floor) {
      this.outEnv = 0;
      this.micEnv = 0;
      return;
    }
    // The floor: a still line in silence, the sound's own shape when there is any.
    const oPeak = out?.peak ?? 0;
    const mPeak = mic?.peak ?? 0;
    this.outEnv += (oPeak - this.outEnv) * (oPeak > this.outEnv ? 0.5 : 0.1);
    this.micEnv += (mPeak - this.micEnv) * (mPeak > this.micEnv ? 0.5 : 0.1);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.1;
    const micOn = !!mic && this.micEnv >= 0.004;
    const outOn = !!out && this.outEnv >= 0.004;
    if (!micOn && !outOn) {
      ctx.beginPath();
      ctx.moveTo(floor.x0, floor.y);
      ctx.lineTo(floor.x1, floor.y);
      ctx.strokeStyle = glow(REST, 0.3);
      ctx.stroke();
      return;
    }
    if (micOn) this.wave(ctx, floor, (mic as Scope).data, this.micEnv, YELLOW_RGB, 420);
    if (outOn) this.wave(ctx, floor, (out as Scope).data, this.outEnv, CORAL_RGB, 900);
  }

  /** One scope line across the floor: as tall as it is loud, pinned at both ends. */
  private wave(ctx: CanvasRenderingContext2D, floor: Floor, data: Float32Array, env: number, color: RGB, span: number): void {
    const height = 18 * Math.min(1, env ** 0.45);
    const w = floor.x1 - floor.x0;
    // Start on a rising zero crossing so the wave holds still.
    let start = 0;
    for (let i = 1; i < data.length - span - 1; i++) {
      if (data[i - 1] < 0 && data[i] >= 0) {
        start = i;
        break;
      }
    }
    ctx.beginPath();
    for (let px = 0; px <= w; px += 2) {
      const t = px / w;
      const v = data[start + Math.floor(t * span)] / Math.max(env, 1e-4);
      const ease = Math.sin(Math.PI * t) ** 0.5;
      const py = floor.y - Math.max(-1, Math.min(1, v)) * height * ease;
      if (px === 0) ctx.moveTo(floor.x0 + px, py);
      else ctx.lineTo(floor.x0 + px, py);
    }
    ctx.strokeStyle = glow(color, 0.8);
    ctx.stroke();
  }
}
