"""A small drum-notation engraver: text in, SVG out. Standard library only.

Bar language (bars separated by "|"):
    voices in a bar are separated by "/": first = stems up, second = stems down.
    A bar with one voice picks stem direction per instrument (cymbals up, drums down)
    unless it starts with "u:" or "d:".
    token = [>] letters [duration] [.]      e.g.  s   >s8   sb   h8*8   b4.   -2
    letters: h hi-hat, r ride, c crash, s snare, k rim click, t rack tom,
             f floor tom, b bass drum, p hi-hat foot
    "-" is a rest, "_" an invisible rest. Duration: 1 2 4 8 (default 4), "." dots it.
    A whole bar may be "?" (improvise: slashes) or "%" (repeat the bar before).
"""
from fractions import Fraction as F
import re

S = 1.8          # one staff space in mm
HALF = S / 2     # one staff position (line to space) in mm

INSTR = {
    'b': dict(pos=-3, head='n', up=False),
    'f': dict(pos=-1, head='n', up=False),
    's': dict(pos=1, head='n', up=False),
    'k': dict(pos=1, head='x', up=False),
    't': dict(pos=3, head='n', up=False),
    'r': dict(pos=4, head='x', up=True),
    'h': dict(pos=5, head='x', up=True),
    'c': dict(pos=6, head='x', up=True),
    'p': dict(pos=-5, head='x', up=False),
}
TOKEN = re.compile(r'^(>?)([bfsktrhcp]+|-|_)(1|2|4|8)?(\.?)$')

STAFF_W = 0.22
STEM_W = 0.26
BAR_W = 0.3
STEM_LEN = 7      # in staff positions
X0 = 11.5         # where the first bar starts (after clef and time signature)


class NotationError(Exception):
    pass


def f2(v):
    return f'{v:.2f}'.rstrip('0').rstrip('.')


def parse_voice(text, kind, barlen, where):
    events, t = [], F(0)
    for raw in text.split():
        m = re.match(r'^(.*)\*(\d+)$', raw)
        toks = [m.group(1)] * int(m.group(2)) if m else [raw]
        for tok in toks:
            m2 = TOKEN.match(tok)
            if not m2:
                raise NotationError(f'{where}: bad token "{tok}"')
            acc, body, num, dot = m2.groups()
            n = int(num or 4)
            dur = F(4, n) * (F(3, 2) if dot else 1)
            ev = dict(t=t, dur=dur, n=n, dot=bool(dot), accent=bool(acc), kind=kind,
                      rest=body in '-_', hidden=body == '_', notes=[])
            if not ev['rest']:
                ev['notes'] = list(dict.fromkeys(body))
                ups = {INSTR[k]['up'] for k in ev['notes']}
                if kind == 'm' and len(ups) > 1:
                    raise NotationError(f'{where}: "{tok}" mixes cymbal and drum in one voice')
                ev['up'] = True if kind == 'u' else False if kind == 'd' else ups.pop()
            elif acc or (dot and not ev['hidden']):
                raise NotationError(f'{where}: rests cannot take accents or dots ("{tok}")')
            events.append(ev)
            t += dur
    if t != barlen:
        raise NotationError(f'{where}: voice "{text.strip()}" adds up to {t} beats, bar needs {barlen}')
    return events


def parse_bar(text, barlen, where):
    text = text.strip()
    if text in ('?', '%'):
        return dict(special=text, voices=[])
    parts = [p.strip() for p in text.split('/')]
    if len(parts) > 2:
        raise NotationError(f'{where}: more than two voices')
    voices = []
    for i, p in enumerate(parts):
        kind = ('u', 'd')[i] if len(parts) == 2 else 'm'
        m = re.match(r'^([udm]):\s*(.*)$', p)
        if m:
            kind, p = m.group(1), m.group(2)
        voices.append(parse_voice(p, kind, barlen, where))
    return dict(special=None, voices=voices, two=len(parts) == 2)


def parse_bars(text, time, where='?'):
    barlen = F(time[0] * 4, time[1])
    return [parse_bar(b, barlen, f'{where} bar {i + 1}') for i, b in enumerate(text.split('|'))]


def split_tokens(text, nbars):
    if not text:
        return [[] for _ in range(nbars)]
    rows = [b.split() for b in text.split('|')]
    rows += [[] for _ in range(nbars - len(rows))]
    return rows


