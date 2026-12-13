#!/usr/bin/env python3
"""Build the acoustic kit ("Wood") from the Versilian Community Sample Library.

VCSL is CC0 and is one of the banks Strudel ships a sample map for, which is where the
file list below comes from. The raw recordings are long, quiet and start a few
milliseconds late, so each one is trimmed to its attack, cut to a playable length,
faded, and levelled so that its velocity layers step up evenly.

    python3 scripts/wood-kit.py

Needs ffmpeg. Sources are cached in .cache/vcsl and only downloaded once. Writes
public/sounds/wood/*.wav, public/sounds/wood/strudel.json (loadable in Strudel with
samples('<url>/strudel.json')) and src/wood.json (layers x round robins, for the app).
"""
import array
import json
import math
import os
import random
import subprocess
import sys
import urllib.request
import wave

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
CACHE = os.path.join(APP, '.cache', 'vcsl')
OUT = os.path.join(APP, 'public', 'sounds', 'wood')
BASE = 'https://raw.githubusercontent.com/sgossner/VCSL/master/'
SR = 44100

MEMB = 'Membranophones/Struck%20Membranophones/'
IDIO = 'Idiophones/Struck%20Idiophones/'
DIRS = {
    'BDrumNew': MEMB + 'Bass%20Drum%201/',
    'Snare2': MEMB + 'Snare%20Drum%2C%20Modern%201/',
    'Snare3M': MEMB + 'Snare%20Drum%2C%20Modern%202/',
    'TomH': MEMB + 'Tom%201/Stick/',
    'TomL': MEMB + 'Tom%202/Stick/',
    'HiHat': IDIO + 'Hi-Hat%20Cymbal/',
    'cymbal_crash1': IDIO + 'Clash%20Cymbals%201/',
    'cymbal_crash2': IDIO + 'Clash%20Cymbals%202/',
    'susCymb1': IDIO + 'Suspended%20Cymbal%201/',
    'susCymb2': IDIO + 'Suspended%20Cymbal%202/',
}


def rr(stem, tail, n=2):
    return [f'{stem}_rr{i}_{tail}' for i in range(1, n + 1)]


# name -> (layers soft to loud, each a list of round robins; options)
#   len    seconds kept
#   soft   level of the softest layer in dB (the loudest sits at -1.5)
#   decay  extra exponential decay, seconds to fall 60 dB
#   drive  soft saturation, adds the harmonics a phone speaker needs to show a low drum
#   click  level of an added beater click (0..1)
#   gate   how far up the attack counts as the start (share of the peak)
KIT = {
    'bd': ([rr(f'BDrumNew_hit_v{v}', 'Sum') for v in (2, 3, 5, 7)],
           dict(len=0.55, decay=0.5, drive=2.4, click=0.2, soft=-8)),
    'sd': ([rr(f'Snare2_HitSN_v{v}', 'Mid') for v in (3, 5, 6, 7, 9)], dict(len=0.75, soft=-11)),
    'rim': ([rr('Snare3M_Xstick_v2', 'Mid')], dict(len=0.4)),
    'hh': ([rr(f'HiHat_HitC_v{v}', 'Mid') for v in (1, 2, 3, 4)], dict(len=0.42, soft=-10)),
    'hp': ([rr('HiHat_Close', 'Mid')], dict(len=0.36, gate=0.08)),
    'oh': ([rr('HiHat_HitLoose', 'Mid'), rr('HiHat_HitO', 'Mid')], dict(len=1.9, soft=-5)),
    'ht': ([rr(f'TomH_HitS_v{v}', 'Mid') for v in (2, 3, 4)], dict(len=1.25, soft=-9)),
    'lt': ([rr(f'TomL_HitS_v{v}', 'Mid') for v in (2, 3, 4)], dict(len=1.5, soft=-9)),
    'cr': ([['cymbal_crash1_pp1', 'cymbal_crash1_pp2'], ['cymbal_crash1_mp1', 'cymbal_crash1_mp2'],
            ['cymbal_crash1_mf1', 'cymbal_crash1_mf2'], ['cymbal_crash1_ff2', 'cymbal_crash1_ff3']],
           dict(len=3.0, soft=-9)),
    'cr2': ([['cymbal_crash2_mp1', 'cymbal_crash2_mp2'], ['cymbal_crash2_f1', 'cymbal_crash2_f1'],
             ['cymbal_crash2_fff1', 'cymbal_crash2_fff2']], dict(len=3.0, soft=-8)),
    'rd': ([['susCymb2_hit_stick_pp1'], ['susCymb2_hit_stick_mp1'], ['susCymb2_hit_stick_mf1']],
           dict(len=2.6, soft=-8)),
    'rb': ([['susCymb1_hit_bell_pp1'], ['susCymb1_hit_bell_mf1'], ['susCymb1_hit_bell_fff1']],
           dict(len=2.2, soft=-8)),
}


