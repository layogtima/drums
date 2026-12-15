#!/usr/bin/env python3
"""Export the booklet's exercises, and the app-only pieces in songs.py, for the practice app:
content.py + songs.py -> app/src/book.json.

Each exercise carries its notation as phone-width SVG systems (two bars a line, every note
wrapped in <g class="ev" data-b data-t>) and the same music as timed events for the
metronome, the demo playback and the listener.

    python3 src/export_app.py
"""
import json
import pathlib
import re

import content
import editions
import engrave
import songs

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'app' / 'src' / 'book.json'
WIDTH, PER_LINE = 100.0, 2
PARTS = (('Warm-up', 'warm'), ('Drills', 'drill'), ('Go wild', 'wild'), ('Show off', 'show'), ('The lab', 'lab'))


def events(part):
    time = part.get('time', (4, 4))
    out, prev = [], []
    for bar in engrave.parse_bars(part['bars'], time, 'export'):
        if bar['special'] == '%':
            evs = [dict(e) for e in prev]
        elif bar['special'] == '?':
            evs = []
        else:
            evs = []
            for v, voice in enumerate(bar['voices']):
                for ev in voice:
                    if ev['rest']:
                        continue
                    e = dict(t=round(float(ev['t']), 4), d=round(float(ev['dur']), 4), n=''.join(ev['notes']), v=v)
                    if ev['accent']:
                        e['a'] = 1
                    evs.append(e)
            evs.sort(key=lambda e: (e['t'], e['v']))
            prev = evs
        out.append(dict(len=time[0] * 4 / time[1], free=bar['special'] == '?', events=evs))
    return out


def systems(ex, part):
    opts = {k: part[k] for k in ('counts', 'barlabels', 'repeat', 'marks', 'final', 'notime') if k in part}
    meta = []
    svgs = engrave.render(part['bars'], time=part.get('time', (4, 4)), width=WIDTH, per_line=PER_LINE,
                          sticks=part.get('sticks'), under=part.get('under'), where=ex['id'],
                          tag=True, meta=meta, **opts)
    out = []
    for svg, m in zip(svgs, meta):
        svg = svg.replace('#000', 'currentColor')
        svg = re.sub(r' width="[\d.]+mm" height="[\d.]+mm"', '', svg, count=1)
        out.append(dict(svg=svg, **m))
    return out


def exercise(ex):
    parts = ex.get('parts') or [ex]
    out = dict(id=ex['id'], title=ex['title'], level=ex['level'],
               tempos=list(ex.get('tempos', content.TEMPOS[ex['level']])), parts=[])
    for key, name in (('when', 'when'), ('note', 'note'), ('hist', 'hist'), ('change', 'twist')):
        if ex.get(key):
            out[name] = ex[key]
    for part in parts:
        out['parts'].append(dict(time=list(part.get('time', (4, 4))), bars=events(part), systems=systems(ex, part)))
    return out


# ── endless mode ─────────────────────────────────────────────────────────────
# Every distinct 4/4 bar in the book, engraved alone, so the app can join any two into a
# line. Each is drawn at width EW with its clef; a bar that follows another on the same
# line is cropped from ECROP, after the clef, and laid on top of the first one's barline.

ENDLESS = ROOT / 'app' / 'src' / 'endless.json'
ECROP = 8.5
EW = (100.4 + ECROP) / 2


def kind_of(evs, free):
    if free:
        return 'free'
    letters = set(''.join(e['n'] for e in evs))
    onsets = sorted({e['t'] for e in evs})
    keeps_time = bool(letters & {'h', 'r'})
    snares = len({e['t'] for e in evs if 's' in e['n']})
    if not keeps_time and (letters & {'t', 'f'} or snares >= 5):
        return 'fill'
    if keeps_time and 'b' in letters and letters & {'s', 'k'}:
        return 'groove'
    if len(onsets) <= 3:
        return 'sparse'
    return 'other'


