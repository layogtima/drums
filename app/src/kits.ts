// The sounds a kit can make, and where they come from.
//
// Sound names and banks follow Strudel: bd, sd, hh, oh, cr, rd, ht, mt, lt, rim, and a
// numbered variant of each ("sd:3"). Wood is an acoustic kit cut from the VCSL bank, with
// loudness layers and round robins, shipped with the app. The machines are loaded on
// demand from the drum machine library Strudel uses, picked by variant number.

import woodLayers from './wood.json';

export type Voice =
  | 'kick'
  | 'snare'
  | 'rim'
  | 'hatC'
  | 'hatO'
  | 'hatPedal'
  | 'crashL'
  | 'crashR'
  | 'ride'
  | 'rideBell'
  | 'tom1'
  | 'tom2'
  | 'floor';

/** One sound: loudness layers from soft to loud, each a list of alternate takes. All URLs. */
export type Layers = string[][];
export type Bank = Record<string, Layers>;

/** How a voice uses a sound. */
export interface Part {
  s: string;
  gain: number;
  /** -1 left to 1 right. */
  pan: number;
  rate?: number;
  /** How much of it goes to the room. */
  send?: number;
}

export type KitId = 'wood' | '909' | '808' | 'linn' | 'classic';

export interface KitDef {
  id: KitId;
  name: string;
  /** One line, shown when the kit is picked. */
  blurb: string;
  /** Strudel's bank name, for the drum machines. */
  bank?: string;
  /** Size of the room around it, 0..1. */
  room: number;
  /** How far each hit may wander in pitch. A machine never does. */
  drift: number;
  /** For each voice, the sounds to try in order: the first one the bank has wins. */
  parts: Record<Voice, Part[]>;
}

const one = (p: Part): Part[] => [p];

const WOOD: KitDef['parts'] = {
  kick: one({ s: 'bd', gain: 1.0, pan: 0, rate: 0.92, send: 0.05 }),
  snare: one({ s: 'sd', gain: 0.95, pan: -0.12, send: 0.16 }),
  rim: one({ s: 'rim', gain: 0.7, pan: -0.12, send: 0.14 }),
  hatC: one({ s: 'hh', gain: 0.5, pan: -0.35, send: 0.05 }),
  hatO: one({ s: 'oh', gain: 0.48, pan: -0.35, send: 0.06 }),
  hatPedal: one({ s: 'hp', gain: 0.4, pan: -0.35, send: 0.04 }),
  crashL: one({ s: 'cr', gain: 0.6, pan: -0.28, send: 0.1 }),
  crashR: one({ s: 'cr2', gain: 0.55, pan: 0.22, send: 0.1 }),
  ride: one({ s: 'rd', gain: 0.62, pan: 0.38, send: 0.08 }),
  rideBell: one({ s: 'rb', gain: 0.5, pan: 0.38, send: 0.08 }),
  // Two toms were recorded; the kit has three. The floor tom is the low one, slowed.
  tom1: one({ s: 'ht', gain: 0.9, pan: -0.08, rate: 1.14, send: 0.14 }),
  tom2: one({ s: 'lt', gain: 0.9, pan: 0.1, send: 0.14 }),
  floor: one({ s: 'lt', gain: 0.95, pan: 0.3, rate: 0.76, send: 0.14 }),
};