# ---------------------------------------------------------------- glyphs
def notehead(x, y, head):
    if head == 'x':
        a = 0.5 * S
        return (f'<path d="M{f2(x - a)},{f2(y - a)}L{f2(x + a)},{f2(y + a)}M{f2(x - a)},{f2(y + a)}'
                f'L{f2(x + a)},{f2(y - a)}" stroke="#000" stroke-width="{f2(0.17 * S)}" '
                f'stroke-linecap="round" fill="none"/>')
    return (f'<ellipse cx="{f2(x)}" cy="{f2(y)}" rx="{f2(0.66 * S)}" ry="{f2(0.44 * S)}" '
            f'transform="rotate(-20 {f2(x)} {f2(y)})"/>')


def quarter_rest(x, y):
    return (f'<g transform="translate({f2(x)} {f2(y)}) scale({S})">'
            '<path d="M-0.24,-1.5 L0.36,-0.72 C0.08,-0.42 0.04,-0.2 0.3,0.16 L0.5,0.42 '
            'C0.02,0.26 -0.34,0.5 -0.2,0.86 C-0.12,1.06 0.02,1.2 0.2,1.4 L0.12,1.5 '
            'C-0.3,1.24 -0.62,0.9 -0.56,0.52 C-0.5,0.16 -0.14,0.06 0.12,0.14 L-0.34,-0.44 '
            'C-0.06,-0.72 0.02,-0.94 -0.14,-1.16 L-0.34,-1.42 Z"/></g>')


def eighth_rest(x, y):
    return (f'<g transform="translate({f2(x)} {f2(y)}) scale({S})">'
            '<circle cx="-0.36" cy="-0.52" r="0.25"/>'
            '<path d="M-0.4,-0.33 C0,-0.2 0.3,-0.36 0.52,-0.78 L-0.02,1.0" fill="none" '
            'stroke="#000" stroke-width="0.13" stroke-linecap="round" stroke-linejoin="round"/></g>')


def flag(x, y, up):
    sy = S if up else -S
    return (f'<g transform="translate({f2(x)} {f2(y)}) scale({S} {sy})">'
            '<path d="M0,0 C0.08,0.8 1.1,1.2 0.84,2.6 C0.9,1.7 0.3,1.3 0,1.12 Z"/></g>')


def text(x, y, s, cls, anchor='middle'):
    s = str(s).replace('&', '&amp;').replace('<', '&lt;')
    return f'<text x="{f2(x)}" y="{f2(y)}" class="{cls}" text-anchor="{anchor}">{s}</text>'