def endless(raw):
    seen, out = {}, []
    for part_id, ex in raw:
        for part in ex.get('parts') or [ex]:
            if tuple(part.get('time', (4, 4))) != (4, 4):
                continue
            prev = None
            for text in part['bars'].split('|'):
                text = ' '.join(text.split())
                if text == '%':
                    text = prev
                if not text:
                    continue
                prev = text
                if text in seen:
                    item = seen[text]
                    item['level'] = min(item['level'], ex['level'])
                    if part_id == 'show':
                        item['from'] = 'show'
                    continue
                bar = events(dict(bars=text))[0]
                meta = []
                svg = engrave.render(text, time=(4, 4), width=EW, per_line=1, where=f'endless {ex["id"]}',
                                     tag=True, meta=meta, final=False)[0]
                svg = svg.replace('#000', 'currentColor')
                inner = svg[svg.index('>') + 1:svg.rindex('</svg>')]
                m = meta[0]
                item = dict(svg=inner, top=m['top'], height=m['height'], bar=bar,
                            kind=kind_of(bar['events'], bar['free']),
                            crash=any(e['t'] == 0 and 'c' in e['n'] for e in bar['events']),
                            level=ex['level'], dense=len({e['t'] for e in bar['events']}),
                            **{'from': part_id})
                seen[text] = item
                out.append(item)
                if not ENDLESS_META:
                    ENDLESS_META.update(x0=m['bars'][0]['x0'], x1=m['bars'][0]['x1'], staff=m['staff'])
    ENDLESS.write_text(json.dumps(dict(w=EW, crop=ECROP, **ENDLESS_META, bars=out), ensure_ascii=False,
                                  separators=(',', ':')))
    kinds = {}
    for item in out:
        kinds[item['kind']] = kinds.get(item['kind'], 0) + 1
    print(f'wrote {ENDLESS.relative_to(ROOT)}: {len(out)} bars {kinds}, {ENDLESS.stat().st_size // 1024} KB')


ENDLESS_META = {}


def walk(items):
    for item in items:
        kind = item.get('kind', 'ex')
        if kind == 'group':
            yield from walk(item['items'])
        else:
            yield item


def main():
    sections, raw = [], []
    # The booklet's pages, with the app's own show-off pieces slipped in after Go wild.
    pages = [p for p in content.pages('A4') if 'items' in p]
    last_wild = max(i for i, p in enumerate(pages) if p['tag'].startswith('Go wild'))
    pages[last_wild + 1:last_wild + 1] = songs.pages()
    for page in pages:
        part = next((p for prefix, p in PARTS if page['tag'].startswith(prefix)), None)
        if not part:
            continue
        sec = dict(part=part, tag=page['tag'], title=page['title'], intro=page.get('intro', ''), items=[])
        for item in walk(page['items']):
            kind = item.get('kind', 'ex')
            if kind == 'ex':
                sec['items'].append(dict(kind='ex', **exercise(item)))
                raw.append((part, item))
            elif kind == 'html':
                sec['items'].append(dict(kind='html', html=item['html']))
        sections.append(sec)
    # When the PDFs were made, as the book build recorded it; this moment if they have not been built.
    built = ROOT / 'out' / 'edition.json'
    made = json.loads(built.read_text())['made'] if built.exists() else editions.made()
    edition = dict(number=editions.CURRENT['number'], name=editions.name(), made=made,
                   history=[dict(number=e['number'], name=editions.name(e), date=editions.long_date(e['date']),
                                 what=e['what']) for e in reversed(editions.EDITIONS)])
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(dict(sections=sections, edition=edition), ensure_ascii=False, separators=(',', ':')))
    endless(raw)
    n = sum(1 for s in sections for i in s['items'] if i['kind'] == 'ex')
    print(f'wrote {OUT.relative_to(ROOT)}: {len(sections)} sections, {n} exercises, {OUT.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