// A drum machine has what it has. Where one is missing a sound, the next best stands in.
const MACHINE: KitDef['parts'] = {
  kick: one({ s: 'bd', gain: 1.0, pan: 0 }),
  snare: one({ s: 'sd', gain: 0.85, pan: -0.1, send: 0.1 }),
  rim: [
    { s: 'rim', gain: 0.7, pan: -0.1, send: 0.1 },
    { s: 'sd', gain: 0.45, pan: -0.1, rate: 1.7, send: 0.1 },
  ],
  hatC: one({ s: 'hh', gain: 0.5, pan: -0.3 }),
  hatO: [
    { s: 'oh', gain: 0.45, pan: -0.3 },
    { s: 'hh', gain: 0.5, pan: -0.3, rate: 0.8 },
  ],
  hatPedal: one({ s: 'hh', gain: 0.28, pan: -0.3, rate: 0.9 }),
  crashL: one({ s: 'cr', gain: 0.5, pan: -0.25, send: 0.08 }),
  crashR: one({ s: 'cr', gain: 0.45, pan: 0.2, rate: 1.12, send: 0.08 }),
  ride: [
    { s: 'rd', gain: 0.5, pan: 0.35 },
    { s: 'cb', gain: 0.45, pan: 0.35 },
    { s: 'cr', gain: 0.3, pan: 0.35, rate: 1.35 },
  ],
  rideBell: [
    { s: 'rd', gain: 0.55, pan: 0.35, rate: 1.4 },
    { s: 'cb', gain: 0.5, pan: 0.35, rate: 1.2 },
    { s: 'cr', gain: 0.3, pan: 0.35, rate: 1.7 },
  ],
  tom1: one({ s: 'ht', gain: 0.85, pan: -0.08, send: 0.08 }),
  tom2: [
    { s: 'mt', gain: 0.85, pan: 0.1, send: 0.08 },
    { s: 'lt', gain: 0.85, pan: 0.1, rate: 1.22, send: 0.08 },
  ],
  floor: one({ s: 'lt', gain: 0.9, pan: 0.3, send: 0.08 }),
};

const CLASSIC: KitDef['parts'] = {
  kick: one({ s: 'bd', gain: 1.0, pan: 0 }),
  snare: one({ s: 'sd', gain: 0.9, pan: -0.15, send: 0.12 }),
  rim: one({ s: 'sd', gain: 0.5, pan: -0.15, rate: 1.7, send: 0.1 }),
  hatC: one({ s: 'hh', gain: 0.6, pan: -0.4 }),
  hatO: one({ s: 'oh', gain: 0.5, pan: -0.4 }),
  hatPedal: one({ s: 'hh', gain: 0.32, pan: -0.4, rate: 0.86 }),
  crashL: one({ s: 'cr', gain: 0.55, pan: -0.3, send: 0.08 }),
  crashR: one({ s: 'cr', gain: 0.5, pan: 0.2, rate: 1.12, send: 0.08 }),
  ride: one({ s: 'rd', gain: 0.5, pan: 0.4 }),
  rideBell: one({ s: 'rd', gain: 0.62, pan: 0.4, rate: 1.45 }),
  tom1: one({ s: 'ht', gain: 0.85, pan: -0.08, send: 0.1 }),
  tom2: one({ s: 'mt', gain: 0.85, pan: 0.1, send: 0.1 }),
  floor: one({ s: 'lt', gain: 0.9, pan: 0.3, send: 0.1 }),
};

export const KITS: Record<KitId, KitDef> = {
  wood: { id: 'wood', name: 'Wood', blurb: 'A real acoustic kit, recorded hit by hit, so no two strokes sound quite the same.', room: 1, drift: 0.012, parts: WOOD },
  '909': { id: '909', name: '909', blurb: 'The Roland TR-909, from 1983 – the drum machine that house and techno were built on.', bank: 'RolandTR909', room: 0.5, drift: 0, parts: MACHINE },
  '808': { id: '808', name: '808', blurb: 'The Roland TR-808, from 1980. It has no ride cymbal, so its cowbell steps in.', bank: 'RolandTR808', room: 0.4, drift: 0, parts: MACHINE },
  linn: { id: 'linn', name: 'Linn', blurb: 'The LinnDrum, from 1982 – you’ve heard it on half the pop records of the eighties.', bank: 'LinnDrum', room: 0.6, drift: 0, parts: MACHINE },
  classic: { id: 'classic', name: 'Classic', blurb: 'The nine sounds this kit first began with: small, quick and dry.', room: 0.5, drift: 0.012, parts: CLASSIC },
};