# ---------------------------------------------------------------- one system
def render_system(bars, time, width, first, opts, labels):
    """bars: parsed bars with per-bar 'sticks', 'under', 'index' already attached."""
    barlen = F(time[0] * 4, time[1])
    n = len(bars)
    slots = opts.get('slots', n)                 # keep bar width when a line is short
    bw = (width - X0 - 0.4) / slots
    out = []

    def Y(pos):                                  # relative to middle line, filled in later
        return -pos * HALF

    def X(i, t):
        pad_l, pad_r = 3.4, 1.0
        if i == 0 and opts.get('repeat') and opts.get('is_first_system'):
            pad_l = 5.6
        return X0 + i * bw + pad_l + (bw - pad_l - pad_r) * float(t / barlen)

    hi, lo = 5.0, -5.0                           # highest / lowest ink in staff positions
    tag = opts.get('tag')                        # wrap each note in <g class="ev" data-b data-t>
    any_accent = False
    body = []

    for i, bar in enumerate(bars):
        if bar['special'] == '?':
            for b in range(time[0]):
                x = X(i, F(b * 4, time[1]))
                body.append(f'<path d="M{f2(x - 1.3)},{f2(Y(-2))}L{f2(x - 0.3)},{f2(Y(-2))}'
                            f'L{f2(x + 1.3)},{f2(Y(2))}L{f2(x + 0.3)},{f2(Y(2))}Z"/>')
            continue
        if bar['special'] == '%':
            x = X0 + i * bw + bw / 2
            body.append(f'<path d="M{f2(x - 1.7)},{f2(Y(-2))}L{f2(x - 0.7)},{f2(Y(-2))}'
                        f'L{f2(x + 1.7)},{f2(Y(2))}L{f2(x + 0.7)},{f2(Y(2))}Z"/>'
                        f'<circle cx="{f2(x - 1.5)}" cy="{f2(Y(1))}" r="0.42"/>'
                        f'<circle cx="{f2(x + 1.5)}" cy="{f2(Y(-1))}" r="0.42"/>')
            continue
        for voice in bar['voices']:
            evs = voice
            beamed = {}
            for a, b in zip(evs, evs[1:]):
                if (not a['rest'] and not b['rest'] and a['n'] == 8 and b['n'] == 8
                        and not a['dot'] and not b['dot'] and a['t'].denominator == 1
                        and a['up'] == b['up'] and id(a) not in beamed):
                    beamed[id(a)] = beamed[id(b)] = (a, b)
            for ev in evs:
                x = X(i, ev['t'])
                if tag:
                    body.append(('ev', bar['index'], ev) if not ev['rest'] else ('end',))
                if ev['rest']:
                    if ev['hidden']:
                        continue
                    # An upper-voice rest sits above the staff, unless the lower voice is silent at the
                    # same moment (a hidden rest of the same length): then it is one shared rest, mid-staff.
                    shared = any(o is not voice and any(e['rest'] and e['hidden'] and e['t'] == ev['t'] and
                                                        e['dur'] == ev['dur'] for e in o) for o in bar['voices'])
                    centre = 6 if (bar['two'] and ev['kind'] == 'u' and not shared) else 0
                    if ev['n'] == 4:
                        body.append(quarter_rest(x, Y(centre)))
                    elif ev['n'] == 8:
                        body.append(eighth_rest(x, Y(centre)))
                    else:
                        full = ev['dur'] == barlen
                        xc = (X0 + i * bw + bw / 2) if full else x   # a half rest sits on its first beat
                        if ev['n'] == 2:
                            body.append(f'<rect x="{f2(xc - 0.68 * S)}" y="{f2(Y(centre) - 0.5 * S)}" '
                                        f'width="{f2(1.36 * S)}" height="{f2(0.5 * S)}"/>')
                        else:
                            body.append(f'<rect x="{f2(xc - 0.68 * S)}" y="{f2(Y(centre + 2))}" '
                                        f'width="{f2(1.36 * S)}" height="{f2(0.5 * S)}"/>')
                        if centre:
                            ly = Y(centre) if ev['n'] == 2 else Y(centre + 2)
                            body.append(f'<path d="M{f2(xc - 1.1 * S)},{f2(ly)}H{f2(xc + 1.1 * S)}" '
                                        f'stroke="#000" stroke-width="{STAFF_W}"/>')
                    if centre:
                        hi = max(hi, centre + 3.4)
                    continue
                poss = [INSTR[k]['pos'] for k in ev['notes']]
                top, bot = max(poss), min(poss)
                up = ev['up']
                for k in ev['notes']:
                    ins = INSTR[k]
                    if k == 'c':
                        body.append(f'<path d="M{f2(x - 1.05 * S)},{f2(Y(6))}H{f2(x + 1.05 * S)}" '
                                    f'stroke="#000" stroke-width="{STAFF_W * 1.2}"/>')
                    body.append(notehead(x, Y(ins['pos']), ins['head']))
                    if ev['dot']:
                        dp = ins['pos'] + (1 if ins['pos'] % 2 == 0 else 0)
                        body.append(f'<circle cx="{f2(x + 1.15 * S)}" cy="{f2(Y(dp))}" r="{f2(0.2 * S)}"/>')
                if ev['n'] >= 4:
                    pair = beamed.get(id(ev))
                    if pair:
                        allp = [INSTR[k]['pos'] for e in pair for k in e['notes']]
                        tip = max(allp) + STEM_LEN if up else min(allp) - STEM_LEN
                    else:
                        tip = top + STEM_LEN if up else bot - STEM_LEN
                    heads = {INSTR[k]['head'] for k in ev['notes']}
                    hw = 0.5 * S if heads == {'x'} else 0.62 * S
                    sx = x + hw - STEM_W / 2 if up else x - hw + STEM_W / 2
                    anchor = bot if up else top
                    ah = INSTR[[k for k in ev['notes'] if INSTR[k]['pos'] == anchor][0]]['head']
                    off = (0.5 * S if ah == 'x' else 0.15 * S) * (-1 if up else 1)
                    body.append(f'<path d="M{f2(sx)},{f2(Y(anchor) + off)}V{f2(Y(tip))}" stroke="#000" '
                                f'stroke-width="{STEM_W}"/>')
                    if up:
                        hi = max(hi, tip)
                        lo = min(lo, bot - 1)
                    else:
                        lo = min(lo, tip)
                        hi = max(hi, top + 1)
                    if pair and pair[0] is ev:
                        x2 = X(i, pair[1]['t'])
                        sx2 = x2 + hw - STEM_W / 2 if up else x2 - hw + STEM_W / 2
                        by = Y(tip)
                        h = 0.5 * S if up else -0.5 * S
                        body.append(f'<path d="M{f2(sx - STEM_W / 2)},{f2(by)}H{f2(sx2 + STEM_W / 2)}'
                                    f'V{f2(by + h)}H{f2(sx - STEM_W / 2)}Z"/>')
                    elif ev['n'] == 8 and not pair:
                        body.append(flag(sx + STEM_W / 2 - 0.05, Y(tip), up))
                if ev['accent']:
                    any_accent = True
            if tag:
                body.append(('end',))

    # rows above the staff
    acc_pos = hi + 1.9
    if any_accent:
        for i, bar in enumerate(bars):
            for voice in bar['voices']:
                for ev in voice:
                    if ev['accent']:
                        x, y = X(i, ev['t']), Y(acc_pos)
                        body.append(f'<path d="M{f2(x - 1.25)},{f2(y - 0.8)}L{f2(x + 1.25)},{f2(y)}'
                                    f'L{f2(x - 1.25)},{f2(y + 0.8)}" fill="none" stroke="#000" '
                                    f'stroke-width="0.3" stroke-linejoin="miter"/>')
        hi = acc_pos + 1.3
    top_y = Y(hi) - 0.8
    if any(bar.get('sticks') for bar in bars):
        base = top_y - 0.6
        for i, bar in enumerate(bars):
            notes = [e for e in (bar['voices'][0] if bar['voices'] else []) if not e['rest']]
            toks = bar.get('sticks') or []
            if toks and len(toks) != len(notes):
                raise NotationError(f"{labels} bar {bar['index'] + 1}: {len(toks)} stickings for {len(notes)} notes")
            for e, tk in zip(notes, toks):
                if tk != '.':
                    body.append(text(X(i, e['t']), base, tk, 'st'))
        top_y = base - 3.0
    if opts.get('barlabels'):
        base = top_y - 0.4
        for i, bar in enumerate(bars):
            body.append(text(X0 + i * bw + 1.2, base, bar['index'] + 1, 'bl', 'start'))
        top_y = base - 2.6
    for mk in opts.get('marks', []):
        if mk.get('where') == 'above' and mk['bar'] in [b['index'] for b in bars]:
            i = [b['index'] for b in bars].index(mk['bar'])
            base = top_y - 0.5
            body.append(text(X(i, F(mk.get('beat', 0))) - 1.4, base, mk['text'], mk.get('cls', 'mk'), 'start'))
    if any(mk.get('where') == 'above' and mk['bar'] in [b['index'] for b in bars] for mk in opts.get('marks', [])):
        top_y -= 3.4

    # rows below the staff
    bot_y = Y(lo) + 0.7
    counts = opts.get('counts')
    if counts:
        base = bot_y + 3.0
        for i, bar in enumerate(bars):
            if bar['special'] == '%':
                continue
            offs = set()
            for voice in bar['voices']:
                for ev in voice:
                    if not ev['rest'] and ev['t'].denominator == 2:
                        offs.add(ev['t'])
            for b in range(time[0]):
                t = F(b * 4, time[1])
                body.append(text(X(i, t), base, b + 1, 'ct'))
                if counts == 'all' or (t + F(1, 2)) in offs:
                    body.append(text(X(i, t + F(1, 2)), base, '&', 'ct amp'))
        bot_y = base + 0.9
    if any(bar.get('under') for bar in bars):
        base = bot_y + 3.0
        for i, bar in enumerate(bars):
            notes = [e for e in (bar['voices'][0] if bar['voices'] else []) if not e['rest']]
            toks = bar.get('under') or []
            if toks and len(toks) != len(notes):
                raise NotationError(f"{labels} bar {bar['index'] + 1}: {len(toks)} syllables for {len(notes)} notes")
            for e, tk in zip(notes, toks):
                if tk != '.':
                    body.append(text(X(i, e['t']), base, tk.replace('~', ' '), 'ud'))
        bot_y = base + 0.9
    idx = [b['index'] for b in bars]
    below = [mk for mk in opts.get('marks', []) if mk.get('where', 'below') == 'below']
    drew = False
    for mk in below:
        base = bot_y + 3.2
        if 'hairpin' in mk:
            (b1, t1), (b2, t2) = mk['from'], mk['to']
            if not (b1 in idx and b2 in idx) and b1 <= idx[-1] and b2 >= idx[0]:
                # one piece of a hairpin that runs over several lines
                bl = float(barlen)
                ga, gb = b1 + t1 / bl, b2 + t2 / bl
                sa, sb = max(ga, idx[0]), min(gb, idx[-1] + 0.94)
                def at(g):
                    b = min(int(g), idx[-1])
                    return X(idx.index(b), F(g - b) * barlen)
                def gape(g):
                    k = (g - ga) / (gb - ga)
                    return 1.4 * (k if mk['hairpin'] == '<' else 1 - k)
                xa, xb, wa, wb, ym = at(sa), at(sb), gape(sa), gape(sb), base - 1.1
                body.append(f'<path d="M{f2(xa)},{f2(ym - wa)}L{f2(xb)},{f2(ym - wb)}M{f2(xa)},{f2(ym + wa)}'
                            f'L{f2(xb)},{f2(ym + wb)}" fill="none" stroke="#000" stroke-width="0.26"/>')
                drew = True
            if b1 in idx and b2 in idx:
                xa, xb = X(idx.index(b1), F(t1)), X(idx.index(b2), F(t2))
                ym = base - 1.1
                if mk['hairpin'] == '<':
                    d = f'M{f2(xb)},{f2(ym - 1.4)}L{f2(xa)},{f2(ym)}L{f2(xb)},{f2(ym + 1.4)}'
                else:
                    d = f'M{f2(xa)},{f2(ym - 1.4)}L{f2(xb)},{f2(ym)}L{f2(xa)},{f2(ym + 1.4)}'
                body.append(f'<path d="{d}" fill="none" stroke="#000" stroke-width="0.26"/>')
                drew = True
        elif mk['bar'] in idx:
            centred = mk.get('cls') == 'mk'
            body.append(text(X(idx.index(mk['bar']), F(mk.get('beat', 0))) - (0 if centred else 1.4), base,
                             mk['text'], mk.get('cls', 'dy'), 'middle' if centred else 'start'))
            drew = True
    if drew:
        bot_y += 4.2

    # staff, clef, time signature, barlines
    x_end = X0 + n * bw
    line_end = X0 + slots * bw if opts.get('full_staff') else x_end
    for p in (-4, -2, 0, 2, 4):
        out.append(f'<path d="M0,{f2(Y(p))}H{f2(line_end)}" stroke="#000" stroke-width="{STAFF_W}"/>')
    out.append(f'<rect x="1.6" y="{f2(Y(2))}" width="0.9" height="{f2(2 * S)}"/>'
               f'<rect x="3.3" y="{f2(Y(2))}" width="0.9" height="{f2(2 * S)}"/>')
    if first and not opts.get('notime'):
        out.append(text(8.2, Y(0) - 0.12, time[0], 'ts'))
        out.append(text(8.2, Y(-4) - 0.12, time[1], 'ts'))
    out.append(f'<path d="M{BAR_W / 2},{f2(Y(4))}V{f2(Y(-4))}" stroke="#000" stroke-width="{BAR_W}"/>')
    rep = opts.get('repeat') and opts.get('is_first_system')
    if rep:
        out.append(f'<rect x="{f2(X0 - 0.2)}" y="{f2(Y(4))}" width="0.8" height="{f2(4 * S)}"/>'
                   f'<path d="M{f2(X0 + 1.2)},{f2(Y(4))}V{f2(Y(-4))}" stroke="#000" stroke-width="{BAR_W}"/>'
                   f'<circle cx="{f2(X0 + 2.0)}" cy="{f2(Y(1))}" r="0.36"/>'
                   f'<circle cx="{f2(X0 + 2.0)}" cy="{f2(Y(-1))}" r="0.36"/>')
    for i in range(1, n):
        x = X0 + i * bw
        out.append(f'<path d="M{f2(x)},{f2(Y(4))}V{f2(Y(-4))}" stroke="#000" stroke-width="{BAR_W}"/>')
    last = opts.get('is_last_system')
    if last and opts.get('repeat'):
        out.append(f'<rect x="{f2(x_end - 0.6)}" y="{f2(Y(4))}" width="0.8" height="{f2(4 * S)}"/>'
                   f'<path d="M{f2(x_end - 1.2)},{f2(Y(4))}V{f2(Y(-4))}" stroke="#000" stroke-width="{BAR_W}"/>'
                   f'<circle cx="{f2(x_end - 2.0)}" cy="{f2(Y(1))}" r="0.36"/>'
                   f'<circle cx="{f2(x_end - 2.0)}" cy="{f2(Y(-1))}" r="0.36"/>')
    elif last and opts.get('final', True):
        out.append(f'<rect x="{f2(x_end - 0.6)}" y="{f2(Y(4))}" width="0.8" height="{f2(4 * S)}"/>'
                   f'<path d="M{f2(x_end - 1.3)},{f2(Y(4))}V{f2(Y(-4))}" stroke="#000" stroke-width="{BAR_W}"/>')
    else:
        out.append(f'<path d="M{f2(x_end)},{f2(Y(4))}V{f2(Y(-4))}" stroke="#000" stroke-width="{BAR_W}"/>')

    height = bot_y - top_y
    if tag:
        flat, is_open = [], False
        for item in body:
            if isinstance(item, tuple):
                if is_open:
                    flat.append('</g>')
                is_open = item[0] == 'ev'
                if is_open:
                    flat.append(f'<g class="ev" data-b="{item[1]}" data-t="{f2(float(item[2]["t"]))}">')
            else:
                flat.append(item)
        body = flat + (['</g>'] if is_open else [])
    if 'meta' in opts:
        opts['meta'].append(dict(
            bars=[dict(index=b['index'], x0=round(X(i, F(0)), 2), x1=round(X(i, barlen), 2))
                  for i, b in enumerate(bars)],
            top=round(top_y, 2), height=round(height, 2), width=width,
            staff=[round(Y(4), 2), round(Y(-4), 2)]))
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" class="music" width="{f2(width)}mm" '
           f'height="{f2(height)}mm" viewBox="0 {f2(top_y)} {f2(width)} {f2(height)}">'
           + ''.join(out) + ''.join(body) + '</svg>')
    return svg


