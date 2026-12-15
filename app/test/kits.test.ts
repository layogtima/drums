import { describe, expect, it } from 'vitest';
import {
  ALL_KITS,
  KITS,
  KIT_ORDER,
  MACHINE_LIST,
  filesOf,
  kitDef,
  kitRow,
  machineId,
  layerFor,
  localBank,
  machineBank,
  shuffled,
  variantCounts,
  type SampleMap,
  type Voice,
} from '../src/kits';

const VOICES: Voice[] = [
  'kick',
  'snare',
  'rim',
  'hatC',
  'hatO',
  'hatPedal',
  'crashL',
  'crashR',
  'ride',
  'rideBell',
  'tom1',
  'tom2',
  'floor',
];
const BASE = 'http://localhost/';
// Every sample that is actually in the app's public folder.
const SHIPPED = new Set(Object.keys(import.meta.glob('../public/sounds/**/*.wav')).map((path) => path.replace('../public/', '')));

// A drum machine the way Strudel's sample map lists one: no ride, no middle tom, no rim.
const MAP: SampleMap = {
  _base: 'https://example.test/machines/',
  Box_bd: ['Box/bd/Kick 1.wav', 'Box/bd/Kick#2.wav', 'Box/bd/Kick 3.wav'],
  Box_sd: ['Box/sd/a.wav', 'Box/sd/b.wav'],
  Box_hh: ['Box/hh/a.wav'],
  Box_cr: ['Box/cr/a.wav'],
  Box_cb: ['Box/cb/a.wav'],
  Box_ht: ['Box/ht/a.wav'],
  Box_lt: ['Box/lt/a.wav'],
  Other_bd: ['Other/bd/a.wav'],
};

describe('the kits', () => {
  it('every kit that ships has every file it names', () => {
    for (const id of ['wood', 'classic'] as const) {
      const files = filesOf(KITS[id], localBank(id, BASE));
      expect(files.length).toBeGreaterThan(8);
      for (const url of files) expect(SHIPPED.has(url.slice(BASE.length)), url).toBe(true);
    }
  });

  it('the acoustic kit covers every voice, with layers and alternate takes', () => {
    const bank = localBank('wood', BASE);
    for (const v of VOICES) expect(bank[KITS.wood.parts[v][0].s]?.length, v).toBeGreaterThan(0);
    expect(bank.sd.length).toBe(5);
    expect(bank.sd.every((takes) => takes.length === 2)).toBe(true);
    expect(new Set(bank.sd.flat()).size).toBe(10);
  });

  it('harder hits get louder layers', () => {
    expect(layerFor(0.2, 5)).toBe(0);
    expect(layerFor(0.62, 5)).toBe(2);
    expect(layerFor(0.78, 5)).toBe(3);
    expect(layerFor(1, 5)).toBe(4);
    expect(layerFor(0.9, 1)).toBe(0);
    for (let v = 0; v < 1; v += 0.05) expect(layerFor(v + 0.05, 4)).toBeGreaterThanOrEqual(layerFor(v, 4));
  });

  it('reads a drum machine out of a Strudel sample map', () => {
    expect(variantCounts(MAP, 'Box')).toEqual({ bd: 3, sd: 2, hh: 1, cr: 1, cb: 1, ht: 1, lt: 1 });
    const bank = machineBank(MAP, 'Box', { bd: 1, sd: 7 });
    expect(bank.bd).toEqual([['https://example.test/machines/Box/bd/Kick%232.wav']]);
    expect(bank.sd).toEqual([['https://example.test/machines/Box/sd/b.wav']]);
    expect(machineBank(MAP, 'Box').bd[0][0]).toBe('https://example.test/machines/Box/bd/Kick%201.wav');
    expect(bank.rd).toBeUndefined();
  });

  it('a machine missing a sound still answers every voice', () => {
    const bank = machineBank(MAP, 'Box');
    for (const id of KIT_ORDER.filter((k) => KITS[k].bank)) {
      for (const v of VOICES)
        expect(
          KITS[id].parts[v].some((p) => bank[p.s]),
          `${id} ${v}`,
        ).toBe(true);
    }
    // No ride on this one: the cowbell stands in.
    expect(KITS['808'].parts.ride.find((p) => bank[p.s])?.s).toBe('cb');
  });

  it('knows every other machine by id, and the row’s three by their own', () => {
    expect(machineId('RolandTR909')).toBe('909');
    expect(machineId('LinnDrum')).toBe('linn');
    expect(kitDef('m:RolandTR707')?.bank).toBe('RolandTR707');
    expect(kitDef('m:RolandTR707')?.name).toBe('Roland TR-707');
    expect(kitDef('m:Nonsense')).toBeUndefined();
    expect(new Set(MACHINE_LIST.map(([b]) => b)).size).toBe(MACHINE_LIST.length);
  });

  it('puts the most played kits in the row, and the one sounding', () => {
    expect(kitRow({}, 'wood')).toEqual(['wood', '909', '808', 'linn', 'classic']);
    expect(kitRow({ 'm:RolandTR707': 40, '808': 12 }, 'wood')).toEqual(['m:RolandTR707', '808', 'wood', '909', 'linn']);
    expect(kitRow({}, 'm:KorgM1')).toEqual(['wood', '909', '808', 'linn', 'classic', 'm:KorgM1']);
    expect(ALL_KITS.length).toBe(new Set(ALL_KITS).size);
    expect(ALL_KITS.slice(0, 5)).toEqual(KIT_ORDER);
  });

  it('plays every drum, even on a machine with only a kick, a snare and an open hi-hat', () => {
    const tiny: SampleMap = { _base: 'https://x/', Tiny_bd: ['bd.wav'], Tiny_sd: ['sd.wav'], Tiny_oh: ['oh.wav'] };
    const bank = machineBank(tiny, 'Tiny');
    const def = kitDef('m:CasioVL1')!;
    for (const v of VOICES)
      expect(
        def.parts[v].some((p) => bank[p.s]),
        v,
      ).toBe(true);
  });

  it('shuffling changes every sound that can change', () => {
    const counts = variantCounts(MAP, 'Box');
    const before = { bd: 0, sd: 0 };
    const after = shuffled(counts, before, () => 0);
    expect(after.bd).not.toBe(before.bd);
    expect(after.sd).not.toBe(before.sd);
    expect(after.hh).toBe(0);
  });
});
