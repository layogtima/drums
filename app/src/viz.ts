// The visualizer: a kaleidoscope that the drums turn.
//
// It is built the way the thing it was modelled on is built (a ball of mirrored cells
// seen through a prism), from the middle out:
//
//   the ball     a sphere tiled like a football, a flower in every cell     bass drum
//   the corona   four rings of spikes strung with fine lines                snare
//   the lattice  a honeycomb of dotted bands                                the three toms
//   the field    confetti, mirrored ten times round                         hi-hat
//   the rays     long thin lines through everything                         crash and ride
//
// Each layer rests dim and wakes when its drum is hit. Every beat of the metronome turns
// the whole thing one notch. Everything is drawn as light added to light, so where lines
// cross they burn brighter, and all of it is in the booklet's four colours.
//
// It is also an instrument: touch a layer and its drum plays (see `voiceAt`).

import type { Heard } from './bands';
import type { Voice } from './audio';
import { ABYSS, CORAL, PLUM, PURPLE, WHITE, YELLOW, clamp, glow, mix, rgb, type RGB } from './palette';

type V3 = [number, number, number];

interface Cell {
  p: V3;
  /** Petals: five where a corner of the icosahedron is, six on a face. */
  n: number;
  /** How big the cell is on the ball, as an angle. */
  rad: number;
}

interface Seed {
  rho: number;
  ang: number;
  kind: number;
  size: number;
  color: number;
}

const TAU = Math.PI * 2;
const FOLD = 5;
const SPIKES = 20;
const BALL = 0.6; // radius of the ball, in units of the whole figure

const C_CORAL = rgb(CORAL);
const C_YELLOW = rgb(YELLOW);
const C_WHITE = rgb(WHITE);
const C_PLUM = rgb(PLUM);
const C_ROSE = rgb(mix(PLUM, CORAL, 0.45));
const C_PINK = rgb(mix(PLUM, WHITE, 0.35));
const C_AMBER = rgb(mix(CORAL, YELLOW, 0.5));
const C_VIOLET = rgb(mix(PURPLE, WHITE, 0.3));
const CONFETTI: RGB[] = [C_CORAL, C_YELLOW, C_PINK, C_WHITE];
const TOM_HOT: RGB[] = [C_YELLOW, C_AMBER, C_CORAL];
const NIGHT = mix(ABYSS, '#000000', 0.55);

const blend = (a: RGB, b: RGB, t: number): RGB => {
  const k = clamp(t, 0, 1);
  return [Math.round(a[0] + (b[0] - a[0]) * k), Math.round(a[1] + (b[1] - a[1]) * k), Math.round(a[2] + (b[2] - a[2]) * k)];
};

/** A cheap, repeatable random number. */
function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** The 32 cells of a football: the 12 corners of an icosahedron and the middles of its 20 faces. */
function football(): Cell[] {
  const v: V3[] = [
    [0, 0, 1],
    [0, 0, -1],
  ];
  const q = 2 / Math.sqrt(5);
  const z = 1 / Math.sqrt(5);
  for (let k = 0; k < 5; k++) {
    const a = (k * TAU) / 5;
    v.push([q * Math.cos(a), q * Math.sin(a), z]);
    v.push([q * Math.cos(a + TAU / 10), q * Math.sin(a + TAU / 10), -z]);
  }
  const d = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const edge = d(v[0], v[2]);
  const near = (a: V3, b: V3): boolean => Math.abs(d(a, b) - edge) < 0.01;
  const cells: Cell[] = v.map((p) => ({ p, n: 5, rad: 0.37 }));
  for (let i = 0; i < v.length; i++) {
    for (let j = i + 1; j < v.length; j++) {
      for (let k = j + 1; k < v.length; k++) {
        if (!near(v[i], v[j]) || !near(v[j], v[k]) || !near(v[i], v[k])) continue;
        const c: V3 = [v[i][0] + v[j][0] + v[k][0], v[i][1] + v[j][1] + v[k][1], v[i][2] + v[j][2] + v[k][2]];
        const len = Math.hypot(...c);
        cells.push({ p: [c[0] / len, c[1] / len, c[2] / len], n: 6, rad: 0.41 });
      }
    }
  }
  return cells;
}

