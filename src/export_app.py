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


def walk(items):
    for item in items:
        kind = item.get('kind', 'ex')
        if kind == 'group':
            yield from walk(item['items'])
        else:
            yield item


def main():
    sections = []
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
            elif kind == 'html':
                sec['items'].append(dict(kind='html', html=item['html']))
        sections.append(sec)
    # The cover's lines, one a day, in the book's own words (page 2).
    manifesto = ['Is anyone born with rhythm? I doubt it.',
                 'Drummers learn it by counting, and by coming back tomorrow to count again.',
                 'Playing slowly is nothing to be shy of; it’s where steadiness gets built.',
                 'Think of the click as a finger keeping your place on the page.',
                 'Loud comes easily. Even takes longer, and it’s what people dance to.',
                 'Your heroes once sat where you’re sitting, playing simple things rather badly.']
    # When the PDFs were made, as the book build recorded it; this moment if they have not been built.
    built = ROOT / 'out' / 'edition.json'
    made = json.loads(built.read_text())['made'] if built.exists() else editions.made()
    edition = dict(number=editions.CURRENT['number'], name=editions.name(), made=made,
                   history=[dict(number=e['number'], name=editions.name(e), date=editions.long_date(e['date']),
                                 what=e['what']) for e in reversed(editions.EDITIONS)])
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(dict(sections=sections, manifesto=manifesto, edition=edition), ensure_ascii=False, separators=(',', ':')))
    n = sum(1 for s in sections for i in s['items'] if i['kind'] == 'ex')
    print(f'wrote {OUT.relative_to(ROOT)}: {len(sections)} sections, {n} exercises, {OUT.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