def fetch(stem):
    path = os.path.join(CACHE, stem + '.wav')
    if not os.path.exists(path):
        folder = next(v for k, v in DIRS.items() if stem.startswith(k))
        os.makedirs(CACHE, exist_ok=True)
        print('  fetching', stem)
        urllib.request.urlretrieve(BASE + folder + stem + '.wav', path)
    return path


def decode(path):
    raw = subprocess.run(
        ['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
        capture_output=True, check=True).stdout
    a = array.array('f')
    a.frombytes(raw)
    return a


def shape(a, layer, layers, o, seed):
    peak = max(abs(x) for x in a) or 1.0
    # Start half a millisecond before the attack, so a note scheduled on the beat sounds on it.
    first = next(i for i, x in enumerate(a) if abs(x) > o.get('gate', 0.02) * peak)
    start = max(0, first - SR // 2000)
    n = min(len(a) - start, int(o['len'] * SR))
    a = a[start:start + n]

    if o.get('decay'):
        k = math.log(1000) / (o['decay'] * SR)
        for i in range(n):
            a[i] *= math.exp(-k * i)

    peak = max(abs(x) for x in a) or 1.0
    drive = o.get('drive')
    for i in range(n):
        x = a[i] / peak
        a[i] = math.tanh(drive * x) / math.tanh(drive) if drive else x

    if o.get('click'):
        # A felt beater has no click of its own; a kick without one vanishes on a phone.
        rnd = random.Random(seed)
        lp, hp = 0.0, 0.0
        for i in range(int(0.012 * SR)):
            w = rnd.uniform(-1, 1)
            lp += 0.45 * (w - lp)
            hp += 0.08 * (lp - hp)
            a[i] += o['click'] * (lp - hp) * 3.2 * math.exp(-i / (0.0022 * SR))

    ramp = 12
    for i in range(min(ramp, n)):
        a[i] *= i / ramp
    tail = int(min(0.3 * n, 0.5 * SR))
    for i in range(tail):
        a[n - 1 - i] *= 0.5 - 0.5 * math.cos(math.pi * i / tail)

    soft = o.get('soft', -1.5)
    db = -1.5 if layers == 1 else soft + (-1.5 - soft) * layer / (layers - 1)
    peak = max(abs(x) for x in a) or 1.0
    g = 10 ** (db / 20) / peak
    return array.array('h', (max(-32767, min(32767, round(x * g * 32767))) for x in a))


def main():
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.endswith('.wav'):
            os.remove(os.path.join(OUT, f))
    manifest, flat, total = {}, {'_base': ''}, 0
    for name, (layers, o) in KIT.items():
        manifest[name], flat[name] = [], []
        for li, robins in enumerate(layers):
            row = []
            for ri, stem in enumerate(robins):
                if stem in robins[:ri]:
                    # Only one take at this loudness: the round robin repeats it.
                    row.append(row[robins.index(stem)])
                    continue
                pcm = shape(decode(fetch(stem)), li, len(layers), o, f'{name}{li}{ri}')
                out = f'{name}-{li + 1}{"abcd"[ri]}.wav'
                with wave.open(os.path.join(OUT, out), 'wb') as w:
                    w.setnchannels(1)
                    w.setsampwidth(2)
                    w.setframerate(SR)
                    w.writeframes(pcm.tobytes())
                total += len(pcm) * 2
                row.append(out)
                flat[name].append(out)
            manifest[name].append(row)
        print(f'{name:4s} {len(layers)} layers x {len(layers[0])}')
    with open(os.path.join(OUT, 'strudel.json'), 'w') as f:
        json.dump(flat, f, indent=1)
    with open(os.path.join(OUT, 'CREDITS.txt'), 'w') as f:
        f.write('Recordings from the Versilian Community Sample Library (VCSL) by Versilian Studios,\n'
                'released under CC0 1.0. https://github.com/sgossner/VCSL\n'
                'Trimmed, shortened and levelled by scripts/wood-kit.py.\n')
    with open(os.path.join(APP, 'src', 'wood.json'), 'w') as f:
        json.dump(manifest, f)
    print(f'{len([f for f in os.listdir(OUT) if f.endswith(".wav")])} files, {total / 1e6:.1f} MB')


if __name__ == '__main__':
    sys.exit(main())
