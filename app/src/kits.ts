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

/** 'wood', '909', '808', 'linn', 'classic', or 'm:' and a Strudel bank name for any other machine. */
export type KitId = string;

export interface KitDef {
  id: KitId;
  name: string;
  /** What the row under the kit calls it, when that is shorter than its name. */
  short?: string;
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

// A drum machine has what it has. Where one is missing a sound, the next best stands in, so
// every drum on the painted kit plays something on every machine.
const MACHINE: KitDef['parts'] = {
  kick: one({ s: 'bd', gain: 1.0, pan: 0 }),
  snare: one({ s: 'sd', gain: 0.85, pan: -0.1, send: 0.1 }),
  rim: [
    { s: 'rim', gain: 0.7, pan: -0.1, send: 0.1 },
    { s: 'sd', gain: 0.45, pan: -0.1, rate: 1.7, send: 0.1 },
  ],
  hatC: [
    { s: 'hh', gain: 0.5, pan: -0.3 },
    { s: 'oh', gain: 0.36, pan: -0.3, rate: 1.15 },
  ],
  hatO: [
    { s: 'oh', gain: 0.45, pan: -0.3 },
    { s: 'hh', gain: 0.5, pan: -0.3, rate: 0.8 },
  ],
  hatPedal: [
    { s: 'hh', gain: 0.28, pan: -0.3, rate: 0.9 },
    { s: 'oh', gain: 0.2, pan: -0.3, rate: 1.3 },
  ],
  crashL: [
    { s: 'cr', gain: 0.5, pan: -0.25, send: 0.08 },
    { s: 'oh', gain: 0.4, pan: -0.25, rate: 0.75, send: 0.1 },
    { s: 'hh', gain: 0.4, pan: -0.25, rate: 0.6, send: 0.1 },
  ],
  crashR: [
    { s: 'cr', gain: 0.45, pan: 0.2, rate: 1.12, send: 0.08 },
    { s: 'oh', gain: 0.38, pan: 0.2, rate: 0.85, send: 0.1 },
    { s: 'hh', gain: 0.38, pan: 0.2, rate: 0.7, send: 0.1 },
  ],
  ride: [
    { s: 'rd', gain: 0.5, pan: 0.35 },
    { s: 'cb', gain: 0.45, pan: 0.35 },
    { s: 'cr', gain: 0.3, pan: 0.35, rate: 1.35 },
    { s: 'oh', gain: 0.3, pan: 0.35, rate: 1.25 },
    { s: 'hh', gain: 0.4, pan: 0.35, rate: 0.85 },
  ],
  rideBell: [
    { s: 'rd', gain: 0.55, pan: 0.35, rate: 1.4 },
    { s: 'cb', gain: 0.5, pan: 0.35, rate: 1.2 },
    { s: 'cr', gain: 0.3, pan: 0.35, rate: 1.7 },
    { s: 'oh', gain: 0.3, pan: 0.35, rate: 1.6 },
    { s: 'hh', gain: 0.4, pan: 0.35, rate: 1.2 },
  ],
  tom1: [
    { s: 'ht', gain: 0.85, pan: -0.08, send: 0.08 },
    { s: 'mt', gain: 0.85, pan: -0.08, rate: 1.18, send: 0.08 },
    { s: 'lt', gain: 0.85, pan: -0.08, rate: 1.4, send: 0.08 },
    { s: 'bd', gain: 0.6, pan: -0.08, rate: 2.0, send: 0.08 },
  ],
  tom2: [
    { s: 'mt', gain: 0.85, pan: 0.1, send: 0.08 },
    { s: 'lt', gain: 0.85, pan: 0.1, rate: 1.22, send: 0.08 },
    { s: 'ht', gain: 0.85, pan: 0.1, rate: 0.84, send: 0.08 },
    { s: 'bd', gain: 0.62, pan: 0.1, rate: 1.65, send: 0.08 },
  ],
  floor: [
    { s: 'lt', gain: 0.9, pan: 0.3, send: 0.08 },
    { s: 'mt', gain: 0.9, pan: 0.3, rate: 0.8, send: 0.08 },
    { s: 'ht', gain: 0.9, pan: 0.3, rate: 0.68, send: 0.08 },
    { s: 'bd', gain: 0.66, pan: 0.3, rate: 1.35, send: 0.08 },
  ],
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

export const KITS: Record<string, KitDef> = {
  wood: { id: 'wood', name: 'Wood', blurb: 'A real acoustic kit, recorded hit by hit, so no two strokes sound quite the same.', room: 1, drift: 0.012, parts: WOOD },
  '909': { id: '909', name: '909', blurb: 'The Roland TR-909, from 1983 – the drum machine that house and techno were built on.', bank: 'RolandTR909', room: 0.5, drift: 0, parts: MACHINE },
  '808': { id: '808', name: '808', blurb: 'The Roland TR-808, from 1980. It has no ride cymbal, so its cowbell steps in.', bank: 'RolandTR808', room: 0.4, drift: 0, parts: MACHINE },
  linn: { id: 'linn', name: 'Linn', blurb: 'The LinnDrum, from 1982 – you’ve heard it on half the pop records of the eighties.', bank: 'LinnDrum', room: 0.6, drift: 0, parts: MACHINE },
  classic: { id: 'classic', name: 'Classic', blurb: 'The nine sounds this kit first began with: small, quick and dry.', room: 0.5, drift: 0.012, parts: CLASSIC },
};

export const KIT_ORDER: KitId[] = ['wood', '909', '808', 'linn', 'classic'];

/**
 * Every other machine in Strudel's drum machine library that has at least a kick, a snare and
 * a hi-hat. [bank, maker, model]. Three of them are already in the row under their own ids.
 */
export const MACHINE_LIST: [string, string, string][] = [
  ['RhythmAce', 'Ace Tone', 'Rhythm Ace'],
  ['AkaiLinn', 'Akai', 'Linn'],
  ['AkaiMPC60', 'Akai', 'MPC60'],
  ['MPC1000', 'Akai', 'MPC1000'],
  ['AkaiXR10', 'Akai', 'XR10'],
  ['AlesisHR16', 'Alesis', 'HR-16'],
  ['AlesisSR16', 'Alesis', 'SR-16'],
  ['BossDR55', 'Boss', 'DR-55'],
  ['BossDR110', 'Boss', 'DR-110'],
  ['BossDR220', 'Boss', 'DR-220'],
  ['BossDR550', 'Boss', 'DR-550'],
  ['CasioRZ1', 'Casio', 'RZ-1'],
  ['CasioSK1', 'Casio', 'SK-1'],
  ['CasioVL1', 'Casio', 'VL-1'],
  ['DoepferMS404', 'Doepfer', 'MS-404'],
  ['EmuDrumulator', 'E-mu', 'Drumulator'],
  ['EmuSP12', 'E-mu', 'SP-12'],
  ['KorgDDM110', 'Korg', 'DDM-110'],
  ['KorgKPR77', 'Korg', 'KPR-77'],
  ['KorgKR55', 'Korg', 'KR-55'],
  ['KorgKRZ', 'Korg', 'KRZ'],
  ['KorgM1', 'Korg', 'M1'],
  ['KorgMinipops', 'Korg', 'Minipops'],
  ['KorgT3', 'Korg', 'T3'],
  ['LinnLM1', 'Linn', 'LM-1'],
  ['LinnLM2', 'Linn', 'LM-2'],
  ['LinnDrum', 'Linn', 'LinnDrum'],
  ['Linn9000', 'Linn', '9000'],
  ['MFB512', 'MFB', '512'],
  ['OberheimDMX', 'Oberheim', 'DMX'],
  ['RolandCompurhythm78', 'Roland', 'CR-78'],
  ['RolandCompurhythm1000', 'Roland', 'CR-1000'],
  ['RolandCompurhythm8000', 'Roland', 'CR-8000'],
  ['RolandD70', 'Roland', 'D-70'],
  ['RolandD110', 'Roland', 'D-110'],
  ['RolandJD990', 'Roland', 'JD-990'],
  ['RolandMC303', 'Roland', 'MC-303'],
  ['RolandMT32', 'Roland', 'MT-32'],
  ['RolandR8', 'Roland', 'R-8'],
  ['RolandS50', 'Roland', 'S-50'],
  ['RolandSystem100', 'Roland', 'System-100'],
  ['RolandTR505', 'Roland', 'TR-505'],
  ['RolandTR606', 'Roland', 'TR-606'],
  ['RolandTR626', 'Roland', 'TR-626'],
  ['RolandTR707', 'Roland', 'TR-707'],
  ['RolandTR808', 'Roland', 'TR-808'],
  ['RolandTR909', 'Roland', 'TR-909'],
  ['SakataDPM48', 'Sakata', 'DPM-48'],
  ['SequentialCircuitsDrumtracks', 'Sequential', 'Drumtracks'],
  ['SequentialCircuitsTom', 'Sequential', 'Tom'],
  ['SimmonsSDS5', 'Simmons', 'SDS-5'],
  ['SoundmastersR88', 'Soundmasters', 'R-88'],
  ['UnivoxMicroRhythmer12', 'Univox', 'Micro-Rhythmer 12'],
  ['ViscoSpaceDrum', 'Visco', 'Space Drum'],
  ['XdrumLM8953', 'Xdrum', 'LM-8953'],
  ['YamahaRM50', 'Yamaha', 'RM50'],
  ['YamahaRX5', 'Yamaha', 'RX5'],
  ['YamahaRX21', 'Yamaha', 'RX21'],
  ['YamahaRY30', 'Yamaha', 'RY30'],
  ['YamahaTG33', 'Yamaha', 'TG33'],
];

/** The id a machine goes by: the row's own short id for the three that are in it. */
export function machineId(bank: string): KitId {
  const own = KIT_ORDER.find((id) => KITS[id].bank === bank);
  return own ?? `m:${bank}`;
}

/** Every kit there is, in a fixed order: the row's own five, then every other machine by maker. I and U step through it. */
export const ALL_KITS: KitId[] = [...KIT_ORDER, ...MACHINE_LIST.map(([bank]) => machineId(bank)).filter((id) => !KIT_ORDER.includes(id))];

/**
 * The row under the kit: the kits played most, most first (the row's own five until anything
 * has been played), and the one sounding, if it isn't among them.
 */
export function kitRow(use: Record<string, number>, current: KitId, n = 5): KitId[] {
  const rank = (id: KitId): number => ALL_KITS.indexOf(id);
  const row = [...ALL_KITS]
    .sort((a, b) => (use[b] ?? 0) - (use[a] ?? 0) || rank(a) - rank(b))
    .slice(0, n);
  return row.includes(current) ? row : [...row, current];
}

/** Any kit by id, including every machine in the list. */
export function kitDef(id: KitId): KitDef | undefined {
  if (id in KITS) return KITS[id];
  if (!id.startsWith('m:')) return undefined;
  const m = MACHINE_LIST.find(([bank]) => `m:${bank}` === id);
  if (!m) return undefined;
  const [bank, maker, model] = m;
  return { id, name: `${maker} ${model}`, short: model, blurb: `The ${maker} ${model}, from Strudel’s drum machine library.`, bank, room: 0.5, drift: 0, parts: MACHINE };
}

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
