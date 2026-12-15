#!/usr/bin/env python3
"""Build the drum practice booklet: content.py -> HTML -> print-ready PDF (via headless Chrome).

    python3 src/build.py            # builds every format in FORMATS
    python3 src/build.py A4         # builds one
"""
import json
import random
import pathlib
import re
import subprocess
import sys

import content
import editions
import watercolour
import engrave

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'out'
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

# name: (trim width mm, trim height mm, bleed mm per side) -- Vistaprint stapled-booklet specs
FORMATS = {
    'A4': (210.0, 297.0, 3.0),            # UK / IE / AU: document 216 x 303 mm
    'Letter': (215.9, 279.4, 3.175),      # US / India: document 8.75 x 11.25 in
}
MARGIN_INNER, MARGIN_OUTER = 17.0, 13.0


def lint(ex, part):
    info = engrave.scan(part['bars'], part.get('time', (4, 4)))
    level = ex['level']
    problems = []
    if level <= 2:
        if not info['instruments'] <= set('shb'):
            problems.append(f"uses {sorted(info['instruments'] - set('shb'))}")
        if not info['durations'] <= {('note', 4), ('rest', 4), ('rest', 2)}:
            problems.append('uses durations beyond quarter notes and quarter/half rests')
        if info['accents'] or info['dotted'] or info['special'] or part.get('marks'):
            problems.append('uses accents, dots, dynamics or improvised bars')
        if part.get('time', (4, 4)) != (4, 4):
            problems.append('is not in 4/4')
        if info['max_together'] > (2 if level == 1 else 3):
            problems.append(f"has {info['max_together']} limbs landing together")
    if problems:
        raise SystemExit(f"LEVEL LINT {ex['id']} (level {level}): " + '; '.join(problems))


def render_ex(ex, width):
    parts = ex.get('parts') or [ex]
    svgs = []
    for part in parts:
        lint(ex, part)
        opts = {k: part[k] for k in ('counts', 'barlabels', 'repeat', 'marks', 'final', 'notime') if k in part}
        svgs += engrave.render(part['bars'], time=part.get('time', (4, 4)), width=width,
                               per_line=part.get('per_line', 4), sticks=part.get('sticks'),
                               under=part.get('under'), where=ex['id'], **opts)
    h = ['<div class="ex">', '<div class="exhead">',
         f'<span class="id">{ex["id"]}</span><span class="ttl">{ex["title"]}</span>']
    if ex.get('when'):
        h.append(f'<span class="when">{ex["when"]}</span>')
    h.append(f'<span class="lv l{ex["level"]}"><i></i><i></i><i></i></span>')
    tempos = ex.get('tempos', content.TEMPOS[ex['level']])
    if tempos:
        h.append('<span class="bpm">' + ''.join(f'<span>{t}</span>' for t in tempos) + '</span>')
    h.append('</div>')
    if ex.get('hist'):
        h.append(f'<p class="hist">{ex["hist"]}</p>')
    if ex.get('note'):
        h.append(f'<p class="note">{ex["note"]}</p>')
    h += svgs
    if ex.get('change'):
        h.append(f'<p class="change"><b>Twist</b> {ex["change"]}</p>')
    h.append('</div>')
    return ''.join(h)


def render_item(item, width):
    kind = item.get('kind', 'ex')
    if kind == 'ex':
        return render_ex(item, width)
    if kind == 'html':
        return item['html']
    if kind == 'group':
        return '<div class="group">' + ''.join(render_item(i, width) for i in item['items']) + '</div>'
    if kind == 'music':                       # bare notation, no heading
        opts = {k: item[k] for k in ('counts', 'marks', 'final', 'notime', 'repeat') if k in item}
        return ''.join(engrave.render(item['bars'], time=item.get('time', (4, 4)), width=width,
                                      per_line=item.get('per_line', 4), sticks=item.get('sticks'),
                                      under=item.get('under'), where='key', **opts))
    if kind == 'staves':                      # empty staves to write on
        blank = engrave.render(' | '.join(['_1'] * 4), width=width, where='blank', final=False, notime=True)[0]
        return '<div class="blank">' + blank * item['n'] + '</div>'
    raise SystemExit(f'unknown item kind {kind}')


# Washes for the colour pages, in a 100 x 140 box stretched to the page: (x, y, r, colour, opacity).
WASHES = {
    'purple': [(18, 30, 42, content.PLUM, 0.34), (88, 96, 48, content.PLUM, 0.28), (70, 18, 22, content.CORAL, 0.06),
               (20, 118, 30, content.YELLOW, 0.035)],
    'yellow': [(80, 24, 40, '#ffffff', 0.22), (12, 110, 44, content.CORAL, 0.09), (60, 70, 26, content.CORAL, 0.05)],
    'coral': [(22, 26, 46, content.YELLOW, 0.15), (86, 112, 40, content.PLUM, 0.10), (70, 60, 24, '#ffffff', 0.08)],
}


def paper(kind, number):
    """Under a colour page: a wash of paint, and the grain of the paper it was laid on."""
    base = next((k for k in WASHES if k in kind.split()), None)
    if base is None:
        return ''
    rnd = random.Random(number)
    strokes = [(x + rnd.uniform(-6, 6), y + rnd.uniform(-6, 6), r, c, o) for x, y, r, c, o in WASHES[base]]
    return watercolour.wash(100, 140, strokes, seed=number) + '<div class="grain"></div>'


