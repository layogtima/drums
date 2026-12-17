// Where everything is in the painted kit, and what it plays: plain data, with no drawing in it, so the
// Android app can be handed the same kit (scripts/export-android.mjs).

import type { Voice } from './kits';
import { CORAL, PLUM, WHITE, YELLOW, mix, rgb, type RGB } from './palette';

export type Kind = 'cym' | 'kick' | 'pedal' | 'drum' | 'hat' | 'hatpedal';

/** The painting, in its own pixels. */
export const W = 1084;
export const H = 742;

/** A region of the painting: a polygon (x, y, x, y…) or an ellipse (cx, cy, rx, ry, tilt). */
export type Prim = { poly: number[] } | { ell: [number, number, number, number, number] };
/** Built in order on a blank mask: add a region, or take one away. */
export type Op = ['+' | '-', Prim];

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

export interface Def {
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
}

/** For playing it: a drum's head, a cymbal's disc, the bass drum's front head, a pedal's box. */
interface Geo {
  x: number;
  y: number;
  rx?: number;
  ry?: number;
  r?: number;
  d?: number;
  w?: number;
  h?: number;
  tilt?: number;
}

// Draw order is back to front; hit-testing walks it in reverse.
export const DEFS: Def[] = [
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
export const GEO: Record<string, Geo> = {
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
export const HAT_ROD = { x: 122, y: 240 };

export const PAINT: Record<string, Paint> = {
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
export const PATCH: { into: string; clip: Prim; from: [number, number]; replace?: boolean }[] = [
  // Under the beater: replaced outright, so no faint outline of it is left on the head.
  { into: 'kick', clip: { ell: [515, 518, 22, 22, 0] }, from: [0, -42], replace: true },
  { into: 'kick', clip: { poly: [508, 528, 536, 528, 541, 569, 516, 569] }, from: [30, 0], replace: true },
  { into: 'kick', clip: { poly: [512, 598, 552, 604, 548, 690, 470, 690, 490, 625] }, from: [0, -16] },
  {
    into: 'base',
    clip: { poly: [120, 625, 150, 621, 161, 642, 194, 682, 218, 714, 218, 730, 170, 730, 143, 703, 123, 666, 119, 642] },
    from: [0, -14],
  },
];

/** Claimed front to back: a nearer piece takes the pixels it shares with one behind it. */
export const CLAIM = ['hatPedal', 'kickBeater', 'kickPedal', 'hat', 'snare', 'floor', 'tom2', 'tom1', 'kick', 'crashL', 'ride'];

export const VOICE_PIECE: Record<Voice, string> = {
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
export const GM: Record<number, Voice> = {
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
export const OCTAVE: Voice[] = [
  'kick',
  'hatPedal',
  'snare',
  'hatC',
  'tom1',
  'tom2',
  'hatO',
  'floor',
  'ride',
  'crashL',
  'rideBell',
  'crashR',
];

// Each piece has its own light, shown only when it is struck: the palette's two bright
// colours, and mixes of the four.
export const TINT: Record<string, RGB> = {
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
