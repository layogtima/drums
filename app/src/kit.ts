// The drum set: a watercolour of a real kit, cut into layers and played by touch, keys or
// MIDI. The picture arrives as one transparent image (scripts/painted-kit.py); PAINT below
// says which part of it is which piece, and the kit cuts itself apart when it loads. What
// is left over (stands, legs, the bottom hi-hat cymbal) stays still underneath.
//
// Struck, a piece answers as the real thing would, only gently: a drum swells and dips a
// little, a cymbal tips on its stand and settles, the hi-hat's top cymbal lifts with the
// foot. Each piece is lit in its own colour from the palette while it rings, its name
// appears, and the room lifts a copy of its edge off and sends it across the page (room.ts).
// Pieces only ever grow, never shrink, so no gap opens where a piece was cut out.

import type { Audio, Voice } from './audio';
import { CORAL, PLUM, PURPLE, WHITE, YELLOW, clamp, glow, mix, rgb, type RGB } from './palette';
import paintedUrl from './assets/kit-painted.webp';

type Kind = 'cym' | 'kick' | 'pedal' | 'drum' | 'hat' | 'hatpedal';

/** How long a piece's name stays after it is played, then how long it takes to go. */
const NAME_HOLD = 1.2;
const NAME_FADE = 0.6;

/** The painting, in its own pixels. */
const W = 1084;
const H = 742;
/** Never drawn larger than this many CSS pixels per painting pixel: past it, it blurs. */
const MAX_SCALE = 1.25;
/** Room under the painting for the floor line, in CSS pixels: it runs under the feet, not through them. */
const FLOOR_GAP = 26;
const TAU = Math.PI * 2;

/** A region of the painting: a polygon (x, y, x, y…) or an ellipse (cx, cy, rx, ry, tilt). */
type Prim = { poly: number[] } | { ell: [number, number, number, number, number] };
/** Built in order on a blank mask: add a region, or take one away. */
type Op = ['+' | '-', Prim];

interface Paint {
  /** Which pixels are this piece. Pieces nearer the front claim theirs first. */
  mask: Op[];
  /** The point it moves about: a drum's head, a cymbal's mount. */
  pivot: [number, number];
  /** Where its name goes, and its key's letter. */
  label: [number, number];
  cap?: [number, number];
  /** Names that sit on the bass drum's pale head are written dark. */
  dark?: boolean;
}

interface Piece {
  id: string;
  kind: Kind;
  voice?: Voice;
  keys?: string[];
  cap?: string;
  /** What a drummer calls it. */
  name?: string;
  bell?: boolean;
  /** Not drawn: another piece stands in for it (the right crash plays on the one painted crash). */
  ghost?: boolean;
  /** For playing it: a drum's head, a cymbal's disc, the bass drum's front head, a pedal's box. */
  x: number;
  y: number;
  rx: number;
  ry: number;
  r: number;
  d: number;
  w: number;
  h: number;
  tilt: number;
  hit: number;
  hitT: number;
  amp: number;
  glow: number;
  open: number;
  flashOpen: number;
  /** The afterglow of a hit: slower to fade than the flash. */
  lum: number;
  /** Where this piece is in its breathing, so they do not all breathe together. */
  phase: number;
}

type Geo = Partial<Pick<Piece, 'x' | 'y' | 'rx' | 'ry' | 'r' | 'd' | 'w' | 'h' | 'tilt'>>;

// Draw order is back to front; hit-testing walks it in reverse.
const DEFS: Pick<Piece, 'id' | 'kind' | 'voice' | 'keys' | 'cap' | 'name' | 'bell' | 'ghost'>[] = [
  { id: 'ride', kind: 'cym', voice: 'ride', keys: ['KeyL', 'KeyO'], cap: 'L', name: 'Ride', bell: true },
  { id: 'crashL', kind: 'cym', voice: 'crashL', keys: ['KeyQ', 'KeyW'], cap: 'Q', name: 'Crash' },
  { id: 'crashR', kind: 'cym', voice: 'crashR', keys: ['KeyK'], ghost: true },
  { id: 'kick', kind: 'kick', voice: 'kick', keys: ['KeyB', 'KeyV', 'KeyN'], cap: 'B', name: 'Bass drum' },
  { id: 'tom1', kind: 'drum', voice: 'tom1', keys: ['KeyD'], cap: 'D', name: 'High tom' },
  { id: 'tom2', kind: 'drum', voice: 'tom2', keys: ['KeyF', 'KeyG'], cap: 'F', name: 'Mid tom' },
  { id: 'floor', kind: 'drum', voice: 'floor', keys: ['KeyJ', 'KeyH'], cap: 'J', name: 'Floor tom' },
  { id: 'snare', kind: 'drum', voice: 'snare', keys: ['KeyS'], cap: 'S', name: 'Snare' },
  { id: 'hat', kind: 'hat', voice: 'hatC', keys: ['KeyA'], cap: 'A', name: 'Hi-hat' },
  { id: 'kickPedal', kind: 'pedal', voice: 'kick' },
  { id: 'hatPedal', kind: 'hatpedal', keys: ['KeyZ', 'ShiftLeft'], cap: 'Z', name: 'Hi-hat pedal' },
];

/** Where each piece is in the painting, for playing it. Measured off the picture. */
const GEO: Record<string, Geo> = {
  ride: { x: 873, y: 80, rx: 146, ry: 34, tilt: -0.23 },
  crashL: { x: 268, y: 60, rx: 136, ry: 36, tilt: 0.26 },
  crashR: { x: 268, y: 60, rx: 136, ry: 36, tilt: 0.26 },
  kick: { x: 541, y: 496, r: 151 },
  tom1: { x: 485, y: 158, rx: 82, ry: 39, d: 104 },
  tom2: { x: 666, y: 168, rx: 90, ry: 38, d: 119 },
  floor: { x: 830, y: 322, rx: 126, ry: 40, d: 230 },
  snare: { x: 319, y: 297, rx: 112, ry: 28, d: 106 },
  hat: { x: 122, y: 218, rx: 121, ry: 30 },
  kickPedal: { x: 512, y: 640, w: 110, h: 170 },
  hatPedal: { x: 166, y: 670, w: 120, h: 140 },
};

