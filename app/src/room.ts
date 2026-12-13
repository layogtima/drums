// The room: still, deep water, and it listens. Every hit, click and thing the microphone
// hears sends one wave out from where it happened, and the wave crosses the whole page:
// a bright crest, a fainter one behind it, gone by the time it reaches the far side. A
// little dust hangs in the water and bobs as a wave goes by; that is all that floats.
// Under the kit, the floor is a thread of light that takes the shape of what is playing
// (coral) and of what the microphone hears (yellow), drawn the way nodewaves draws its
// speaker.

import { ABYSS, CORAL, DEEP, PLUM, WHITE, YELLOW, clamp, glow, mix, rgb, type RGB } from './palette';

interface Ripple {
  x: number;
  y: number;
  t: number;
  amp: number;
  color: RGB;
}

interface Mote {
  x: number;
  y: number;
  r: number;
  /** 0 far and faint, 1 near and bright. */
  depth: number;
  phase: number;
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

const CELL = 104; // one speck of dust per cell of this size, jittered
const CROSS = 2.1; // seconds a wave takes to cross the page, corner to corner
const LIFE = 2.6; // seconds a wave lasts: a little longer, so it leaves the page before it dies
const WAVES = 7; // at once
const TAU = Math.PI * 2;
const DUST = rgb(mix(PLUM, WHITE, 0.4));
const CORAL_RGB = rgb(CORAL);
const YELLOW_RGB = rgb(YELLOW);

/** A cheap, repeatable random number from two integers. */
function hash(a: number, b: number): number {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export class Room {
  private ripples: Ripple[] = [];
  private motes: Mote[] = [];
  private size = '';
  private water: CanvasGradient | null = null;
  /** Eased levels for the two scope lines. */
  private outEnv = 0;
  private micEnv = 0;
  /** A slow swell on every beat. */
  private breath = 0;
  /** Set when the user asks for less motion: the plankton holds still. */
  still = false;

  /** A wave from a point, in CSS pixels. `amp` 0..1. */
  ripple(x: number, y: number, color: string, amp: number, now: number): void {
    const c = rgb(color);
    this.ripples.push({ x, y, t: now, amp: Math.min(1, amp), color: c });
    if (this.ripples.length > WAVES) this.ripples.shift();
  }

  beat(strength: number): void {
    this.breath = Math.max(this.breath, strength);
  }

  /** Whether anything is moving faster than the drift. */
  get active(): boolean {
    return this.ripples.length > 0 || this.breath > 0.01 || this.outEnv > 0.002 || this.micEnv > 0.002;
  }

  private scatter(w: number, h: number): void {
    this.motes = [];
    for (let j = 0; j * CELL < h + CELL; j++) {
      for (let i = 0; i * CELL < w + CELL; i++) {
        const depth = hash(i, j * 3 + 1);
        this.motes.push({
          x: (i + hash(i * 7 + 2, j)) * CELL,
          y: (j + hash(i, j * 5 + 3)) * CELL,
          r: 0.5 + depth * depth * 0.9,
          depth,
          phase: hash(i * 3 + 5, j * 11 + 7) * TAU,
        });
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, w: number, h: number, now: number, dt: number, floor: Floor | null, out: Scope | null, mic: Scope | null): void {
    const size = `${w}x${h}`;
    if (size !== this.size) {
      this.size = size;
      this.scatter(w, h);
      this.water = ctx.createLinearGradient(0, 0, 0, h);
      this.water.addColorStop(0, DEEP);
      this.water.addColorStop(1, ABYSS);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.water as CanvasGradient;
    ctx.fillRect(0, 0, w, h);

    this.ripples = this.ripples.filter((r) => now - r.t < LIFE);
    this.breath *= Math.exp(-dt * 3);
    const swell = 1 + this.breath * 0.25;
    const drift = this.still ? 0 : now;

    // A wave crosses the page in the same time on a phone and on a desk.
    const diag = Math.hypot(w, h);
    const speed = diag / CROSS;
    const width = clamp(diag * 0.06, 44, 120);

    // The dust: three batches by brightness. A passing wave lifts a speck and lets it go.
    const dim = [new Path2D(), new Path2D(), new Path2D()];
    const wrapH = h + CELL;
    const wrapW = w + CELL;
    for (const m of this.motes) {
      let x = (((m.x + drift * (0.4 + m.depth)) % wrapW) + wrapW) % wrapW;
      let y = (((m.y - drift * (0.6 + m.depth * 1.4)) % wrapH) + wrapH) % wrapH;
      x += Math.sin(drift * (0.09 + m.depth * 0.1) + m.phase) * 9 - CELL / 2;
      y += Math.cos(drift * 0.08 + m.phase * 1.7) * 6 - CELL / 2;
      let lift = 0;
      for (const r of this.ripples) {
        const age = now - r.t;
        const dx = x - r.x;
        const dy = y - r.y;
        const dist = Math.hypot(dx, dy);
        const d = dist - age * speed;
        if (d > width * 2 || d < -width * 2 || dist < 1) continue;
        const fade = 1 - age / LIFE;
        const v = r.amp * Math.exp(-(d * d) / (width * width * 0.5)) * fade;
        lift += v;
        x += (dx / dist) * v * 7;
        y += (dy / dist) * v * 7;
      }
      const bucket = dim[Math.min(2, Math.floor(m.depth * 1.6 + lift * 2.5))];
      const r = m.r * swell * (1 + Math.min(1, lift) * 0.6);
      bucket.moveTo(x + r, y);
      bucket.arc(x, y, r, 0, TAU);
    }
    ctx.fillStyle = glow(DUST, 1);
    [0.1, 0.2, 0.42].forEach((a, i) => {
      ctx.globalAlpha = a;
      ctx.fill(dim[i]);
    });
    ctx.globalAlpha = 1;

    // The waves. Each is a band of light with a bright leading edge and one fainter
    // crest following it, the way a dropped stone leaves more than one ring.
    ctx.globalCompositeOperation = 'lighter';
    for (const r of this.ripples) {
      const age = now - r.t;
      const R = age * speed;
      const fade = (1 - age / LIFE) ** 1.5 * r.amp;
      const r0 = Math.max(0, R - width * 2.7);
      const r1 = R + width * 0.45;
      const at = (rad: number): number => clamp((rad - r0) / (r1 - r0), 0, 1);
      const g = ctx.createRadialGradient(r.x, r.y, r0, r.x, r.y, r1);
      g.addColorStop(0, glow(r.color, 0));
      g.addColorStop(at(R - width * 1.9), glow(r.color, 0.06 * fade));
      g.addColorStop(at(R - width * 1.25), glow(r.color, 0.012 * fade));
      g.addColorStop(at(R - width * 0.5), glow(r.color, 0.07 * fade));
      g.addColorStop(at(R), glow(r.color, 0.24 * fade));
      g.addColorStop(1, glow(r.color, 0));
      ctx.fillStyle = g;
      const x0 = Math.max(0, r.x - r1);
      const y0 = Math.max(0, r.y - r1);
      ctx.fillRect(x0, y0, Math.min(w, r.x + r1) - x0, Math.min(h, r.y + r1) - y0);
      ctx.strokeStyle = glow(r.color, 0.38 * fade);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, R, 0, TAU);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';

    if (!floor) {
      this.outEnv = 0;
      this.micEnv = 0;
      return;
    }
    // The floor: a thread of light in silence, the wave itself in sound.
    const oPeak = out?.peak ?? 0;
    const mPeak = mic?.peak ?? 0;
    this.outEnv += (oPeak - this.outEnv) * (oPeak > this.outEnv ? 0.5 : 0.1);
    this.micEnv += (mPeak - this.micEnv) * (mPeak > this.micEnv ? 0.5 : 0.1);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const micOn = !!mic && this.micEnv >= 0.004;
    const outOn = !!out && this.outEnv >= 0.004;
    if (!micOn && !outOn) {
      ctx.beginPath();
      ctx.moveTo(floor.x0, floor.y);
      ctx.lineTo(floor.x1, floor.y);
      this.thread(ctx, DUST, 0.22);
      return;
    }
    if (micOn) this.wave(ctx, floor, (mic as Scope).data, this.micEnv, YELLOW_RGB, 420);
    if (outOn) this.wave(ctx, floor, (out as Scope).data, this.outEnv, CORAL_RGB, 900);
  }

  /** Stroke the current path as a line of light: a wide faint halo and a thin bright core. */
  private thread(ctx: CanvasRenderingContext2D, c: RGB, a: number): void {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = glow(c, 0.07 * a);
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = glow(c, 0.75 * a);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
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
    this.thread(ctx, color, 0.8);
  }
}