/** Confetti for one mirror-wedge of the field. The mirrors make ten of each. */
function confetti(): Seed[] {
  const seeds: Seed[] = [];
  for (let i = 0; i < 120; i++) {
    seeds.push({
      rho: hash(i * 3 + 1),
      ang: (0.06 + 0.88 * hash(i * 3 + 2)) * (Math.PI / FOLD),
      kind: Math.floor(hash(i * 5 + 3) * 4),
      size: 0.35 + hash(i * 7 + 4) ** 2 * 0.9,
      color: Math.floor(hash(i * 11 + 5) * CONFETTI.length),
    });
  }
  return seeds;
}

/** What the app asks of a visualizer, flat or deep. */
export interface Lights {
  /** Set when the user asks for less motion: it holds still between hits. */
  still: boolean;
  /** How loud the room is right now, 0..1. */
  level: number;
  /** The colours it was modelled on (true), or the booklet's four (false). */
  neon: boolean;
  readonly energy: number;
  /** What is sounding: the kit, and the microphone when it is listening. */
  hear(out: Heard | null, mic: Heard | null): void;
  place(x0: number, y0: number, x1: number, y1: number): void;
  hit(voice: Voice, vel: number): void;
  beat(first: boolean): void;
  voiceAt(x: number, y: number): { voice: Voice; vel: number };
  step(dt: number): void;
  draw(ctx: CanvasRenderingContext2D, w: number, h: number, dpr?: number): void;
}

export class Viz implements Lights {
  still = false;
  level = 0;
  neon = false;

  /** The flat one does not take its shape from the sound. */
  hear(): void {}

  private cells = football();
  private seeds = confetti();
  // How awake each layer is, 0..1.
  private kick = 0;
  private snare = 0;
  private hat = 0;
  private hatOpen = false;
  private tom = [0, 0, 0];
  private crash = 0;
  private ride = 0;
  // Where things have turned to.
  private notch = 0;
  private notchTo = 0;
  private roll = 0;
  private hop = 0;
  private hopTo = 0;
  private run = 0;
  // Where it sits on screen, in CSS pixels.
  private cx = 0;
  private cy = 0;
  private unit = 100;
  private zoom = 1;

  /** Fit the figure into a box, in CSS pixels. */
  place(x0: number, y0: number, x1: number, y1: number): void {
    this.cx = (x0 + x1) / 2;
    this.cy = (y0 + y1) / 2;
    this.unit = Math.min(x1 - x0, y1 - y0) / 2 / 1.34;
  }

  /** How much is lit, for anything that wants to know if it is moving. */
  get energy(): number {
    return this.kick + this.snare + this.hat + this.tom[0] + this.tom[1] + this.tom[2] + this.crash + this.ride;
  }

  /** A drum was hit. */
  hit(voice: Voice, vel: number): void {
    const v = clamp(vel, 0.2, 1);
    switch (voice) {
      case 'kick':
        this.kick = Math.max(this.kick, v);
        break;
      case 'snare':
        this.snare = Math.max(this.snare, v);
        break;
      case 'rim':
        this.snare = Math.max(this.snare, v * 0.55);
        break;
      case 'hatC':
      case 'hatPedal':
        this.hat = Math.max(this.hat, v * 0.8);
        this.hatOpen = false;
        this.hopTo += 0.5;
        break;
      case 'hatO':
        this.hat = Math.max(this.hat, v);
        this.hatOpen = true;
        this.hopTo += 1;
        break;
      case 'tom1':
        this.tom[0] = Math.max(this.tom[0], v);
        break;
      case 'tom2':
        this.tom[1] = Math.max(this.tom[1], v);
        break;
      case 'floor':
        this.tom[2] = Math.max(this.tom[2], v);
        break;
      case 'crashL':
      case 'crashR':
        this.crash = Math.max(this.crash, v);
        break;
      case 'ride':
        this.ride = Math.max(this.ride, v * 0.8);
        break;
      case 'rideBell':
        this.ride = 1;
        this.crash = Math.max(this.crash, 0.25);
        break;
    }
  }

  /** The metronome ticked: everything turns one notch, a little further on the first beat of a bar. */
  beat(first: boolean): void {
    this.notchTo += (TAU / SPIKES) * (first ? 1 : 0.5);
  }

  /** Which drum a touch plays: the layer under the finger. */
  voiceAt(x: number, y: number): { voice: Voice; vel: number } {
    const dx = x - this.cx;
    const dy = y - this.cy;
    const rho = Math.hypot(dx, dy) / (this.unit * this.zoom);
    if (rho < BALL + 0.03) return { voice: 'kick', vel: 1 - 0.25 * (rho / BALL) };
    if (rho < 1.1) return { voice: 'snare', vel: 0.9 };
    const up = dy < 0;
    const left = dx < 0;
    if (rho < 1.8) return { voice: up ? (left ? 'tom1' : 'tom2') : 'floor', vel: 0.9 };
    return { voice: up ? (left ? 'crashL' : 'crashR') : left ? 'hatC' : 'ride', vel: 0.85 };
  }