/** The hi-hat pair as painted, and its top cymbal alone: the crescent between them stays still. */
const HAT_PAIR: Prim = { ell: [122, 224, 122, 29, 0] };
const HAT_TOP: Prim = { ell: [122, 215, 122, 27, 0] };
/** The left rack tom's shell and its bottom hoop. */
const TOM1_SHELL: Prim = { poly: [401, 104, 566, 104, 566, 266, 401, 266] };
const TOM1_FOOT: Prim = { ell: [482, 266, 82, 29, 0] };
/** The right rack tom's shell and its bottom hoop. */
const TOM2_SHELL: Prim = { poly: [584, 122, 760, 122, 760, 297, 584, 297] };
const TOM2_FOOT: Prim = { ell: [671, 297, 88, 30, 0] };
/** The bass drum shell's top and far side, behind its front head. */
const KICK_SHELL: Prim = { poly: [440, 340, 505, 302, 600, 292, 705, 288, 712, 300, 712, 560, 640, 640, 560, 500] };
/** The hi-hat's centre rod, drawn into the gap when the top cymbal lifts. */
const HAT_ROD = { x: 122, y: 240 };

const PAINT: Record<string, Paint> = {
  ride: { mask: [['+', { ell: [873, 79, 152, 46, -0.23] }]], pivot: [873, 82], label: [1000, 140], cap: [930, 70] },
  crashL: { mask: [['+', { ell: [268, 60, 142, 46, 0.26] }]], pivot: [268, 62], label: [338, 136], cap: [210, 52] },
  kick: {
    mask: [
      ['+', { ell: [541, 496, 160, 160, 0] }],
      ['+', KICK_SHELL],
      // The pedal's frame moves and lights with it; its beater and footboard are cut out on their own.
      ['+', { poly: [438, 742, 440, 650, 486, 602, 493, 505, 540, 494, 585, 498, 588, 610, 566, 700, 540, 742] }],
    ],
    pivot: [541, 496],
    label: [541, 430],
    cap: [541, 470],
    dark: true,
  },
  // The rack toms are cut to their own shells, so the bass drum's rim and the mount between them stay put.
  tom1: {
    mask: [
      ['+', TOM1_SHELL],
      ['+', TOM1_FOOT],
    ],
    pivot: [485, 158],
    label: [485, 96],
    cap: [485, 158],
  },
  tom2: {
    mask: [
      ['+', TOM2_SHELL],
      ['+', TOM2_FOOT],
    ],
    pivot: [666, 168],
    label: [666, 106],
    cap: [666, 168],
  },
  floor: {
    mask: [
      ['+', { poly: [700, 276, 960, 276, 960, 600, 712, 600, 712, 520, 700, 500] }],
      // The rack tom above hangs behind the floor tom's hoop: its lower right stays its own.
      ['-', TOM2_SHELL],
      ['-', TOM2_FOOT],
      ['+', { ell: [830, 322, 128, 38, 0] }],
    ],
    pivot: [830, 322],
    label: [872, 262],
    cap: [830, 322],
  },
  snare: {
    mask: [
      ['+', { poly: [203, 262, 436, 262, 436, 436, 203, 436] }],
      // The bass drum's rim passes behind the snare's lower right, and the rack tom's hoop
      // behind its upper right: leave those to them, then give back the snare's own shell.
      ['-', { ell: [541, 496, 160, 160, 0] }],
      ['-', KICK_SHELL],
      ['-', TOM1_SHELL],
      ['-', TOM1_FOOT],
      ['+', { ell: [319, 297, 114, 30, 0] }],
      ['+', { poly: [205, 297, 433, 297, 433, 403, 205, 403] }],
      ['+', { ell: [319, 403, 114, 30, 0] }],
    ],
    pivot: [319, 297],
    label: [319, 246],
    cap: [319, 297],
  },
  hat: {
    mask: [
      ['+', { poly: [0, 190, 106, 190, 106, 74, 142, 74, 142, 190, 248, 190, 248, 256, 0, 256] }],
      ['-', HAT_PAIR],
      ['+', HAT_TOP],
    ],
    pivot: [122, 215],
    label: [52, 270],
    cap: [60, 214],
  },
  // The bass drum's beater and footboard, and the hi-hat's footboard: they move when a foot does.
  kickBeater: {
    mask: [
      ['+', { ell: [515, 518, 19, 19, 0] }],
      ['+', { poly: [511, 530, 533, 530, 538, 566, 519, 566] }],
    ],
    pivot: [528, 566],
    label: [0, 0],
  },
  kickPedal: {
    mask: [
      [
        '+',
        {
          poly: [
            518, 603, 540, 608, 546, 620, 541, 653, 531, 680, 503, 713, 498, 742, 440, 742, 441, 713, 450, 700, 470, 680, 480, 653, 497,
            630, 514, 606,
          ],
        },
      ],
    ],
    pivot: [470, 732],
    label: [0, 0],
  },
  hatPedal: {
    mask: [['+', { poly: [120, 625, 150, 621, 161, 642, 194, 682, 218, 714, 218, 730, 170, 730, 143, 703, 123, 666, 119, 642] }]],
    pivot: [196, 724],
    label: [160, 742],
    cap: [150, 655],
  },
};

/**
 * What shows behind a part that moves: the hole it leaves is filled with the painting from
 * a little way off (from: dx, dy), so a beater that swings away uncovers more drumhead, not
 * a gap. Only ever seen for a moment, at the edges.
 */