def render(bars_text, time=(4, 4), width=180.0, per_line=4, sticks=None, under=None, where='?', **opts):
    """Return a list of SVG strings, one per system."""
    bars = parse_bars(bars_text, time, where)
    st, un = split_tokens(sticks, len(bars)), split_tokens(under, len(bars))
    for i, bar in enumerate(bars):
        bar.update(index=i, sticks=st[i], under=un[i])
        bar.setdefault('two', False)
    systems = [bars[i:i + per_line] for i in range(0, len(bars), per_line)]
    svgs = []
    for si, sysbars in enumerate(systems):
        o = dict(opts, slots=per_line, is_first_system=si == 0, is_last_system=si == len(systems) - 1)
        svgs.append(render_system(sysbars, time, width, si == 0, o, where))
    return svgs


def scan(bars_text, time=(4, 4)):
    """Facts about a passage, for the level lint."""
    bars = parse_bars(bars_text, time)
    info = dict(instruments=set(), durations=set(), accents=False, dotted=False, max_together=0, special=False)
    for bar in bars:
        if bar['special']:
            info['special'] = True
            continue
        together = {}
        for voice in bar['voices']:
            for ev in voice:
                if ev['rest']:
                    if not ev['hidden']:
                        info['durations'].add(('rest', ev['n']))
                    continue
                info['instruments'].update(ev['notes'])
                info['durations'].add(('note', ev['n']))
                info['accents'] |= ev['accent']
                info['dotted'] |= ev['dot']
                together.setdefault(ev['t'], set()).update(ev['notes'])
        if together:
            info['max_together'] = max(info['max_together'], max(len(v) for v in together.values()))
    return info