def render_page(page, number, width):
    side = 'odd' if number % 2 else 'even'
    if page.get('full'):                      # full-bleed colour page, free layout
        return (f'<section class="sheet full {page["full"]} {side}" data-page="{number}">'
                f'{paper(page["full"], number)}{page["html"]}</section>')
    body = ''.join(render_item(i, width) for i in page['items'])
    emblem = ''
    if page.get('prop'):
        # The instrument the page is about, cut out of the painted kit, standing beside its title.
        name, h = page['prop']
        src = '../src/assets/kit-painted.png' if name == 'kit' else f'../src/assets/props/{name}.png'
        emblem = f'<div class="emblem"><img src="{src}" style="height:{h}mm" alt=""></div>'
    stack = ' stack' if page.get('stack') else ''
    # The title stands alone: no small label above it.
    head = (f'<header class="ph{stack}"><div class="left">{emblem}'
            f'<h1>{page["title"]}</h1></div><p class="intro">{page.get("intro", "")}</p>'
            f'<div class="pn"><svg viewBox="0 0 20 20">{watercolour.drop(10, 10, 9, content.YELLOW, seed=number)}</svg>'
            f'<span>{number}</span></div></header>')
    style = f' style="{page["style"]}"' if page.get('style') else ''
    pack = ' pack' if page.get('pack') else ''
    # A quiet line in the bottom margin pointing at the companion app.
    app = (f'<div class="app">{page["app"]} <i>·</i> {content.SITE}</div>' if page.get('app') else '')
    return (f'<section class="sheet {side}" data-page="{number}"{style}>'
            f'{head}<div class="body{pack}">{body}</div>{app}</section>')


CHECK_JS = """<script>
addEventListener('load', () => {
  const mm = v => (v * 25.4 / 96).toFixed(1);
  document.querySelectorAll('.sheet').forEach(s => {
    const body = s.querySelector('.body');
    if (!body) return;
    const kids = [...body.children];
    const gap = parseFloat(getComputedStyle(body).rowGap) || 0;
    let used = gap * Math.max(0, kids.length - 1);
    kids.forEach(k => { const cs = getComputedStyle(k);
      used += k.getBoundingClientRect().height + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom); });
    const slack = body.getBoundingClientRect().height - used;
    s.setAttribute('data-slack', mm(slack));
    if (slack < -0.5) s.setAttribute('data-over', mm(-slack));
  });
});
</script>"""


def build(fmt):
    tw, th, bleed = FORMATS[fmt]
    width = round(tw - MARGIN_INNER - MARGIN_OUTER, 2)
    pages = content.pages(fmt)
    if len(pages) % 4:
        raise SystemExit(f'{len(pages)} pages: a stapled booklet needs a multiple of 4')
    css = (ROOT / 'src' / 'style.css').read_text()
    geo = (f'@page {{ size: {tw + 2 * bleed}mm {th + 2 * bleed}mm; margin: 0; }}\n'
           f':root {{ --pw: {tw + 2 * bleed}mm; --ph: {th + 2 * bleed}mm; --bleed: {bleed}mm; }}\n')
    body = ''.join(render_page(p, i + 1, width) for i, p in enumerate(pages))
    html = (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>{content.TITLE} ({editions.name()})</title>'
            f'<style>{geo}{css}</style></head><body>{body}{CHECK_JS}</body></html>')
    OUT.mkdir(exist_ok=True)
    hp = OUT / f'booklet-{fmt}.html'
    hp.write_text(html)

    dom = subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--virtual-time-budget=3000',
                          '--dump-dom', hp.as_uri()], capture_output=True, text=True, timeout=120).stdout
    slack = re.findall(r'data-page="(\d+)"[^>]*?data-slack="(-?[\d.]+)"', dom)
    over = re.findall(r'data-page="(\d+)"[^>]*?data-over="([\d.]+)"', dom)
    print(f'[{fmt}] spare mm per page: ' + ' '.join(f'{p}:{s}' for p, s in slack))
    if over:
        print(f'[{fmt}] OVERFLOW on pages: ' + ', '.join(f'{p} (+{mm} mm)' for p, mm in over))

    pdf = OUT / f'hit-things-on-time-{fmt}.pdf'
    subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--no-pdf-header-footer',
                    f'--print-to-pdf={pdf}', hp.as_uri()], capture_output=True, text=True, timeout=180)
    print(f'[{fmt}] wrote {pdf.relative_to(ROOT)}')
    # The finished PDF must have exactly the pages planned: a stray break would wreck the stapling.
    info = subprocess.run(['pdfinfo', str(pdf)], capture_output=True, text=True).stdout
    got = re.search(r'Pages:\s+(\d+)', info)
    if got and int(got.group(1)) != len(pages):
        print(f'[{fmt}] PAGE COUNT: planned {len(pages)}, the PDF has {got.group(1)}')
        return False
    if not got:
        print(f'[{fmt}] pdfinfo not found: page count not checked')
    return not over


if __name__ == '__main__':
    wanted = sys.argv[1:] or list(FORMATS)
    ok = all([build(f) for f in wanted])
    # The app shows which edition its PDFs are, and when they were made.
    (OUT / 'edition.json').write_text(json.dumps(dict(number=editions.CURRENT['number'], made=editions.made())) + '\n')
    sys.exit(0 if ok else 1)