const PATCH: { into: string; clip: Prim; from: [number, number]; replace?: boolean }[] = [
  // Under the beater: replaced outright, so no faint outline of it is left on the head.
  { into: 'kick', clip: { ell: [515, 518, 22, 22, 0] }, from: [0, -42], replace: true },
  { into: 'kick', clip: { poly: [508, 528, 536, 528, 541, 569, 516, 569] }, from: [30, 0], replace: true },
  { into: 'kick', clip: { poly: [512, 598, 552, 604, 548, 690, 470, 690, 490, 625] }, from: [0, -16] },
  { into: 'base', clip: { poly: [114, 616, 156, 614, 224, 710, 224, 742, 164, 742, 114, 690] }, from: [0, -14] },
];

/** Claimed front to back: a nearer piece takes the pixels it shares with one behind it. */
const CLAIM = ['hatPedal', 'kickBeater', 'kickPedal', 'hat', 'snare', 'floor', 'tom2', 'tom1', 'kick', 'crashL', 'ride'];

const VOICE_PIECE: Record<Voice, string> = {
  crashL: 'crashL',
  crashR: 'crashL',
  ride: 'ride',
  rideBell: 'ride',
  hatO: 'hat',
  hatC: 'hat',
  hatPedal: 'hatPedal',
  tom1: 'tom1',
  tom2: 'tom2',
  floor: 'floor',
  snare: 'snare',
  rim: 'snare',
  kick: 'kick',
};

// MIDI in: the General MIDI drum map, plus what Roland and Yamaha kits send.
const GM: Record<number, Voice> = {
  35: 'kick',
  36: 'kick',
  37: 'rim',
  38: 'snare',
  40: 'snare',
  48: 'tom1',
  50: 'tom1',
  45: 'tom2',
  47: 'tom2',
  43: 'floor',
  58: 'floor',
  41: 'floor',
  39: 'floor',
  42: 'hatC',
  22: 'hatC',
  44: 'hatPedal',
  46: 'hatO',
  26: 'hatO',
  49: 'crashL',
  55: 'crashL',
  57: 'crashR',
  52: 'crashR',
  51: 'ride',
  59: 'ride',
  53: 'rideBell',
};
// Anything else (keyboards, pad grids) folds into one kit per octave.
const OCTAVE: Voice[] = ['kick', 'hatPedal', 'snare', 'hatC', 'tom1', 'tom2', 'hatO', 'floor', 'ride', 'crashL', 'rideBell', 'crashR'];

const INTRO = ['hat', 'crashL', 'snare', 'tom1', 'tom2', 'kick', 'floor', 'ride'];

// Each piece has its own light, shown only when it is struck: the palette's two bright
// colours, and mixes of the four.
const TINT: Record<string, RGB> = {
  crashL: rgb(YELLOW),
  crashR: rgb(mix(YELLOW, WHITE, 0.45)),
  ride: rgb(mix(PLUM, WHITE, 0.5)),
  hat: rgb(mix(YELLOW, WHITE, 0.3)),
  hatPedal: rgb(mix(YELLOW, WHITE, 0.3)),
  snare: rgb(YELLOW),
  tom1: rgb(mix(CORAL, WHITE, 0.3)),
  tom2: rgb(mix(CORAL, YELLOW, 0.45)),
  floor: rgb(mix(mix(CORAL, PLUM, 0.45), WHITE, 0.25)),
  kick: rgb(CORAL),
  kickPedal: rgb(CORAL),
  kickBeater: rgb(CORAL),
};
/** What names are at rest: white with a little of the plum in it. */
const PALE: RGB = rgb(mix(PLUM, WHITE, 0.74));
const INK: RGB = rgb(PURPLE);

const blend = (a: RGB, b: RGB, t: number): RGB => {
  const k = clamp(t, 0, 1);
  return [Math.round(a[0] + (b[0] - a[0]) * k), Math.round(a[1] + (b[1] - a[1]) * k), Math.round(a[2] + (b[2] - a[2]) * k)];
};

/** The colour a voice glows in, for the room. */
export function voiceColor(voice: Voice): string {
  const [r, g, b] = TINT[VOICE_PIECE[voice]];
  return `rgb(${r},${g},${b})`;
}

/** One cut-out piece of the painting, and the same shape filled with its light. */
interface Layer {
  x: number;
  y: number;
  img: HTMLCanvasElement;
  lit: HTMLCanvasElement;
}

function canvasOf(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d') as CanvasRenderingContext2D];
}

function pathOf(p: Prim): Path2D {
  const path = new Path2D();
  if ('ell' in p) {
    const [cx, cy, rx, ry, t] = p.ell;
    path.ellipse(cx, cy, rx, ry, t, 0, TAU);
  } else {
    path.moveTo(p.poly[0], p.poly[1]);
    for (let i = 2; i < p.poly.length; i += 2) path.lineTo(p.poly[i], p.poly[i + 1]);
    path.closePath();
  }
  return path;
}

/** A piece's mask, over the whole painting. */
function maskOf(ops: Op[]): HTMLCanvasElement {
  const [c, g] = canvasOf(W, H);
  for (const [sign, prim] of ops) {
    g.globalCompositeOperation = sign === '+' ? 'source-over' : 'destination-out';
    g.fillStyle = '#000';
    g.fill(pathOf(prim));
  }
  return c;
}

/** Where a mask has anything, to keep each layer's canvas small. */
function boundsOf(ops: Op[]): [number, number, number, number] {
  let x0 = W,
    y0 = H,
    x1 = 0,
    y1 = 0;
  for (const [sign, prim] of ops) {
    if (sign === '-') continue;
    let bx0: number, by0: number, bx1: number, by1: number;
    if ('ell' in prim) {
      const [cx, cy, rx, ry, t] = prim.ell;
      const ex = Math.hypot(rx * Math.cos(t), ry * Math.sin(t));
      const ey = Math.hypot(rx * Math.sin(t), ry * Math.cos(t));
      [bx0, by0, bx1, by1] = [cx - ex, cy - ey, cx + ex, cy + ey];
    } else {
      const xs = prim.poly.filter((_, i) => i % 2 === 0);
      const ys = prim.poly.filter((_, i) => i % 2 === 1);
      [bx0, by0, bx1, by1] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    }
    x0 = Math.min(x0, bx0);
    y0 = Math.min(y0, by0);
    x1 = Math.max(x1, bx1);
    y1 = Math.max(y1, by1);
  }
  x0 = clamp(Math.floor(x0) - 2, 0, W);
  y0 = clamp(Math.floor(y0) - 2, 0, H);
  return [x0, y0, clamp(Math.ceil(x1) + 2, 0, W) - x0, clamp(Math.ceil(y1) + 2, 0, H) - y0];
}

