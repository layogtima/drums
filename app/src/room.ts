// The room: dark, still, and it listens. It is drawn in lines only.
//
// Every hit leaves as its own edge: the outline of the drum that was struck lifts off and
// travels out across the whole page, behind the notation and the book as well, with a few
// fainter copies following close behind it, the way a tape echo repeats a note. The
// metronome's click and whatever the microphone hears do the same from where they are.
// There is no glow, no haze and nothing that floats.
//
// It is also wet paper, like the painted kit: the dark is washed with slow blooms of plum
// and purple pigment, and every hit drops a little colour where it landed, which spreads
// and dries the way watercolour does, under the lines.
//
// Under the kit, the floor is one line that takes the shape of what is playing (coral)
// and of what the microphone hears (yellow), drawn the way nodewaves draws its speaker.

import { ABYSS, CORAL, DEEP, PLUM, WHITE, YELLOW, clamp, glow, mix, rgb, type RGB } from './palette';

/** Pigment dropped where something was struck: it spreads, then dries. */
interface Bloom {
  x: number;
  y: number;
  r: number;
  t: number;
  amp: number;
  color: string;
  turn: number;
  sprite: number;
}

const BLOOM_LIFE = 2.6;
const BLOOMS = 10;

/** A small seeded random, so the paper looks the same every time. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasOf(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return [c, c.getContext('2d') as CanvasRenderingContext2D];
}

/**
 * One blot of watercolour, in white: a soft body built from many faint overlapping dabs,
 * an uneven edge, and the darker rim pigment leaves where it dries (here, on dark paper,
 * a brighter one). Tinted when it is used.
 */