  step(dt: number): void {
    const fall = (v: number, rate: number): number => (v > 0.003 ? v * Math.exp(-dt * rate) : 0);
    this.kick = fall(this.kick, 4.5);
    this.snare = fall(this.snare, 3.4);
    this.hat = fall(this.hat, this.hatOpen ? 2.6 : 8);
    this.tom = this.tom.map((t) => fall(t, 3.2));
    this.crash = fall(this.crash, 1.0);
    this.ride = fall(this.ride, 2.2);
    const drift = this.still ? 0 : 1;
    this.notchTo += dt * 0.03 * drift;
    this.notch += (this.notchTo - this.notch) * (1 - Math.exp(-dt * 7));
    this.hop += (this.hopTo - this.hop) * (1 - Math.exp(-dt * 6));
    this.roll += dt * (0.16 * drift + this.kick * 1.1 + this.crash * 0.5);
    this.run += dt * (6 * drift + 60 * Math.max(...this.tom) + 30 * this.ride);
    this.zoom = 1 + 0.03 * Math.sin(this.roll * 0.9) + 0.05 * this.kick + 0.09 * this.crash;
  }

  draw(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const { cx, cy } = this;
    const U = this.unit * this.zoom;
    const far = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) / U + 0.2;

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
    ctx.fillStyle = NIGHT;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // A little of the purple, hanging in the dark behind everything.
    this.disc(ctx, U * 2.4, [
      [0, glow(C_PLUM, 0.3 + 0.25 * this.kick + 0.3 * this.crash)],
      [0.5, glow(rgb(PURPLE), 0.22)],
      [1, glow(rgb(PURPLE), 0)],
    ]);

    this.drawField(ctx, U, far);
    this.drawLattice(ctx, U, far);
    this.drawRays(ctx, U, far);
    this.drawCorona(ctx, U);
    this.drawBall(ctx, U);