/** Cut the painting into its pieces, front to back, and what is left over. */
function cut(img: HTMLImageElement): { base: HTMLCanvasElement; layers: Record<string, Layer> } {
  const layers: Record<string, Layer> = {};
  const [taken, tg] = canvasOf(W, H);
  for (const id of CLAIM) {
    const ops = PAINT[id].mask;
    const mask = maskOf(ops);
    const [bx, by, bw, bh] = boundsOf(ops);
    const [c, g] = canvasOf(bw, bh);
    g.drawImage(mask, -bx, -by);
    g.globalCompositeOperation = 'source-in';
    g.drawImage(img, -bx, -by);
    // What a nearer piece already took is not this one's.
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(taken, -bx, -by);
    tg.drawImage(mask, 0, 0);
    const [lit, lg] = canvasOf(bw, bh);
    lg.drawImage(c, 0, 0);
    lg.globalCompositeOperation = 'source-in';
    lg.fillStyle = glow(TINT[id], 1);
    lg.fillRect(0, 0, bw, bh);
    layers[id] = { x: bx, y: by, img: c, lit };
  }
  const [base, bg] = canvasOf(W, H);
  bg.drawImage(img, 0, 0);
  bg.globalCompositeOperation = 'destination-out';
  bg.drawImage(taken, 0, 0);
  for (const { into, clip, from, replace } of PATCH) {
    const target = into === 'base' ? { x: 0, y: 0, img: base } : layers[into];
    const g = target.img.getContext('2d') as CanvasRenderingContext2D;
    g.save();
    g.translate(-target.x, -target.y);
    g.clip(pathOf(clip));
    if (replace) g.clearRect(0, 0, W, H);
    // Only into the hole: what is already there stays on top.
    g.globalCompositeOperation = 'destination-over';
    g.drawImage(img, -from[0], -from[1]);
    g.restore();
  }
  return { base, layers };
}

export class Kit {
  visible = false;
  /** The keyboard plays the kit even while it is not shown (the visualiser, or folded away). */
  keys = false;
  /** The drums' names and key letters. Off, it is just the painting. */
  labels = true;
  /** A hit by a person: touch, key or MIDI. Not the demo. */
  onHit: ((voice: Voice, vel: number) => void) | null = null;
  /** Anything struck, with its edge as the screen sees it: centre and radii, in CSS pixels. */
  onStrike: ((x: number, y: number, rx: number, ry: number, voice: Voice, vel: number) => void) | null = null;
  midiState: 'none' | 'off' | 'live' | 'denied' = 'none';
  onMidiState: (() => void) | null = null;

  private pieces: Piece[];
  private P: Record<string, Piece>;
  private L = { W, H };
  private view: { s: number; ox: number; oy: number } | null = null;
  private target: { s: number; ox: number; oy: number } | null = null;
  private T = 0;
  private hover: Piece | null = null;
  private everHit = false;
  private introAt = 0.6;
  private hatHeld = 0;
  private midiOpen = 0;
  private midi: MIDIAccess | null = null;
  private held = new Map<number, Piece>();
  private keysDown = new Set<string>();
  private keymap: Record<string, Piece> = {};
  private fine = matchMedia('(hover: hover) and (pointer: fine)');
  private ctx!: CanvasRenderingContext2D;
  /** The painting, once it has loaded and been cut apart. */
  private art: { base: HTMLCanvasElement; layers: Record<string, Layer> } | null = null;
  /**
   * The painting shrunk once to the size it is shown at. Shrinking 1084 pixels of paint to a phone's
   * kit every frame is most of what drawing the kit costs; drawing a copy already the right size is not.
   */
  private sized: { k: number; base: HTMLCanvasElement; img: Map<Layer, HTMLCanvasElement>; lit: Map<Layer, HTMLCanvasElement> } | null =
    null;
  /** The painting has just arrived: one more frame is needed to show it. */
  private fresh = false;
  /** Asked for less motion: no idle sway. */
  still = false;
  /** A small canvas for a cymbal's passing shine. */
  private scratch: [HTMLCanvasElement, CanvasRenderingContext2D] | null = null;