function blot(seed: number, size = 256): HTMLCanvasElement {
  const [c, g] = canvasOf(size, size);
  const rnd = seeded(seed);
  const R = size * 0.36;
  const lobes = Array.from({ length: 7 }, () => [rnd() * Math.PI * 2, 0.08 + rnd() * 0.14] as const);
  const edge = (a: number): number => R * (1 + lobes.reduce((s, [ph, k]) => s + k * Math.sin(a * (2 + Math.round(ph)) + ph), 0) * 0.5);
  // The body: faint dabs, denser towards the middle.
  for (let i = 0; i < 260; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * edge(a) * 0.9;
    const r = size * (0.03 + rnd() * 0.07);
    g.fillStyle = `rgba(255,255,255,${0.025 + rnd() * 0.03})`;
    g.beginPath();
    g.arc(size / 2 + Math.cos(a) * d, size / 2 + Math.sin(a) * d, r, 0, Math.PI * 2);
    g.fill();
  }
  // The rim where it dried.
  g.strokeStyle = 'rgba(255,255,255,0.22)';
  g.lineWidth = size * 0.012;
  g.beginPath();
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    const r = edge(a) * (0.97 + rnd() * 0.03);
    const x = size / 2 + Math.cos(a) * r;
    const y = size / 2 + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  return c;
}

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
  private blooms: Bloom[] = [];
  /** Blots in white, and the same blots tinted, by colour. */
  private sprites: HTMLCanvasElement[] = [];
  private tinted = new Map<string, HTMLCanvasElement>();
  /** The washed paper, for this size of screen. */
  private paper: HTMLCanvasElement | null = null;
  /** A canvas of its own behind the stage: the paper is painted there once per size, not every frame. */
  private backdrop: HTMLCanvasElement | null = null;
  /** Asked for less motion: blooms still land, but do not spread. */
  still = false;
  private size = '';
  private dark: CanvasGradient | null = null;
  /** Eased levels for the two scope lines. */
  private outEnv = 0;
  private micEnv = 0;

  /** Give the paper its own canvas, behind the stage. The stage is then cleared, not repainted, each frame. */
  mount(el: HTMLCanvasElement): void {
    this.backdrop = el;
    this.size = '';
  }

  /** The dark gradient and the washed paper, once, into the backdrop at a quarter size (it is all soft). */
  private paintBackdrop(w: number, h: number): void {
    const el = this.backdrop as HTMLCanvasElement;
    const paper = this.wash(w, h);
    el.width = paper.width;
    el.height = paper.height;
    const g = el.getContext('2d') as CanvasRenderingContext2D;
    const dark = g.createLinearGradient(0, 0, 0, el.height);
    dark.addColorStop(0, DEEP);
    dark.addColorStop(1, ABYSS);
    g.fillStyle = dark;
    g.fillRect(0, 0, el.width, el.height);
    g.globalAlpha = 0.5;
    g.drawImage(paper, 0, 0);
    g.globalAlpha = 1;
  }

  /**
   * An edge leaves from (x, y), in CSS pixels. Give it the radii of the thing that was
   * struck and it starts as that outline; leave them out and it starts from a point.
   */
  ripple(x: number, y: number, color: string, amp: number, now: number, rx = 0, ry = 0): void {
    // Its colour, taken a third of the way to white: lines this fine need the light.
    this.ripples.push({ x, y, rx, ry, t: now, amp: Math.min(1, amp), color: rgb(mix(color, WHITE, 0.32)) });
    if (this.ripples.length > WAVES) this.ripples.shift();
    if (!this.sprites.length) this.sprites = [11, 23, 37, 51].map((s) => blot(s));
    const r = Math.max(rx, ry, 30) * 1.25;
    this.blooms.push({
      x,
      y,
      r,
      t: now,
      amp: Math.min(1, amp),
      color,
      turn: Math.random() * Math.PI * 2,
      sprite: Math.floor(Math.random() * this.sprites.length),
    });
    if (this.blooms.length > BLOOMS) this.blooms.shift();
  }

  /** A blot in a colour, made once. */
  private tint(i: number, color: string): HTMLCanvasElement {
    const key = `${i}${color}`;
    let c = this.tinted.get(key);
    if (!c) {
      const src = this.sprites[i];
      const [t, g] = canvasOf(src.width, src.height);
      g.drawImage(src, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = color;
      g.fillRect(0, 0, t.width, t.height);
      c = t;
      this.tinted.set(key, c);
    }
    return c;
  }

  /** Dark paper washed with a few slow blooms of plum and purple, and a little grain. Made once per size. */
  private wash(w: number, h: number): HTMLCanvasElement {
    const k = 0.25; // made small, drawn large: it is all soft anyway
    const [c, g] = canvasOf(w * k, h * k);
    const rnd = seeded(5);
    const sprites = [3, 8, 13, 21, 34].map((s) => blot(s, 200));
    const colors = [PLUM, PLUM, mix(PLUM, CORAL, 0.25), '#421454', '#421454', mix(PLUM, YELLOW, 0.15)];
    for (let i = 0; i < 9; i++) {
      const spr = sprites[i % sprites.length];
      const [t, tg] = canvasOf(spr.width, spr.height);
      tg.drawImage(spr, 0, 0);
      tg.globalCompositeOperation = 'source-in';
      tg.fillStyle = colors[i % colors.length];
      tg.fillRect(0, 0, t.width, t.height);
      const size = (0.5 + rnd() * 0.7) * Math.max(c.width, c.height);
      g.globalAlpha = 0.35 + rnd() * 0.3;
      g.drawImage(t, rnd() * c.width - size / 2, rnd() * c.height - size / 2, size, size);
    }
    // Paper grain.
    g.globalAlpha = 1;
    const img = g.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (rnd() - 0.5) * 10;
      img.data[i] += n;
      img.data[i + 1] += n;
      img.data[i + 2] += n;
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  /** Whether anything is moving. */
  get active(): boolean {
    return this.ripples.length > 0 || this.blooms.length > 0 || this.outEnv > 0.002 || this.micEnv > 0.002;
  }

  draw(ctx: CanvasRenderingContext2D, w: number, h: number, now: number, floor: Floor | null, out: Scope | null, mic: Scope | null): void {
    const size = `${w}x${h}`;
    if (size !== this.size) {
      this.size = size;
      this.dark = ctx.createLinearGradient(0, 0, 0, h);
      this.dark.addColorStop(0, DEEP);
      this.dark.addColorStop(1, ABYSS);
      this.paper = null;
      if (this.backdrop) this.paintBackdrop(w, h);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    if (this.backdrop) ctx.clearRect(0, 0, w, h);
    else {
      ctx.fillStyle = this.dark as CanvasGradient;
      ctx.fillRect(0, 0, w, h);
      this.paper ??= this.wash(w, h);
      ctx.globalAlpha = 0.5;
      ctx.drawImage(this.paper, 0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    // Pigment where things were struck: it spreads fast while wet, slows, and dries pale.
    this.blooms = this.blooms.filter((b) => now - b.t < BLOOM_LIFE);
    if (this.blooms.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const b of this.blooms) {
        const t = (now - b.t) / BLOOM_LIFE;
        const spread = this.still ? 1 : 0.7 + 0.75 * (1 - (1 - t) ** 3);
        const a = 0.2 * b.amp * Math.min(1, t * 14) * (1 - t) ** 1.6;
        if (a < 0.003) continue;
        const spr = this.tint(b.sprite, b.color);
        const size = b.r * 2.6 * spread;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(b.x, b.y);
        ctx.rotate(b.turn);
        ctx.drawImage(spr, -size / 2, -size / 2, size, size);
        ctx.restore();
      }
      ctx.restore();
    }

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