export const KIT_ORDER: KitId[] = ['wood', '909', '808', 'linn', 'classic'];

const CLASSIC_FILES: Record<string, string> = {
  bd: 'kick',
  sd: 'snare',
  hh: 'hihat-close',
  oh: 'hihat-open',
  cr: 'crash',
  rd: 'ride',
  ht: 'tom-high',
  mt: 'tom-mid',
  lt: 'tom-low',
};

/** The two kits that ship with the app. `base` is the page's own address. */
export function localBank(id: 'wood' | 'classic', base: string): Bank {
  const url = (path: string): string => new URL(path, base).href;
  if (id === 'classic') return Object.fromEntries(Object.entries(CLASSIC_FILES).map(([s, f]) => [s, [[url(`sounds/${f}.wav`)]]]));
  return Object.fromEntries(
    Object.entries(woodLayers as Record<string, Layers>).map(([s, layers]) => [s, layers.map((takes) => takes.map((f) => url(`sounds/wood/${f}`)))]),
  );
}

// ── Strudel's drum machines ──────────────────────────────────────────────────

/** A Strudel sample map: `_base`, then `Bank_sound` to a list of files, one per variant. */
export type SampleMap = { _base?: string } & Record<string, string[] | string | undefined>;

export const MACHINES_URL = 'https://raw.githubusercontent.com/felixroos/dough-samples/main/tidal-drum-machines.json';

const MACHINE_SOUNDS = ['bd', 'sd', 'rim', 'hh', 'oh', 'cr', 'rd', 'cb', 'ht', 'mt', 'lt'];

function variantsOf(map: SampleMap, bank: string, s: string): string[] {
  const v = map[`${bank}_${s}`];
  return Array.isArray(v) ? v : [];
}

/** How many variants the bank has of each sound it has at all. */
export function variantCounts(map: SampleMap, bank: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of MACHINE_SOUNDS) {
    const n = variantsOf(map, bank, s).length;
    if (n) out[s] = n;
  }
  return out;
}

/** One machine, with one variant chosen for each sound. */
export function machineBank(map: SampleMap, bank: string, chosen: Record<string, number> = {}): Bank {
  const base = map._base ?? '';
  const out: Bank = {};
  for (const s of MACHINE_SOUNDS) {
    const files = variantsOf(map, bank, s);
    if (!files.length) continue;
    const n = (((chosen[s] ?? 0) % files.length) + files.length) % files.length;
    out[s] = [[base + files[n].split('/').map(encodeURIComponent).join('/')]];
  }
  return out;
}

/** A fresh variant for every sound that has more than one. */
export function shuffled(counts: Record<string, number>, before: Record<string, number> = {}, random: () => number = Math.random): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [s, n] of Object.entries(counts)) {
    if (n < 2) {
      out[s] = 0;
      continue;
    }
    let pick = Math.floor(random() * n);
    if (pick === (before[s] ?? 0)) pick = (pick + 1) % n;
    out[s] = pick;
  }
  return out;
}

/** The choices the way Strudel would write them: "bd:3 sd:11 hh:2". */
export function spell(chosen: Record<string, number>, counts: Record<string, number>): string {
  return ['bd', 'sd', 'hh', 'oh', 'cr']
    .filter((s) => (counts[s] ?? 0) > 1)
    .map((s) => `${s}:${chosen[s] ?? 0}`)
    .join(' ');
}

/** Which loudness layer a hit of this velocity gets. */
export function layerFor(vel: number, layers: number): number {
  if (layers < 2) return 0;
  return Math.max(0, Math.min(layers - 1, Math.round(((vel - 0.3) / 0.7) * (layers - 1))));
}

/** Every file a kit needs from its bank. */
export function filesOf(def: KitDef, bank: Bank): string[] {
  const out = new Set<string>();
  for (const parts of Object.values(def.parts)) {
    const part = parts.find((p) => bank[p.s]?.length);
    if (part) for (const takes of bank[part.s]) for (const url of takes) out.add(url);
  }
  return [...out];
}