  constructor(private readonly audio: Audio) {
    this.pieces = DEFS.map((d, i) => ({
      ...d,
      x: 0,
      y: 0,
      rx: 0,
      ry: 0,
      r: 0,
      d: 0,
      w: 0,
      h: 0,
      tilt: 0,
      hit: 0,
      hitT: -9,
      amp: 0,
      glow: 0,
      open: 0,
      flashOpen: 0,
      lum: 0,
      phase: i * 1.7,
      ...GEO[d.id],
    }));
    this.P = Object.fromEntries(this.pieces.map((p) => [p.id, p]));
    for (const p of this.pieces) for (const k of p.keys ?? []) this.keymap[k] = p;
    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.src = paintedUrl;
      img
        .decode()
        .then(() => {
          this.art = cut(img);
          this.fresh = true;
        })
        .catch(() => {});
    }
    if ('requestMIDIAccess' in navigator) {
      this.midiState = 'off';
      // Already allowed once? Plug straight in, no prompt.
      navigator.permissions
        ?.query({ name: 'midi' as PermissionName })
        .then((s) => {
          if (s.state === 'granted') void this.connectMidi();
        })
        .catch(() => {});
    }
  }

  // ── layout ────────────────────────────────────────────────────────────────

  /** Fit the painting into a box, in CSS pixels. On a tall phone it stands at the bottom, near the metronome. */
  layout(x0: number, y0: number, x1: number, y1: number): void {
    const s = Math.min((x1 - x0) / W, (y1 - y0 - FLOOR_GAP) / H, MAX_SCALE);
    const spare = y1 - y0 - FLOOR_GAP - H * s;
    this.target = { s, ox: x0 + (x1 - x0 - W * s) / 2, oy: y0 + spare * 0.62 };
    if (!this.view) this.view = { ...this.target };
  }

  /** Where the floor is on screen, in CSS pixels: its height, and how far it runs. */
  floor(): { y: number; x0: number; x1: number } | null {
    const v = this.view;
    if (!v) return null;
    const pad = this.L.W * v.s * 0.04;
    return { y: v.oy + this.L.H * v.s + FLOOR_GAP * 0.55, x0: v.ox - pad, x1: v.ox + this.L.W * v.s + pad };
  }

  private screen(p: Piece): [number, number] {
    const v = this.view ?? { s: 1, ox: 0, oy: 0 };
    return [v.ox + p.x * v.s, v.oy + p.y * v.s];
  }

  private px(n: number): number {
    return n / (this.view?.s ?? 1);
  }

  // ── playing ───────────────────────────────────────────────────────────────

  private animate(p: Piece, vel: number): void {
    p.hit = Math.max(p.hit, vel);
    p.lum = Math.max(p.lum, vel);
    p.amp = vel;
    p.hitT = this.T;
  }

  /** Show a voice being struck, without making a sound: the demo's notes arrive this way. */
  show(voice: Voice, vel: number): void {
    if (voice === 'hatPedal') {
      this.P.hatPedal.hit = 1;
      this.P.hatPedal.lum = Math.max(this.P.hatPedal.lum, 0.6);
      this.P.hatPedal.hitT = this.T;
      const h = this.P.hat;
      h.hitT = this.T;
      h.amp = 0.35;
      h.lum = Math.max(h.lum, 0.5);
      this.onStrike?.(...this.outline(this.P.hatPedal), voice, vel);
      return;
    }
    const p = this.P[VOICE_PIECE[voice]];
    if (voice === 'kick') {
      this.P.kickPedal.hit = 1;
      this.P.kickPedal.hitT = this.T;
      this.P.kickPedal.lum = Math.max(this.P.kickPedal.lum, vel * 0.7);
    }
    if (voice === 'hatO' && !this.hatHeld) p.flashOpen = 1;
    this.animate(p, vel);
    this.onStrike?.(...this.outline(p), voice, vel);
  }

  /** Play a voice as if it had been struck here: for anything that is not the kit's own picture. */
  play(voice: Voice, vel: number): void {
    this.hitVoice(voice, vel);
  }

  /** One path for touch, keys and MIDI: sound, motion, and telling whoever listens. */
  private hitVoice(voice: Voice, vel: number): void {
    this.everHit = true;
    this.audio.play(voice, vel);
    this.show(voice, vel);
    this.onHit?.(voice, vel);
  }

  private strike(p: Piece, vel: number, bell?: boolean): void {
    if (p.kind === 'hatpedal') {
      this.everHit = true;
      this.hatHold(+1);
      return;
    }
    if (p.kind === 'pedal') {
      this.hitVoice('kick', vel);
      return;
    }
    let voice = p.voice as Voice;
    if (p.kind === 'hat') voice = this.hatHeld > 0 ? 'hatO' : 'hatC';
    if (p.bell && bell) voice = 'rideBell';
    this.hitVoice(voice, vel);
  }

  private hatHold(d: number): void {
    const was = this.hatHeld > 0;
    this.hatHeld = Math.max(0, this.hatHeld + d);
    if (was && this.hatHeld === 0) this.hitVoice('hatPedal', 0.8); // foot comes down: chick
  }

  // ── input ─────────────────────────────────────────────────────────────────

  private hitTest(p: Piece, x: number, y: number, pad: number): { n: number; vel: number; bell?: boolean } | null {
    if (p.ghost) return null;
    let dx = x - p.x;
    let dy = y - p.y;
    switch (p.kind) {
      case 'drum': {
        const n = Math.hypot(dx / (p.rx + pad), dy / (p.ry + pad));
        if (n <= 1) return { n, vel: 1 - 0.42 * n };
        if (Math.abs(dx) <= p.rx + pad && dy >= 0 && dy <= p.d + p.ry + pad) return { n: 1, vel: 0.62 };
        return null;
      }
      case 'kick': {
        const n = Math.hypot(dx, dy) / (p.r + pad);
        return n <= 1 ? { n, vel: 1 - 0.3 * n } : null;
      }
      case 'cym':
      case 'hat': {
        // Into the cymbal's own tilt, then a generous oval: cymbals are thin targets.
        const c = Math.cos(-p.tilt);
        const s = Math.sin(-p.tilt);
        [dx, dy] = [dx * c - dy * s, dx * s + dy * c];
        const hry = p.ry * 1.9;
        const n = Math.hypot(dx / (p.rx + pad), dy / (hry + pad));
        if (n > 1) return null;
        return { n, vel: 0.95 - 0.25 * n, bell: Math.abs(dx) < p.rx * 0.2 && Math.abs(dy) < hry * 0.5 };
      }
      default:
        return Math.abs(dx) <= p.w / 2 + pad && Math.abs(dy) <= p.h / 2 + pad ? { n: 0, vel: 0.95 } : null;
    }
  }

  private pick(cx: number, cy: number): { p: Piece; x: number; y: number; vel: number; bell?: boolean } | null {
    const v = this.view;
    if (!v) return null;
    const x = (cx - v.ox) / v.s;
    const y = (cy - v.oy) / v.s;
    const pad = 6 / v.s;
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const r = this.hitTest(this.pieces[i], x, y, pad);
      if (r) return { p: this.pieces[i], x, y, ...r };
    }
    return null;
  }

  attach(canvas: HTMLCanvasElement): void {
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.visible) return;
      this.audio.unlock();
      const r = this.pick(e.clientX, e.clientY);
      if (!r) return;
      e.preventDefault();
      this.held.set(e.pointerId, r.p);
      this.strike(r.p, clamp(r.vel, 0.45, 1), r.bell);
    });
    const lift = (e: PointerEvent): void => {
      const p = this.held.get(e.pointerId);
      if (!p) return;
      this.held.delete(e.pointerId);
      if (p.kind === 'hatpedal') this.hatHold(-1);
    };
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || !this.visible) return;
      const r = this.pick(e.clientX, e.clientY);
      this.hover = r ? r.p : null;
      canvas.style.cursor = r ? 'pointer' : 'default';
    });
    canvas.addEventListener('pointerleave', () => {
      this.hover = null;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (!(this.visible || this.keys) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      // An open sheet has the keyboard to itself.
      if (document.querySelector('dialog[open]')) return;
      const p = this.keymap[e.code];
      if (!p) return;
      e.preventDefault();
      if (e.repeat || this.keysDown.has(e.code)) return;
      this.keysDown.add(e.code);
      this.audio.unlock();
      this.strike(p, 0.88);
    });
    window.addEventListener('keyup', (e) => {
      if (!this.keysDown.delete(e.code)) return;
      if (this.keymap[e.code]?.kind === 'hatpedal') this.hatHold(-1);
    });
    window.addEventListener('blur', () => {
      this.keysDown.clear();
      this.held.clear();
      if (this.hatHeld) {
        this.hatHeld = 1;
        this.hatHold(-1);
      }
    });
  }

  async connectMidi(): Promise<void> {
    if (this.midi || !('requestMIDIAccess' in navigator)) return;
    try {
      this.midi = await navigator.requestMIDIAccess();
      this.midi.onstatechange = () => this.bindMidi();
      this.bindMidi();
    } catch {
      this.midiState = 'denied';
      this.onMidiState?.();
    }
  }

  private bindMidi(): void {
    let n = 0;
    for (const input of this.midi?.inputs.values() ?? []) {
      if (input.state === 'disconnected') continue;
      input.onmidimessage = (e) => this.onMidi(e);
      n++;
    }
    this.midiState = n > 0 ? 'live' : 'off';
    this.onMidiState?.();
  }

  private onMidi(e: MIDIMessageEvent): void {
    if (!e.data) return;
    const [st, d1, d2] = e.data;
    const type = st & 0xf0;
    const voice = GM[d1] ?? OCTAVE[d1 % 12];
    if (type === 0x90 && d2 > 0) {
      this.audio.unlock();
      this.hitVoice(voice, clamp(d2 / 127, 0.05, 1));
    } else if (type === 0xa0 && d2 > 0) {
      // Poly aftertouch: grabbing the cymbal's edge.
      const id = VOICE_PIECE[voice];
      if (id === 'crashL' || id === 'crashR' || id === 'ride') {
        this.audio.choke(id);
        this.P[id].amp = 0;
      }
    } else if (type === 0xb0 && d1 === 4) {
      // Hi-hat foot controller: 0 is open, 127 closed.
      this.midiOpen = 1 - d2 / 127;
    }
  }

  // ── frame ─────────────────────────────────────────────────────────────────

  /** Advance the motion. Returns whether anything is still moving. */
  step(now: number, dt: number): boolean {
    this.T = now;
    let active = this.fresh;
    this.fresh = false;
    if (this.view && this.target) {
      const k = 1 - Math.exp(-dt * 14);
      for (const key of ['s', 'ox', 'oy'] as const) {
        const d = this.target[key] - this.view[key];
        if (Math.abs(d) > 0.001) {
          this.view[key] += d * k;
          active = true;
        } else this.view[key] = this.target[key];
      }
    }
    // An invitation: colour passing slowly across the kit until someone plays it.
    if (this.visible && !this.everHit && now > this.introAt) {
      const a = now - this.introAt;
      INTRO.forEach((id, i) => {
        const t = a - i * 0.24;
        this.P[id].glow = t > 0 && t < 1.6 ? Math.sin((t / 1.6) * Math.PI) ** 2 : 0;
      });
      if (a > INTRO.length * 0.24 + 1.7) this.introAt = now + 7;
      active = true;
    } else for (const id of INTRO) this.P[id].glow = 0;

    for (const p of this.pieces) {
      if (p.hit > 0.004) {
        p.hit *= Math.exp(-dt * 6);
        active = true;
      } else p.hit = 0;
      if (p.lum > 0.01) {
        p.lum *= Math.exp(-dt * 1.3);
        active = true;
      } else p.lum = 0;
      if (now - p.hitT < 2.2 && p.amp > 0) active = true;
      if (p.kind === 'hat') {
        if (p.flashOpen > 0.01) p.flashOpen *= Math.exp(-dt * 6);
        else p.flashOpen = 0;
        const want = this.hatHeld > 0 ? 1 : p.flashOpen > 0.3 ? 1 : this.midiOpen;
        const d = want - p.open;
        if (Math.abs(d) > 0.002) {
          p.open += d * (1 - Math.exp(-dt * 22));
          active = true;
        } else p.open = want;
      }
    }
    return active;
  }

  /** Keep the shrunk copies at the scale the kit is drawn at (set by its resting size, not mid-move). */
  private fit(k: number): void {
    const art = this.art;
    if (!art) return;
    if (k >= 0.9) {
      this.sized = null;
      return;
    }
    k = Math.max(0.2, Math.round(k * 20) / 20);
    if (this.sized && Math.abs(this.sized.k - k) / k < 0.1) return;
    const shrink = (c: HTMLCanvasElement): HTMLCanvasElement => {
      const [out, g] = canvasOf(c.width * k, c.height * k);
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.drawImage(c, 0, 0, out.width, out.height);
      return out;
    };
    const img = new Map<Layer, HTMLCanvasElement>();
    const lit = new Map<Layer, HTMLCanvasElement>();
    for (const layer of Object.values(art.layers)) {
      img.set(layer, shrink(layer.img));
      lit.set(layer, shrink(layer.lit));
    }
    this.sized = { k, base: shrink(art.base), img, lit };
  }

  draw(ctx: CanvasRenderingContext2D, dpr: number): void {
    const v = this.view;
    if (!v || !this.art) return;
    this.fit(dpr * (this.target?.s ?? v.s));
    this.ctx = ctx;
    ctx.save();
    ctx.setTransform(dpr * v.s, 0, 0, dpr * v.s, dpr * v.ox, dpr * v.oy);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = this.sized ? 'medium' : 'high';
    // The bass drum's thump goes through the floor: the whole kit sits down a hair.
    ctx.translate(0, 1.3 * this.press(this.P.kickPedal, 18));
    const base = this.art.base;
    ctx.drawImage(this.sized?.base ?? base, 0, 0, base.width, base.height);
    for (const p of this.pieces) if (!p.ghost && p.id !== 'kickPedal') this.piece(p);
    // On a very small kit (a phone on its side) the names would sit on top of each other: the painting alone.
    if (this.labels && this.L.W * v.s >= 300) {
      this.names();
      if (this.fine.matches) this.caps();
    }
    ctx.restore();
  }

  // ── the pieces ────────────────────────────────────────────────────────────

  /** How awake a piece is: nothing at rest, everything just after it is struck. */
  private wake(p: Piece): number {
    return clamp(p.lum + p.glow * 0.45 + (this.hover === p ? 0.16 : 0), 0, 1);
  }

  /** Pale at rest. Its own colour only while it is awake. */
  private hue(p: Piece, wake = this.wake(p)): RGB {
    return blend(PALE, TINT[p.id], 0.1 + 0.9 * wake);
  }

  /** A struck cymbal tips and settles: slowly, and not for long. */
  private sway(p: Piece, damp: number, freq: number): { tilt: number; sq: number } {
    const a = this.T - p.hitT;
    const env = p.amp * Math.exp(-a * damp);
    return { tilt: env * 0.045 * Math.sin(a * freq), sq: 1 + env * 0.06 * Math.abs(Math.sin(a * freq * 1.3 + 0.8)) };
  }

  /** A foot's stroke: quick down, back up. Ramps in over 30 ms, so the beater is seen to travel. */
  private press(p: Piece, rate: number): number {
    const a = this.T - p.hitT;
    if (a < 0 || a > 1) return 0;
    return Math.exp(-a * rate) * Math.min(1, a / 0.03);
  }

  /** The slow drift of a cymbal on its stand, even when nobody plays it. */
  private idle(p: Piece, size: number): number {
    return this.still ? 0 : size * Math.sin(this.T * 0.55 + p.phase) + size * 0.4 * Math.sin(this.T * 1.31 + p.phase * 2.3);
  }

  /**
   * One piece: moved about its pivot, then lit. A drum swells a little and its head dips;
   * the bass drum breathes out and its beater swings; a cymbal tips and settles, and its
   * neighbour answers; the hi-hat's top cymbal rises as the foot comes up. Every motion
   * only ever makes a piece bigger, or uncovers a patch of painting, so no gap shows.
   */
  private piece(p: Piece): void {
    const layer = this.art?.layers[p.id];
    if (!layer) return;
    const { ctx } = this;
    const [px, py] = PAINT[p.id].pivot;
    const wake = this.wake(p);
    const kickP = this.press(this.P.kickPedal, 16);
    let rot = 0;
    let sx = 1;
    let sy = 1;
    let lift = 0;
    let dip = 0;
    let shine = 0;
    switch (p.kind) {
      case 'drum':
        // The bass drum shakes the shells around it a little: the snare's wires most.
        sx = sy = 1 + 0.024 * p.hit + (p.id === 'snare' ? 0.009 : 0.005) * kickP;
        dip = 2.2 * p.hit;
        break;
      case 'kick':
        sx = sy = 1 + 0.016 * p.hit;
        break;
      case 'cym': {
        const s = this.sway(p, 1.6, 7);
        // One cymbal struck sets the other humming, a little.
        const other = this.sway(this.P[p.id === 'ride' ? 'crashL' : 'ride'], 1.6, 7);
        rot = s.tilt + 0.22 * other.tilt + this.idle(p, 0.004);
        sy = s.sq;
        shine = p.amp * Math.exp(-(this.T - p.hitT) * 1.1);
        break;
      }
      case 'hat': {
        const s = this.sway(p, 3 + (1 - p.open) * 4, 9);
        rot = s.tilt * 0.6 + this.idle(p, 0.0025);
        lift = 11 * p.open;
        shine = 0.6 * p.amp * Math.exp(-(this.T - p.hitT) * (2 + 5 * (1 - p.open)));
        break;
      }
      case 'hatpedal':
        // Toe down for the chick; toe up while the hi-hat is held open.
        rot = -0.07 * this.press(p, 12) + 0.06 * this.P.hat.open;
        break;
    }
    this.halo(p, layer, wake);
    if (lift > 0.3) {
      // The rod shows in the gap the top cymbal leaves.
      ctx.save();
      ctx.strokeStyle = 'rgba(206, 204, 212, 0.9)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(HAT_ROD.x, HAT_ROD.y - lift - 6);
      ctx.lineTo(HAT_ROD.x, HAT_ROD.y + 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(px, py + dip - lift);
    ctx.rotate(rot);
    ctx.scale(sx, sy);
    ctx.translate(-px, -py);
    this.paint(layer, (p.kind === 'hatpedal' ? 0.25 : 0.42) * wake);
    if (shine > 0.02) this.shine(layer, shine, this.T - p.hitT);
    if (p.kind === 'kick') {
      // Its pedal, inside its motion: the beater swings in to the head, the footboard goes down.
      const kp = this.P.kickPedal;
      const pw = 0.42 * Math.max(wake, this.wake(kp));
      const board = this.art?.layers.kickPedal;
      if (board) {
        const [x, y] = PAINT.kickPedal.pivot;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(0.05 * kickP);
        ctx.translate(-x, -y);
        this.paint(board, pw);
        ctx.restore();
      }
      const beater = this.art?.layers.kickBeater;
      if (beater) {
        const [x, y] = PAINT.kickBeater.pivot;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1 - 0.05 * kickP, 1 - 0.16 * kickP);
        ctx.translate(-x, -y);
        this.paint(beater, pw);
        ctx.restore();
      }
    }
    ctx.restore();
    this.rings(p);
  }

  /** Lit from behind: a soft halo in the piece's colour while it rings. */
  private halo(p: Piece, layer: Layer, wake: number): void {
    if (wake <= 0.01) return;
    const { ctx } = this;
    const R = Math.max(layer.img.width, layer.img.height) * 0.62;
    const cx = layer.x + layer.img.width / 2;
    const cy = layer.y + layer.img.height / 2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(cx, cy, R * 0.3, cx, cy, R);
    halo.addColorStop(0, glow(TINT[p.id], 0.16 * wake));
    halo.addColorStop(1, glow(TINT[p.id], 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /** A layer of the painting, then its colour laid over the paint while it rings. */
  private paint(layer: Layer, lit: number): void {
    const { ctx } = this;
    const { width: w, height: h } = layer.img;
    ctx.drawImage(this.sized?.img.get(layer) ?? layer.img, layer.x, layer.y, w, h);
    if (lit <= 0.004) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = lit;
    ctx.drawImage(this.sized?.lit.get(layer) ?? layer.lit, layer.x, layer.y, w, h);
    ctx.restore();
  }

  /** Light running across a ringing cymbal, the way a stage light catches one as it moves. */
  private shine(layer: Layer, amount: number, age: number): void {
    const src = this.sized?.img.get(layer) ?? layer.img;
    const w = src.width;
    const h = src.height;
    if (!this.scratch || this.scratch[0].width < w || this.scratch[0].height < h)
      this.scratch = canvasOf(Math.max(w, 320), Math.max(h, 160));
    const [c, g] = this.scratch;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, w, h);
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-in';
    const x = w * (((age * 0.85) % 1.5) - 0.25);
    const band = g.createLinearGradient(x - w * 0.16, 0, x + w * 0.16, h * 0.35);
    band.addColorStop(0, 'rgba(255, 246, 214, 0)');
    band.addColorStop(0.5, 'rgba(255, 246, 214, 1)');
    band.addColorStop(1, 'rgba(255, 246, 214, 0)');
    g.fillStyle = band;
    g.fillRect(0, 0, w, h);
    const { ctx } = this;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, amount) * 0.38;
    ctx.drawImage(c, 0, 0, w, h, layer.x, layer.y, layer.img.width, layer.img.height);
    ctx.restore();
  }

  /** After a drum is hit, two soft rings spread across its head in its colour. */
  private rings(p: Piece): void {
    if (p.kind !== 'drum' && p.kind !== 'kick') return;
    const age = this.T - p.hitT;
    if (age < 0 || age >= 1.1 || p.amp <= 0) return;
    const { ctx } = this;
    const rx = p.r || p.rx;
    const ry = p.r || p.ry;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const lag of [0, 0.16]) {
      const t = (age - lag) / 0.9;
      if (t <= 0 || t >= 1) continue;
      const e = 1 - (1 - t) * (1 - t);
      ctx.strokeStyle = glow(TINT[p.id], (1 - t) * 0.55 * p.amp * (lag ? 0.6 : 1));
      ctx.lineWidth = this.px(1.2);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 2.2 * p.hit, rx * (0.12 + 0.86 * e), ry * (0.12 + 0.86 * e), 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** A piece's edge as the screen sees it: centre and radii, in CSS pixels. */
  private outline(p: Piece): [number, number, number, number] {
    const s = this.view?.s ?? 1;
    const [x, y] = this.screen(p);
    const rx = p.r || p.rx || p.w * 0.4;
    const ry = p.r || p.ry || p.w * 0.16;
    return [x, y, rx * s, ry * s];
  }

  // ── names ─────────────────────────────────────────────────────────────────

  /** How much of a piece's name shows: while it is played and a moment after, and in the opening sweep. */
  private nameAlpha(p: Piece): number {
    const since = this.T - p.hitT;
    const played = since < NAME_HOLD ? 1 : since < NAME_HOLD + NAME_FADE ? 1 - (since - NAME_HOLD) / NAME_FADE : 0;
    const first = this.everHit ? 0 : 0.42;
    return clamp(Math.max(played, p.glow, first, this.hover === p ? 1 : 0), 0, 1);
  }

  /** Each piece's name, beside it in the painting, while it is being played. */
  private names(): void {
    const { ctx } = this;
    ctx.font = `700 ${this.px(9)}px "Avenir Next", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${this.px(1.6)}px`;
    for (const p of this.pieces) {
      if (!p.name || p.ghost) continue;
      const a = this.nameAlpha(p);
      if (a <= 0.01) continue;
      const paint = PAINT[p.id];
      const c = paint.dark ? INK : this.hue(p, Math.max(this.wake(p), 0.5));
      ctx.fillStyle = glow(c, a * (paint.dark ? 0.8 : 0.9));
      ctx.fillText(p.name.toUpperCase(), paint.label[0], paint.label[1]);
    }
    if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';
  }

  // ── which key plays what, where there is a keyboard ───────────────────────

  private caps(): void {
    const { ctx } = this;
    ctx.font = `700 ${this.px(10)}px "Avenir Next", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of this.pieces) {
      const at = PAINT[p.id]?.cap;
      if (!p.cap || !at) continue;
      const a = this.hover === p ? 0.95 : 0.5 + 0.4 * p.lum;
      // A small dark disc under the letter, so it reads on cream heads and gold cymbals alike.
      ctx.fillStyle = `rgba(21, 6, 25, ${a * 0.55})`;
      ctx.beginPath();
      ctx.arc(at[0], at[1], this.px(9), 0, TAU);
      ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.fillText(p.id === 'crashL' ? 'Q' : p.cap, at[0], at[1] + this.px(0.5));
    }
  }
}