    ctx.setLineDash([]);
    ctx.globalCompositeOperation = 'source-over';
  }

  // ── drawing ───────────────────────────────────────────────────────────────

  /** A soft disc of light at the centre, from a list of [position, colour] stops. */
  private disc(ctx: CanvasRenderingContext2D, r: number, stops: [number, string][], r0 = 0): void {
    const g = ctx.createRadialGradient(this.cx, this.cy, r0, this.cx, this.cy, r);
    for (const [at, c] of stops) g.addColorStop(at, c);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, r, 0, TAU);
    ctx.fill();
  }

  /** A path as light: a wide faint stroke under a fine bright one. */
  private lit(ctx: CanvasRenderingContext2D, path: Path2D, c: RGB, a: number, w = 1): void {
    if (a <= 0.004) return;
    ctx.strokeStyle = glow(c, a * 0.16);
    ctx.lineWidth = w * 4.5;
    ctx.stroke(path);
    ctx.strokeStyle = glow(c, a);
    ctx.lineWidth = w;
    ctx.stroke(path);
  }

  private at(U: number, rho: number, ang: number): [number, number] {
    return [this.cx + Math.cos(ang) * rho * U, this.cy + Math.sin(ang) * rho * U];
  }

  /** The field: confetti seen in ten mirrors. A hi-hat lights it and sends it a step outward. */
  private drawField(ctx: CanvasRenderingContext2D, U: number, far: number): void {
    const paths = CONFETTI.map(() => new Path2D());
    const span = Math.max(0.6, far - 1.05);
    const turn = this.notch * 0.35 + this.roll * 0.05;
    const grow = 1 + 1.3 * this.hat;
    for (const s of this.seeds) {
      const rho = 1.05 + ((((s.rho + this.hop * 0.045 + this.roll * 0.012) % 1) + 1) % 1) * span;
      const size = s.size * U * 0.013 * grow * (0.7 + rho * 0.3);
      const path = paths[s.color];
      for (let k = 0; k < FOLD; k++) {
        for (const side of [-1, 1]) {
          const ang = turn + (k * TAU) / FOLD + side * s.ang;
          const [x, y] = this.at(U, rho, ang);
          const ux = Math.cos(ang);
          const uy = Math.sin(ang);
          switch (s.kind) {
            case 0: // a four-point star, long along the radius
              path.moveTo(x - ux * size * 1.5, y - uy * size * 1.5);
              path.lineTo(x + ux * size * 1.5, y + uy * size * 1.5);
              path.moveTo(x + uy * size * 0.7, y - ux * size * 0.7);
              path.lineTo(x - uy * size * 0.7, y + ux * size * 0.7);
              break;
            case 1: // a small cross
              path.moveTo(x - (ux + uy) * size * 0.7, y - (uy - ux) * size * 0.7);
              path.lineTo(x + (ux + uy) * size * 0.7, y + (uy - ux) * size * 0.7);
              path.moveTo(x - (ux - uy) * size * 0.7, y - (uy + ux) * size * 0.7);
              path.lineTo(x + (ux - uy) * size * 0.7, y + (uy + ux) * size * 0.7);
              break;
            case 2: // a dash across the radius
              path.moveTo(x + uy * size * 1.3, y - ux * size * 1.3);
              path.lineTo(x - uy * size * 1.3, y + ux * size * 1.3);
              break;
            default: // a ring
              path.moveTo(x + size * 0.6, y);
              path.arc(x, y, size * 0.6, 0, TAU);
          }
        }
      }
    }
    const a = 0.34 + 0.66 * this.hat;
    paths.forEach((p, i) => this.lit(ctx, p, CONFETTI[i], a, 1));
  }

  /** The lattice: a pentagon round the corona, then honeycomb, in dotted bands. One ring per tom. */
  private drawLattice(ctx: CanvasRenderingContext2D, U: number, far: number): void {
    const turn = this.notch + Math.PI / FOLD;
    const rings = [new Path2D(), new Path2D(), new Path2D()];
    const fork = 0.31;
    for (let k = 0; k < FOLD; k++) {
      const a = turn + (k * TAU) / FOLD;
      const b = turn + ((k + 1) * TAU) / FOLD;
      const A = this.at(U, 1.3, a);
      const A2 = this.at(U, 1.3, b);
      const B = this.at(U, 1.66, a);
      const Cl = this.at(U, 2.02, a - fork);
      const Cr = this.at(U, 2.02, a + fork);
      const Cn = this.at(U, 2.02, b - fork);
      const Dl = this.at(U, far + 0.4, a - fork * 0.82);
      const Dr = this.at(U, far + 0.4, a + fork * 0.82);
      rings[0].moveTo(...A);
      rings[0].lineTo(...A2);
      rings[1].moveTo(...A);
      rings[1].lineTo(...B);
      rings[1].moveTo(...Cl);
      rings[1].lineTo(...B);
      rings[1].lineTo(...Cr);
      rings[2].moveTo(...Cr);
      rings[2].lineTo(...Cn);
      rings[2].moveTo(...Cl);
      rings[2].lineTo(...Dl);
      rings[2].moveTo(...Cr);
      rings[2].lineTo(...Dr);
    }
    const dot = Math.max(1.6, U * 0.012);
    rings.forEach((p, i) => {
      const t = this.tom[i];
      const c = blend(C_PINK, TOM_HOT[i], t * 1.2);
      // the band
      ctx.setLineDash([]);
      ctx.strokeStyle = glow(c, 0.07 + 0.2 * t);
      ctx.lineWidth = dot * (4.5 + 3 * t);
      ctx.stroke(p);
      // the dots running along it
      ctx.setLineDash([dot * 0.1, dot * 3.2]);
      ctx.lineDashOffset = -this.run * (i === 1 ? -1 : 1);
      ctx.strokeStyle = glow(blend(c, C_WHITE, 0.25 + 0.5 * t), 0.5 + 0.5 * t);
      ctx.lineWidth = dot * (1.25 + 0.6 * t);
      ctx.stroke(p);
      // and a fine line down each edge of it
      ctx.setLineDash([]);
    });
    ctx.lineDashOffset = 0;
  }

  /** The rays: long fine lines from the ball to the edge of the screen. Cymbals. */
  private drawRays(ctx: CanvasRenderingContext2D, U: number, far: number): void {
    const a = 0.05 + 0.6 * this.crash + 0.3 * this.ride;
    const long = new Path2D();
    const short = new Path2D();
    const turn = -this.notch * 0.5;
    for (let j = 0; j < SPIKES * 2; j++) {
      const ang = turn + ((j + 0.5) * TAU) / (SPIKES * 2);
      const p = j % 2 ? short : long;
      p.moveTo(...this.at(U, BALL * 0.98, ang));
      p.lineTo(...this.at(U, j % 2 ? 1.2 + 0.9 * this.ride + far * this.crash : far, ang));
    }
    this.lit(ctx, long, blend(C_YELLOW, C_WHITE, 0.5), a, 0.8);
    this.lit(ctx, short, C_WHITE, a * 1.4, 0.8);
    // A crash whites the whole thing out for a moment.
    if (this.crash > 0.02) {
      this.disc(ctx, U * far, [
        [0, glow(C_WHITE, 0.22 * this.crash)],
        [0.35, glow(C_YELLOW, 0.1 * this.crash)],
        [1, glow(C_YELLOW, 0)],
      ]);
    }
  }

  /**
   * One ring of spikes. Each spike is two edges meeting at a tip, strung the way string
   * art is: points along one edge joined to points along the other, which draws a curve
   * out of straight lines.
   */
  private spikes(path: Path2D, U: number, count: number, turn: number, base: number, tip: number, strings: number, lean = 0): void {
    const half = (TAU / count) * 0.5;
    for (let j = 0; j < count; j++) {
      const ang = turn + (j * TAU) / count;
      const [lx, ly] = this.at(U, base, ang - half);
      const [rx, ry] = this.at(U, base, ang + half);
      const [tx, ty] = this.at(U, tip, ang + lean);
      for (let i = 0; i <= strings; i++) {
        const u = i / strings;
        path.moveTo(lx + (tx - lx) * u, ly + (ty - ly) * u);
        path.lineTo(tx + (rx - tx) * u, ty + (ry - ty) * u);
      }
    }
  }

  /** The corona: four rings of spikes, back to front. The snare throws them outward. */
  private drawCorona(ctx: CanvasRenderingContext2D, U: number): void {
    const s = this.snare;
    const breath = this.still ? 0 : Math.sin(this.roll * 1.7) * 0.015;
    const far = new Path2D();
    const back = new Path2D();
    const mid = new Path2D();
    const front = new Path2D();
    const inner = new Path2D();
    // furthest back: forty needles, only there when the snare is
    this.spikes(far, U, SPIKES * 2, this.notch * 0.8, BALL * 1.3, 1.22 + 0.5 * s, 3);
    // back: ten broad spikes, leaning, the furthest out
    this.spikes(back, U, SPIKES / 2, this.notch * 0.6, BALL * 0.96, 1.3 + 0.36 * s + breath, 13, 0.12);
    // middle: twenty, between the front ones
    this.spikes(mid, U, SPIKES, -this.notch * 0.5 + TAU / SPIKES / 2, BALL * 1.0, 1.1 + 0.3 * s - breath, 9, -0.05);
    // front: twenty, short and bright
    this.spikes(front, U, SPIKES, -this.notch * 0.5, BALL * 1.02, 0.9 + 0.24 * s + breath, 8);
    // and one ring pointing inward, over the edge of the ball
    this.spikes(inner, U, SPIKES, this.notch * 0.5, BALL * 1.12, BALL * (0.8 - 0.12 * s), 4);

    this.lit(ctx, far, blend(C_VIOLET, C_PINK, s), 0.12 + 0.6 * s, 0.8);
    this.lit(ctx, back, blend(C_ROSE, C_CORAL, s), 0.3 + 0.5 * s, 0.9);
    this.lit(ctx, mid, blend(C_AMBER, C_YELLOW, s), 0.36 + 0.5 * s, 0.9);
    this.lit(ctx, front, blend(C_YELLOW, C_WHITE, 0.15 + 0.7 * s), 0.5 + 0.5 * s, 1);
    this.lit(ctx, inner, blend(C_PINK, C_WHITE, s), 0.22 + 0.5 * s, 0.8);
  }

  /** The ball: a football of flowers, rolling slowly. The bass drum swells it and lights it from inside. */
  private drawBall(ctx: CanvasRenderingContext2D, U: number): void {
    const k = this.kick;
    const R = U * BALL * (1 + 0.07 * k);
    const { cx, cy } = this;

    // light from inside, and a halo round it
    this.disc(ctx, R, [
      [0, glow(blend(C_CORAL, C_WHITE, 0.25 + 0.6 * k), 0.34 + 0.5 * k)],
      [0.7, glow(C_CORAL, 0.2 + 0.25 * k)],
      [1, glow(C_ROSE, 0.16)],
    ]);
    this.disc(
      ctx,
      R * 1.7,
      [
        [0, glow(C_CORAL, 0.2 + 0.4 * k)],
        [1, glow(C_CORAL, 0)],
      ],
      R * 0.96,
    );

    // how the ball is turned: a slow wobble on two axes and a spin about the one facing you
    const ax = 0.42 * Math.sin(this.roll * 0.8);
    const ay = 0.42 * Math.sin(this.roll * 0.57 + 1.3);
    const az = this.notch * 0.5 + this.roll * 0.2;
    const [sx, cxr] = [Math.sin(ax), Math.cos(ax)];
    const [sy, cyr] = [Math.sin(ay), Math.cos(ay)];
    const [sz, czr] = [Math.sin(az), Math.cos(az)];

    const rims = [new Path2D(), new Path2D(), new Path2D()];
    const fine = [new Path2D(), new Path2D(), new Path2D()];
    const dots = new Path2D();
    const open = 0.5 + 0.16 * k;
    for (const cell of this.cells) {
      // spin about z, then tip about x, then y
      let [x, y, z] = cell.p;
      [x, y] = [x * czr - y * sz, x * sz + y * czr];
      [y, z] = [y * cxr - z * sx, y * sx + z * cxr];
      [x, z] = [x * cyr + z * sy, -x * sy + z * cyr];
      if (z < 0.1) continue;
      const px = cx + x * R;
      const py = cy + y * R;
      const a = R * Math.sin(cell.rad);
      // A circle on a ball is an ellipse on screen, squashed along the line from the centre.
      const psi = Math.atan2(y, x);
      const er: [number, number] = [Math.cos(psi), Math.sin(psi)];
      const bucket = z > 0.78 ? 2 : z > 0.45 ? 1 : 0;
      const on = (q: number, beta: number): [number, number] => {
        const qx = Math.cos(beta) * q * a;
        const qy = Math.sin(beta) * q * a;
        const along = qx * er[0] + qy * er[1];
        const across = -qx * er[1] + qy * er[0];
        return [px + er[0] * along * z - er[1] * across, py + er[1] * along * z + er[0] * across];
      };
      const oval = (path: Path2D, q: number): void => {
        path.moveTo(px + er[0] * q * a * z, py + er[1] * q * a * z);
        path.ellipse(px, py, q * a * z, q * a, psi, 0, TAU);
      };
      oval(rims[bucket], 1);
      oval(rims[bucket], 0.13);
      oval(fine[bucket], open);
      oval(dots, 0.8);
      const n = cell.n;
      const f = fine[bucket];
      for (let i = 0; i < n; i++) {
        const b0 = az + (i * TAU) / n;
        const b1 = az + ((i + 1) * TAU) / n;
        // a petal: rim, in to the inner ring, back out to the rim
        f.moveTo(...on(1, b0));
        f.lineTo(...on(open, (b0 + b1) / 2));
        f.lineTo(...on(1, b1));
        // a star: every rim point to the next but one
        f.moveTo(...on(1, b0));
        f.lineTo(...on(1, az + ((i + 2) * TAU) / n));
        // a spoke out of the middle
        f.moveTo(...on(0.13, (b0 + b1) / 2));
        f.lineTo(...on(open, (b0 + b1) / 2));
      }
    }
    const hot = blend(C_CORAL, C_WHITE, 0.3 + 0.6 * k);
    [0.22, 0.45, 0.85].forEach((a, i) => {
      this.lit(ctx, fine[i], blend(C_AMBER, C_WHITE, 0.2 + 0.5 * k), a * (0.55 + 0.45 * k), 0.8);
      this.lit(ctx, rims[i], hot, a * (0.75 + 0.25 * k), 1.2);
    });
    const dot = Math.max(1.2, U * 0.008);
    ctx.setLineDash([dot * 0.1, dot * 2.6]);
    ctx.strokeStyle = glow(C_WHITE, 0.5 + 0.5 * k);
    ctx.lineWidth = dot;
    ctx.stroke(dots);

    // the edge of the ball: a dotted ring that the ride sets running
    const limb = new Path2D();
    limb.arc(cx, cy, R * 1.035, 0, TAU);
    ctx.setLineDash([dot * 0.1, dot * 3]);
    ctx.lineDashOffset = this.run * 0.5;
    ctx.strokeStyle = glow(blend(C_VIOLET, C_WHITE, 0.4 + 0.6 * this.ride), 0.55 + 0.45 * this.ride);
    ctx.lineWidth = dot * (1.3 + this.ride);
    ctx.stroke(limb);
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    const edge = new Path2D();
    edge.arc(cx, cy, R, 0, TAU);
    this.lit(ctx, edge, hot, 0.5 + 0.5 * k, 1.2);
  }
}
