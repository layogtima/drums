"""Everything printed in the booklet. Notation syntax is documented in engrave.py.

Levels: 1 = playable today (quarter notes, quarter/half rests, snare / hi-hat / bass, two limbs together)
        2 = next step (three limbs together)
        3 = stretch (eighth notes, toms, cymbals, accents, dynamics, odd metres, improvising)
"""
import qr

TITLE = 'Hit things. On time. A drum kit practice book'
TEMPOS = {1: (60, 70, 80, 90, 100), 2: (60, 70, 80, 90, 100), 3: (50, 60, 70, 80, 90)}
PURPLE, PLUM, CORAL, YELLOW = '#421454', '#802C62', '#FF5B42', '#FFD749'
SITE = 'drums.layogtima.com'
URL = f'https://{SITE}'
REPO = 'github.com/layogtima/drums'


def ex(id, title, level, bars=None, **kw):
    return dict(kind='ex', id=id, title=title, level=level, bars=bars, **kw)


def x4(bar):
    return ' | '.join([bar] * 4)


def over(top, *lows):
    return ' | '.join(f'{top} / {low}' for low in lows)


def html(s):
    return dict(kind='html', html=s)


def box(title, body):
    return html(f'<div class="box"><h3>{title}</h3>{body}</div>')


def grid(fill=None):
    fill = fill or {}
    steps = ['1', '&amp;', '2', '&amp;', '3', '&amp;', '4', '&amp;'] * 2
    cls = lambda i: ' b1' if i % 8 == 0 else ''
    rows = ['<tr class="steps"><th class="rl"></th>' + ''.join(f'<th>{s}</th>' for s in steps) + '</tr>']
    for name in ('HH', 'SN', 'BD', ''):
        on = fill.get(name, ())
        rows.append(f'<tr><td class="rl">{name}</td>' + ''.join(
            f'<td class="{("on" if i in on else "") + cls(i)}"></td>' for i in range(16)) + '</tr>')
    return '<table class="grid">' + ''.join(rows) + '</table>'


def dots(rows, r=20, step=48, numbers=False):
    """A beat drawn as circles: one row per voice, one column per beat."""
    w = 2 * r + step * (len(rows[0]) - 1)
    h = 2 * r + step * (len(rows) - 1) + (10 if numbers else 0)
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">']
    for j, row in enumerate(rows):
        for i, colour in enumerate(row):
            out.append(f'<circle cx="{r + step * i}" cy="{r + step * j}" r="{r}" fill="{colour}"/>')
    if numbers:
        for i in range(len(rows[0])):
            out.append(f'<text x="{r + step * i}" y="{h - 1}" text-anchor="middle" font-size="4.2" '
                       f'font-weight="700" fill="{PLUM}" font-family="Avenir Next, Helvetica, Arial">{i + 1}</text>')
    return ''.join(out) + '</svg>'


HATS4, HATS8 = 'h h h h', 'h8*8'
GRID16 = ['-2 -2', 'X - -2', '- X -2', '-2 X -', '-2 - X', 'X X -2', 'X - X -', 'X - - X',
          '- X X -', '- X - X', '-2 X X', 'X X X -', 'X X - X', 'X - X X', '- X X X', 'X X X X']
BEAT = 'h h h h / b s b s'
CRASH_BEAT = 'c h h h / b s b s'
CRASH_BEAT8 = 'c8 h8 h8*6 / b s b s'
BEAT8 = 'h8*8 / b s b s'
LV = '<span class="lv l{n}" style="vertical-align:-0.1mm"><i></i><i></i><i></i></span>'


def pages(fmt):
    short = fmt != 'A4'      # Letter is 18 mm shorter than A4
    P = []

    # ------------------------------------------------------------------ 1 front cover
    # The cover is the beat from D11: hi-hat on every beat, snare on 2 and 4, bass drum on 1 and 3.
    cover_beat = [[CORAL] * 4, [PLUM, YELLOW, PLUM, YELLOW], [CORAL, PLUM, CORAL, PLUM]]
    P.append(dict(full='purple cover', html=(
        f'<div class="dots">{dots(cover_beat, numbers=True)}</div>'
        '<div class="words"><div class="kicker">A drum kit practice book</div>'
        '<h1>Hit things.<br>On time.</h1>'
        '<div class="line">Warm up. Drill. Go wild. Experiment.</div></div>')))

    # ------------------------------------------------------------------ 2 inside front
    P.append(dict(full='yellow', html=(
        '<div class="pad"><div class="manifesto">'
        '<p>Nobody is born with rhythm.</p>'
        '<p class="dim">They count. They repeat. They show up tomorrow and do it again.</p>'
        '<p>Slow isn’t embarrassing. Slow is where it gets built.</p>'
        '<p class="dim">The click isn’t judging you. It’s holding your place.</p>'
        '<p>Loud is easy. Even is hard. Even wins.</p>'
        '<p class="dim">Every drummer you love once sat exactly here, playing exactly this, badly.</p>'
        '<p class="sm">Turn the page</p></div></div>')))

    # ------------------------------------------------------------------ 3 how it works
    P.append(dict(tag='How it works', title='Read this once.', style='font-size:10pt',
                  app='The app plays every line in this book',
                  intro='Then get on the stool.',
                  items=[
                      dict(kind='group', items=[
                      html('<div class="box"><h3>The kit, on paper</h3></div>'),
                      dict(kind='music', bars='b f s t h r c p', time=(8, 4), per_line=1, notime=True, final=False,
                           under='bass~drum floor~tom snare rack~tom hi-hat ride crash hi-hat~foot'),
                      dict(kind='music', bars='>s s >s s | k k k k | ? | %', notime=True, final=False,
                           marks=[dict(bar=0, where='above', text='ACCENT: LOUDER'),
                                  dict(bar=1, where='above', text='RIM CLICK'),
                                  dict(bar=2, where='above', text='YOUR BAR'),
                                  dict(bar=3, where='above', text='SAME AGAIN')]),
                      ]),
                      html('<div class="cols">'
                           '<div class="box"><h3>Thirty minutes</h3><div class="recipe">'
                           '<span class="min">5</span><span class="what">Warm up</span><span>Pages 4–5. Any three lines.</span>'
                           '<span class="min">12</span><span class="what">Drill</span><span>Pages 6–10. One page. Slowly.</span>'
                           '<span class="min">8</span><span class="what">Go wild</span><span>Pages 11–12. Play, don’t practise.</span>'
                           '<span class="min">5</span><span class="what">Experiment</span><span>Pages 13–15. One idea.</span>'
                           '</div></div>'
                           '<div class="box"><h3>Three rules</h3><ol>'
                           '<li><b>Click on.</b> Always.</li>'
                           '<li><b>Three clean runs</b> at one tempo. Circle the number. Move up.</li>'
                           '<li><b>Falls apart? Drop 10.</b> Slow and even beats fast and messy.</li>'
                           '</ol></div></div>'),
                      html('<div class="cols">'
                           '<div class="box"><h3>Clean means</h3><ul>'
                           '<li>On the click. Not near it.</li>'
                           '<li>Limbs that land together make <b>one</b> sound.</li>'
                           '<li>Every note the same volume, unless told otherwise.</li>'
                           '<li>Loose grip. Low shoulders. Breathing.</li>'
                           '<li>You could do it again right now.</li></ul></div>'
                           '<div class="box"><h3>Counting</h3>'
                           '<p>Quarter notes: <b>1 &nbsp;2 &nbsp;3 &nbsp;4</b>. One per click.</p>'
                           '<p>Eighth notes: <b>1 &amp; 2 &amp; 3 &amp; 4 &amp;</b>. Two per click.</p>'
                           '<p>Rests get counted too. The count never stops.</p>'
                           '<h3 style="margin-top:4mm">Hands and feet</h3>'
                           '<p><b>R</b> right, <b>L</b> left. No sticking printed? Right hand takes the cymbals, left '
                           'takes the snare. Or alternate, starting R.</p>'
                           '<p>Right foot: bass drum. Left foot: hi-hat, held shut.</p></div></div>'),
                      html('<div class="box"><h3>Three dots</h3><p>'
                           + LV.format(n=1) + ' &nbsp;playable today &nbsp;&nbsp;&nbsp; '
                           + LV.format(n=2) + ' &nbsp;next &nbsp;&nbsp;&nbsp; '
                           + LV.format(n=3) + ' &nbsp;a stretch. Give it weeks, not minutes.</p></div>'),
                      html('<p class="big">The cover is a drum beat.<br>You’ll be reading it by page 8.</p>'),
                  ]))

    # ------------------------------------------------------------------ 4 warm-up 1
    rl = x4('R L R L')
    P.append(dict(tag='Warm-up 1', title='Hands.', app='Hear this page',
                  intro='Snare or pad. Three stickings older than the drum kit itself. Every fill you will ever '
                        'play is made of them.',
                  items=[
                      ex('W1', 'Single strokes', 1, x4('s s s s'), sticks=rl, counts=True,
                         note='Same height. Same sound. Boring is the goal.'),
                      ex('W2', 'Singles, left hand leads', 1, x4('s s s s'), sticks=x4('L R L R'),
                         note='Nobody should hear which hand started.'),
                      ex('W3', 'Double strokes', 1, x4('s s s s'), sticks=x4('R R L L'),
                         note='The second note wants to be weaker. Don’t let it.'),
                      ex('W4', 'Paradiddle', 1, x4('s s s s'), sticks='R L R R | L R L L | R L R R | L R L L',
                         note='Say it: <i>pa-ra-did-dle</i>. Each bar starts on the other hand.'),
                      ex('W5', 'Four on a hand', 1, x4('s s s s'), sticks='R R R R | L L L L | R R R R | L L L L',
                         note='Let the stick bounce. The other hand does nothing, beautifully.'),
                      ex('W6', 'Sticking switch', 1, x4('s s s s'), sticks='R L R L | R R L L | R L R R | L R L L',
                         note='Three stickings, one sound. Nobody hears the join.'),
                      ex('W7', 'Moving accent', 3, '>s s s s | s >s s s | s s >s s | s s s >s', sticks=rl,
                         tempos=TEMPOS[1], note='&gt; means louder. Accents from 30 cm. Everything else from 5.'),
                      ex('W8', 'Loud bar, soft bar', 3, x4('s s s s'), sticks=rl, tempos=TEMPOS[1],
                         marks=[dict(bar=0, text='f'), dict(bar=1, text='p'), dict(bar=2, text='f'),
                                dict(bar=3, text='p')],
                         note='<b><i>f</i></b> loud, <b><i>p</i></b> soft. Soft is not slow.'),
                  ]))

    # ------------------------------------------------------------------ 5 warm-up 2
    P.append(dict(tag='Warm-up 2', title='Feet.',
                  intro='Your right foot has had this job since 1909, when William F. Ludwig patented a pedal that '
                        'worked. Your left got the hi-hat in the 1920s. Neither gets a day off.',
                  items=[
                      ex('W9', 'Bass drum pulse', 1, 'b b b b | b - b - | b b -2 | b - - b', counts=True,
                         note='Heel down, then heel up. Let the beater bounce off the head.'),
                      ex('W10', 'Hi-hat foot', 3, x4('- p - p'), counts=True, tempos=TEMPOS[1],
                         note='No sticks. Left foot shuts the hi-hat on 2 and 4. It should say “chick”.'),
                      ex('W11', 'Walking feet', 3, x4('b p b p'), tempos=TEMPOS[1],
                         note='Right, left, right, left. You’re walking. Count out loud.'),
                      ex('W12', 'Hands over feet', 1, over(HATS4, 'b b b b', 's s s s', 'b b b b', 's s s s'),
                         note='Two limbs, one sound. If you hear “ka-dunk”, slow down.'),
                      ex('W13', 'The stack', 2, over(HATS4, 'b b b b', 's s s s', 'sb sb sb sb', 'sb sb sb sb'),
                         note='Bars 3 and 4: three limbs, one sound.'),
                      ex('W14', 'Around the kit', 3, 's s s s | t t t t | f f f f | t t s s', sticks=rl,
                         tempos=TEMPOS[1], note='Snare, rack, floor, back. Look one beat ahead.'),
                      ex('W15', 'The swell', 3, x4('s s s s'), tempos=TEMPOS[1],
                         marks=[dict(bar=0, text='p'), dict(hairpin='<', **{'from': (0, 1), 'to': (3, 2.4)}),
                                dict(bar=3, beat=3, text='f')],
                         note='Whisper to roar across four bars. Then roar to whisper.'),
                  ]))

    # ------------------------------------------------------------------ 6 drills 1
    P.append(dict(tag='Drills 1', title='Silence counts.', app='Hear this page',
                  intro='A rest is a note you play in the air. The count never stops and neither do your hands, '
                        'which is why the stickings skip.',
                  items=[
                      ex('D1', 'The rest moves', 1, 's s s - | s s - s | s - s s | - s s s', counts=True,
                         sticks='R L R | R L L | R R L | L R L'),
                      ex('D2', 'Two rests', 1, 's - - s | - s s - | s - s - | - s - s', counts=True,
                         sticks='R L | L R | R R | L L'),
                      ex('D3', 'Half rests', 1, 's s -2 | -2 s s | b b -2 | -2 b b', counts=True,
                         note='The little block on the middle line is two beats of nothing. Count both.'),
                      ex('D4', 'Hi-hat and snare take turns', 1, 'h h h - | s s s - | h h - s | s - h h',
                         note='Use the rest to get there early.'),
                      ex('D5', 'No rest to hide in', 1, 'h h s s | h s h s | s s h h | s h s h',
                         sticks='R R L L | R L R L | L L R R | L R L R',
                         note='Right hand on the hi-hat. Left on the snare.'),
                      ex('D6', 'Three voices, one line', 1, 'b s h h | b b s - | h s b s | b - s h', counts=True),
                      ex('D7', 'Foot talks, hand answers', 1, 'b b h h | b h b h | b - h h | b b b h'),
                      ex('D8', 'The long count', 1, 's s s s | -2 -2 | b b b b | -2 -2', counts=True,
                         note='Count the empty bars out loud. Land on 1 like you meant it.'),
                  ]))

    # ------------------------------------------------------------------ 7 drills 2
    P.append(dict(tag='Drills 2', title='All sixteen.',
                  intro='The hi-hat holds steady. Underneath, the bass drum plays every bar that four beats '
                        'allow. There are sixteen. You are about to know all of them.',
                  items=[
                      ex('D9', 'The bass drum grid', 1, over(HATS4, *[g.replace('X', 'b') for g in GRID16]),
                         barlabels=True, final=False,
                         note='Loop each bar four times. Then all sixteen without stopping.'),
                      ex('D10', 'The snare grid', 1, over(HATS4, *[g.replace('X', 's') for g in GRID16]),
                         barlabels=True, final=False,
                         note='Same bars, left hand. Bar 10 is the <b>backbeat</b>. It runs the next page.'),
                      box('Too easy?',
                          '<div class="cols2"><ol><li>Count out loud.</li><li>Eyes shut.</li>'
                          '<li>Swap hands.</li><li>Hi-hat hand to the ride.</li>'
                          '<li>Whisper the hi-hat, shout the drum. Then flip it.</li></ol></div>'),
                  ]))

    # ------------------------------------------------------------------ 8 drills 3
    P.append(dict(tag='Drills 3', title='Two and four.',
                  intro='Hi-hat, snare, bass drum: a beat. The snare on 2 and 4 is the backbeat. Earl Palmer '
                        'leaned on it in New Orleans in 1949, and popular music has been leaning on it ever since.',
                  items=[
                      ex('D11', 'The beat', 2, x4(BEAT),
                         note='Bass on 1 and 3, snare on 2 and 4. Loop it until you can hold a conversation.'),
                      ex('D12', 'Four on the floor', 2, x4('h h h h / b sb b sb'),
                         note='Bass drum on every beat. Earl Young, Philadelphia, 1973. Disco.'),
                      ex('D13', 'Half-time', 2, over(HATS4, 'b - s -', 'b - s -', 'b b s -', 'b - s b'),
                         note='The snare moves to 3. Same tempo, twice the weight.'),
                      ex('D14', 'One drop', 2, over(HATS4, '-2 sb -', '-2 sb -', '-2 sb -', '-2 sb s'),
                         note='Reggae, by way of Carlton Barrett. Nothing on 1. Everything on 3.'),
                      ex('D15', 'Snare on all four', 2, x4('h h h h / sb s sb s'),
                         note='A classic Motown move. Lighter than a backbeat.'),
                      ex('D16', 'The bass drum moves', 2, over(HATS4, 'b s b s', 'b b - s', 'b s b s', '- s b s')),
                      ex('D17', 'Gear change', 2, over(HATS4, 'b s b s', 'b s b s', 'b - s -', 'b - s -'),
                         note='Two bars of beat, two of half-time. No bump at the join.'),
                  ]))

    # ------------------------------------------------------------------ 9 drills 4
    P.append(dict(tag='Drills 4', title='Twice as many.',
                  intro='An eighth note is half a beat. The click doesn’t move: you fit two notes into each one '
                        'and count “1 &amp; 2 &amp; 3 &amp; 4 &amp;”. Start at 50. Nobody is watching.',
                  items=[
                      ex('D18', 'Quarters, then eighths', 3, 's s s s | s8*8 | s s s s | s8*8', counts=True,
                         sticks='R L R L | R L R L R L R L | R L R L | R L R L R L R L'),
                      ex('D19', 'Mixing them', 3,
                         's s s8 s8 s | s8 s8 s s8 s8 s | s s8 s8 s s8 s8 | s8 s8 s8 s8 s s', counts=True,
                         sticks='R R R L R | R L R R L R | R R L R R L | R L R L R R',
                         note='Right hand takes the numbers. Left takes the &amp;s.'),
                      ex('D20', 'Slow hands, quick foot', 3,
                         over(HATS4, 'b s b8 b8 s', 'b8 b8 s b s', 'b s b8 b8 s', 'b8 b8 s b8 b8 s'), counts=True),
                      ex('D21', 'Eighth-note hi-hat', 3, f'{HATS8} | {HATS8} | {HATS8} / - s - s | {HATS8} / - s - s',
                         counts=True, note='Small strokes, all the same height. Then add the backbeat.'),
                      ex('D22', 'The eighth-note beat', 3, x4(BEAT8),
                         note='Possibly the most recorded bar of drums there is. Only the hi-hat changed.'),
                      ex('D23', 'Bass drum on the &amp;', 3,
                         over(HATS8, 'b s b8 b8 s', 'b8 b8 s b s', 'b s8 b8 b s', 'b8 b8 s b8 b8 s')),
                      ex('D24', 'Snare on the &amp;', 3,
                         over(HATS8, 'b s b s', 'b s b s8 s8', 'b s b s', 'b s8 s8 b s8 s8')),
                  ]))

    # ------------------------------------------------------------------ 10 drills 5
    g3 = f'{CRASH_BEAT} | {BEAT} | {BEAT} | '
    g8 = f'{CRASH_BEAT8} | {BEAT8} | {BEAT8} | '
    P.append(dict(tag='Drills 5', title='Leave. Come back.',
                  intro='A fill is a short walk away from the beat. Count through it. Land on 1 with crash and '
                        'bass drum together. The landing is the whole trick.',
                  items=[
                      ex('D25', 'Four on the snare', 3, g3 + 's s s s', sticks='| | | R L R L',
                         note='Three bars of beat, one of fill, back to the crash.'),
                      ex('D26', 'Down the toms', 3, g3 + 's t f f', sticks='| | | R L R L'),
                      ex('D27', 'Eighth-note fill', 3, g8 + 's8*8', sticks='| | | R L R L R L R L'),
                      ex('D28', 'Eighths down the toms', 3, g8 + 's8 s8 s8 s8 t8 t8 f8 f8',
                         sticks='| | | R L R L R L R L'),
                      ex('D29', 'Half-bar fill', 3, g3 + 'h h _2 / b s s8 s8 f8 f8',
                         note='The beat survives two beats of bar 4. The fill gets the rest.'),
                      ex('D30', 'Gallop', 3, g8 + 's8 s8 s t8 t8 f', sticks='| | | R L R R L R'),
                      ex('D31', 'Four fills to steal', 3,
                         's s8 s8 t f | s8 s8 t8 t8 f f | f8 f8 f8 f8 s s | s8 s8 t f8 f8 b', final=False,
                         note='Each bar is a fill. Steal them. Then write a fifth.'),
                  ]))

    # ------------------------------------------------------------------ 11 go wild 1
    P.append(dict(tag='Go wild 1', title='Start. Don’t stop.', app='Hear this page', pack=True, style='--gap:6mm',
                  intro='Two pieces. Learn four bars at a time, then play top to bottom, mistakes included. '
                        'Finishing is the skill.',
                  items=[
                      ex('G1', 'Parade Ground', 3,
                         '>s s s s | >s s >s s | s8 s8 s s8 s8 s | >s - >s - | '
                         '>s s8 s8 >s s8 s8 | s8 s8 s8 s8 >s - | >s s s8 s8 s | >s >s >s - | '
                         's s s s | s8 s8 s s8 s8 s | s s s8 s8 s8 s8 | s - -2 | '
                         's8*8 | >s s8 s8 >s s8 s8 | >s8 s8 >s8 s8 >s8 s8 >s8 s8 | >s >s >s -',
                         when='snare, 16 bars', tempos=(60, 70, 80, 90),
                         marks=[dict(bar=0, text='f'), dict(bar=8, text='p'),
                                dict(hairpin='<', **{'from': (12, 0.3), 'to': (14, 3.6)}), dict(bar=15, text='f')],
                         note='Alternate hands, right first. Line 3 whispers. Line 4 grows.'),
                      ex('G2', 'Small Hours', 3,
                         'h h h h | h h h h / -2 s s | c h h h / b s b s | h h h h / b s b8 b8 s | '
                         'h h h h / b s b s | h h h h / b s b8 b8 s | h h h h / b s b s | s8 s8 s8 s8 t8 t8 f8 f8 | '
                         'c r r r / b s b s | r r r r / b s b8 b8 s | r r r r / b - s - | r r r r / b - s s | '
                         'c8 h8 h8*6 / b s b s | h8*8 / b s b8 b8 s | s8 s8 t8 t8 f8 f8 f8 f8 | c - -2 / b _ _2',
                         when='full kit, 16 bars', tempos=(60, 70, 80, 90),
                         marks=[dict(bar=0, where='above', text='HI-HAT'), dict(bar=8, where='above', text='RIDE'),
                                dict(bar=12, where='above', text='HI-HAT')],
                         note='Line 3 goes to the ride. Let the last crash ring out.'),
                      box('Finished?',
                          '<div class="cols2"><ol><li>Count yourself in. Out loud.</li>'
                          '<li>Three days running, same tempo.</li>'
                          '<li>Record it. Listen with the page open.</li>'
                          '<li>Play it for one person. Nerves are part of the instrument.</li>'
                          '<li>Change four bars. Now it’s yours.</li></ol></div>'),
                  ]))

    # ------------------------------------------------------------------ 12 go wild 2
    P.append(dict(tag='Go wild 2', title='Your turn.',
                  intro='Slashes mean the bar is yours. There are no wrong notes on this page. Only late ones.',
                  items=[
                      ex('G3', 'Call and response', 3,
                         's s8 s8 s - | t t f - | ? | ? | h h h h / b s b s | h h h h / b s b8 b8 s | ? | ?',
                         final=False, tempos=(60, 70, 80, 90),
                         note='The page asks, you answer. Same rhythm, new drums. Then new rhythm, same drums. '
                              'Then anything.'),
                      ex('G4', 'Trading fours', 3, f'{CRASH_BEAT} | % | % | % | ? | ? | ? | ?', repeat=True,
                         tempos=(60, 70, 80, 90), marks=[dict(bar=4, where='above', text='SOLO')],
                         note='Four bars of time, four of solo, on a loop. One job: be back on 1.'),
                      ex('G5', 'Tom thunder', 3,
                         '>f8 f8 f8 f8 >f8 f8 f8 f8 / b b b b | >f8 f8 f8 f8 >f8 f8 f8 f8 / b b b b | '
                         '>f8 f8 >t8 t8 >f8 f8 >t8 t8 / b b b b | >f8 f8 f8 f8 >s s / b b b b',
                         sticks='R L R L R L R L | R L R L R L R L | R L R L R L R L | R L R L R L',
                         note='Both hands on the toms, bass drum on every beat. Gene Krupa, 1937, more or less.'),
                      ex('G6', 'Whisper and shout', 3, x4(BEAT), tempos=TEMPOS[1],
                         marks=[dict(bar=0, text='pp'), dict(bar=2, text='ff')],
                         note='Two bars as quiet as the kit goes. Two as loud as you dare. Same tempo.'),
                      html('<div class="cols">'
                           '<div class="box"><h3>Solo rules</h3><p>Pick one. Eight bars.</p><ol>'
                           '<li>Two drums only.</li><li>Quarter notes and rests only.</li>'
                           '<li>Never on beat 1.</li><li>Every bar ends on the floor tom.</li>'
                           '<li>Play the rhythm of your own name.</li><li>The quietest solo you’ve got.</li>'
                           '</ol></div>'
                           '<div class="box"><h3>Play along</h3><p>D11 or D22 fits every one of these. Tempos are '
                           'near enough.</p>'
                           '<p><b>72</b> &nbsp;When the Levee Breaks, Led Zeppelin<br>'
                           '<b>75</b> &nbsp;Three Little Birds, Bob Marley<br>'
                           '<b>75</b> &nbsp;Lean on Me, Bill Withers<br>'
                           '<b>81</b> &nbsp;We Will Rock You, Queen<br>'
                           '<b>83</b> &nbsp;Come Together, The Beatles<br>'
                           '<b>94</b> &nbsp;Back in Black, AC/DC<br>'
                           '<b>110</b> &nbsp;Another One Bites the Dust, Queen<br>'
                           '<b>117</b> &nbsp;Billie Jean, Michael Jackson</p></div></div>'),
                  ]))

    # ------------------------------------------------------------------ 13 lab 1
    P.append(dict(tag='The lab 1', title='Somebody had to invent this.', app='Hear this page', stack=True,
                  intro='The drum kit is about a hundred years old. Before that, every sound on it had its own '
                        'player. Five steps in how they all became your problem.',
                  items=[
                      ex('X1', 'Field drum', 3, '>s s8 s8 >s s8 s8 | >s s >s s | s8 s8 s8 s8 >s s8 s8 | >s >s >s -',
                         when='1300s to 1800s',
                         hist='Swiss mercenary drummers beat signals for marching soldiers. Their stickings '
                              'became the rudiments. In 1812 Charles Ashworth of the US Marine Band put them in a '
                              'book and gave them the name.',
                         change='March on the spot while you play. Left foot on 1.'),
                      ex('X2', 'Double drumming', 3, 'f s f s | f s f8 f8 s | f s f s | f8 f8 s f s',
                         when='late 1800s', sticks='R L R L | R L R R L | R L R L | R R L R L',
                         hist='No pedal yet. Theatre drummers hit bass drum and snare with sticks, at a sprint. '
                              'Here your right stick on the floor tom plays the bass drum’s part.',
                         change='Hand the floor tom notes to your right foot. Right hand to the hi-hat. '
                                'Welcome to 1909.'),
                      ex('X3', 'Second line', 3,
                         's s8 s8 s s8 s8 / b _ b _ | s s8 s8 s s8 s8 / b _ b b | '
                         's s8 s8 s s8 s8 / b _ b _ | s s8 s8 s s8 s8 / b _ b b',
                         when='New Orleans', marks=[dict(bar=1, beat=3, text='BIG FOUR', cls='mk'),
                                                    dict(bar=3, beat=3, text='BIG FOUR', cls='mk')],
                         hist='A street parade. The bass drum marches on 1 and 3. The “big four”, a shove on beat '
                              '4 of every second bar, is credited to Buddy Bolden. It is where the march starts '
                              'to dance.',
                         change='Make the big four the loudest thing on the street.'),
                      ex('X4', 'Time moves to the cymbals', 3,
                         over('r r r r', '_ p _ p', '_ p _ p', 'b bp b bp', 'b bp b bp'), when='1930s and 1940s',
                         counts=True,
                         hist='Jo Jones took the time off the bass drum and gave it to the hi-hat. Around 1940 '
                              'Kenny Clarke moved it to the ride and kept the bass drum for surprises. Players '
                              'called them bombs.',
                         note='Ride with the right hand, hi-hat foot on 2 and 4. In bars 3 and 4 the bass drum is '
                              'felt, not heard.',
                         change='Drop one bomb. Nobody should see it coming.'),
                      ex('X5', 'The backbeat takes over', 3, x4('h h h h / b >s b >s'), when='1949',
                         hist='“The Fat Man” gets named as one of the first rock and roll records. Earl Palmer’s '
                              'snare on 2 and 4 is a large part of why.',
                         change='Flip it. Whisper the snare. Let the bass drum star.'),
                  ]))

    # ------------------------------------------------------------------ 14 lab 2
    P.append(dict(tag='The lab 2', title='Borrow widely.',
                  intro='Most of the world’s rhythm never met a staff. Five ideas from India, Cuba, Brazil and '
                        'Japan, all hiding in songs you already know.',
                  items=[
                      ex('X6', 'Konnakol', 3,
                         '>s8 s8 s8 s8 >s8 s8 s8 s8 | >s8 s8 s8 >s8 s8 s8 >s8 s8 | '
                         '>s8 s8 >s8 s8 s8 >s8 s8 s8 | >s8 s8 s8 s8 >s8 s8 s8 s8', when='South India',
                         under='ta ka di mi ta ka di mi | ta ki ta ta ki ta ta ka | '
                               'ta ka ta ki ta ta ki ta | ta ka di mi ta ka di mi',
                         hist='Say it before you play it. <i>Ta-ka-di-mi</i> is four. <i>Ta-ki-ta</i> is three. '
                              '<i>Ta-ka</i> is two. Speak a bar, play a bar, then both at once.',
                         change='Build your own eight out of threes and twos.'),
                      ex('X7', 'Tresillo', 3,
                         'h h h h / b4. b8 - b | h h h h / b4. b8 - b | h8*8 / b4. b8 - b | h8*8 / b4. b8 - b',
                         when='Cuba to New Orleans, 1800s', counts=True,
                         hist='Three-three-two: bar 2 of X6, handed to the bass drum. It sailed from Cuba to New '
                              'Orleans inside a dance called the habanera. It is still in the charts.',
                         change='Move the three bass drum notes to the floor tom. Play them with your hands.'),
                      ex('X8', 'Clave', 3,
                         'u: k4. k8 - k | u: - k k - | k4. k8 _ k / b _ b _ | _ k k _ / b _ b _',
                         when='Cuba', counts=True,
                         hist='Two wooden sticks, five notes, and the whole band lines up behind them. Bo '
                              'Diddley’s 1955 beat is a close cousin. Play it as a rim click: stick across the '
                              'snare, tap the rim.',
                         change='Start on bar 2. That’s 2-3 clave. Everything tilts.'),
                      ex('X9', 'Surdo', 3, x4('f8 s8 >f8 s8 f8 s8 >f8 s8'), when='Brazil', sticks=x4('R L R L R L R L'),
                         hist='The big drum of the samba school answers itself: muffled on 1, open on 2. Press '
                              'the stick into the floor tom for the plain notes. Let the accents ring. The snare '
                              'stays a whisper.',
                         change='Bass drum under every accent.'),
                      ex('X10', 'Taiko', 3, 'f f8 f8 f f8 f8 | f f8 f8 f f8 f8 | f f f8 f8 f8 f8 | >f - >f -',
                         when='Japan', under='don do ko don do ko | don do ko don do ko | don don do ko do ko | DON DON',
                         hist='Taiko players sing a piece before they play it. <i>Don</i>: one deep stroke. '
                              '<i>Do-ko</i>: two quick ones, right then left. Use the whole arm. It is half dance.',
                         change='Sing it while you play it.'),
                  ]))

    # ------------------------------------------------------------------ 15 lab 3
    beat8 = {'HH': range(16), 'SN': (2, 6, 10, 14), 'BD': (0, 4, 8, 12, 13)}
    P.append(dict(tag='The lab 3', title='Four is a habit.',
                  intro='Nothing says a bar needs four beats. Nothing says a beat needs a drummer either, '
                        'as 1980 proved.',
                  items=[
                      ex('X11', 'Three', 3, over('h h h', 'b s s', 'b s s', 'b s s', 'b s8 s8 s'), time=(3, 4),
                         when='the waltz, around 1800', counts=True, tempos=TEMPOS[1],
                         hist='Vienna, early 1800s. One strong beat, two light ones, round and round.'),
                      ex('X12', 'Five and seven', 3, when='1959', tempos=TEMPOS[1],
                         hist='“Take Five” put 5/4 on the radio. Paul Desmond wrote it; Joe Morello’s drums made '
                              'it. Count five as 3 + 2. Count seven as 4 + 3.',
                         parts=[dict(bars=over('h*5', 'b s s b s', 'b s s b s', 'b s s b b', 'b s s b s'),
                                     time=(5, 4), counts=True),
                                dict(bars=over('h*7', 'b s b s b s s', 'b s b s b b s'), time=(7, 4), per_line=2,
                                     counts=True)]),
                      ex('X13', 'One line, many limbs', 3,
                         hist='Split a paradiddle between hi-hat and snare and it becomes a groove. Funk drummers '
                              'call it linear: no two limbs land together. <b>F</b> is your bass drum foot. '
                              'Every stem points up.',
                         parts=[
                                dict(bars='u: h8 s8 h8 h8 s8 h8 s8 s8 / b _ b _ | u: h8 s8 h8 h8 s8 h8 s8 s8 / b _ b _ | '
                                          'u: b8 h8 s8 h8 b8 b8 s8 h8 | u: b8 h8 s8 h8 b8 b8 s8 h8',
                                     sticks='R L R R L R L L | R L R R L R L L | F R L R F F L R | F R L R F F L R')]),
                      ex('X14', 'Phasing', 3,
                         's8 s8 -8 s8 s8 -8 s8 -8 | s8 -8 s8 s8 -8 s8 -8 s8 | '
                         '-8 s8 s8 -8 s8 -8 s8 s8 | s8 s8 -8 s8 -8 s8 s8 -8', when='1972', counts='all',
                         final=False,
                         hist='Steve Reich’s <i>Clapping Music</i>: two people, one pattern, and one of them keeps '
                              'skipping a note ahead. His has twelve notes. This cousin has eight. Loop bar 1 on '
                              'your phone, then play bars 2, 3 and 4 against yourself.'),
                      box('X15 &nbsp;Program yourself',
                          '<p>The Roland TR-808 (1980) built beats from sixteen lit-up steps. This one is D22, '
                          'then bar 1 of D23. Blank grids on page 18. Draw a beat. Play what you drew.</p>'
                          + grid(beat8)),
                  ]))

    # ------------------------------------------------------------------ 16 timeline
    T = [
        ('5500–2350 BCE', 'Alligator-skin drums in Neolithic China. The oldest found so far.', ''),
        ('Before 2000 BCE', 'Drums turn up in the art of Mesopotamia.', ''),
        ('1300s', 'Swiss mercenaries drum signals for marching soldiers. The patterns become the rudiments. '
                  'Basel still plays them.', 'W1–W6, X1'),
        ('1623', 'Avedis Zildjian starts making cymbals in Constantinople.', ''),
        ('1700s', 'Europe falls for Ottoman military bands. Bass drum and cymbals join the orchestra.', ''),
        ('1700s–c. 1850', 'Sundays in Congo Square, New Orleans: enslaved Africans drum and dance.', 'X3'),
        ('1812', 'Charles Ashworth prints a drum manual and calls the exercises “rudiments”.', 'X1'),
        ('late 1800s', 'Double drumming: one player, two drums, no pedal.', 'X2'),
        ('1909', 'William F. Ludwig patents the first bass drum pedal to sell widely. Chicago.', 'W9'),
        ('1910s–20s', '“Trap” kits pile woodblocks, cowbells and Chinese tom-toms around one drummer. Baby '
                      'Dodds of New Orleans becomes one of the first great kit players.', 'W14'),
        ('c. 1926', 'The floor-level “low-boy” cymbals rise to stick height. Hello, hi-hat.', 'W10'),
        ('1930s', 'Jo Jones, with Count Basie, moves the time from bass drum to hi-hat.', 'X4'),
        ('1933', 'American drummers agree on thirteen essential rudiments. Thirteen more by 1936.', 'W3, W4'),
        ('1935', 'George Lawrence Stone publishes <i>Stick Control</i>. Page one: singles, doubles, '
                 'paradiddles.', 'W1–W6'),
        ('1937', 'Gene Krupa’s tom-toms on “Sing, Sing, Sing”. Among the first long drum solos on record.', 'G5'),
        ('c. 1940', 'Kenny Clarke moves the time to the ride and drops “bombs” on the bass drum. Bebop.', 'X4'),
        ('1949', 'Earl Palmer’s backbeat on “The Fat Man”.', 'D10, D11, X5'),
        ('1955', 'The Bo Diddley beat makes a clave rhythm famous in rock and roll.', 'X8'),
        ('1957', 'Remo’s Weather King: the first successful plastic drumhead.', ''),
        ('1959', '“Take Five” puts 5/4 on the radio.', 'X12'),
        ('1969', 'Two short breaks get recorded, then sampled forever: Clyde Stubblefield’s on “Funky '
                 'Drummer”, Gregory Coleman’s on “Amen, Brother”.', 'D23'),
        ('1972', 'Steve Reich writes <i>Clapping Music</i>.', 'X14'),
        ('1973', 'Earl Young puts the bass drum on every beat of “The Love I Lost”. Disco.', 'D12'),
        ('1980', 'The Roland TR-808, and the Linn LM-1: the first drum machine built from recordings of real '
                 'drums.', 'X15'),
        ('1984', 'The Percussive Arts Society publishes 40 International Drum Rudiments.', 'W1–W8'),
    ]
    tl = '<div class="tl">' + ''.join(
        f'<div class="e"><div class="y">{y}</div><div class="t">{t}'
        f'{" <span class=go>→ " + g + "</span>" if g else ""}</div></div>' for y, t, g in T)
    tl += '<div class="e you"><div class="y">Today</div><div class="t"><span>You. Page 4. Go.</span></div></div></div>'
    P.append(dict(tag='Where it comes from', title='A short history of hitting things.', pack=True, stack=True,
                  style='--tlgap:1.9mm;--gap:5mm' if short else '--tlgap:3mm;--gap:7mm',
                  intro='Every line in this book was somebody’s new idea once. The arrows show where to play it.',
                  items=[html(tl),
                         box('Hear it',
                             '<p>Six records. Listen to the drums and nothing else.</p>'
                             '<div><p><b>1937</b> &nbsp;Benny Goodman, “Sing, Sing, Sing” (Gene Krupa)<br>'
                             '<b>1949</b> &nbsp;Fats Domino, “The Fat Man” (Earl Palmer)<br>'
                             '<b>1959</b> &nbsp;The Dave Brubeck Quartet, “Take Five” (Joe Morello)<br>'
                             '<b>1969</b> &nbsp;The Winstons, “Amen, Brother” (Gregory Coleman)<br>'
                             '<b>1970</b> &nbsp;James Brown, “Funky Drummer” (Clyde Stubblefield)<br>'
                             '<b>1973</b> &nbsp;Harold Melvin &amp; the Blue Notes, “The Love I Lost” (Earl Young)</p>'
                             '</div>')]))

    # ------------------------------------------------------------------ 17 log
    nlog = 28 if short else 30
    log = ('<table class="log"><tr><th>Date</th><th>Line</th><th>BPM</th><th>How it felt</th></tr>' +
           '<tr><td></td><td></td><td></td><td></td></tr>' * nlog + '</table>')
    P.append(dict(tag='The log', title='Receipts.', pack=True,
                  intro='Write the tempo down. In a month this page is proof.',
                  items=[html(log)]))

    # ------------------------------------------------------------------ 18 blank
    P.append(dict(tag='Yours', title='Blank on purpose.', pack=True, style='--gap:7mm',
                  intro='Grids for beats. Staves for lines. Margins for your teacher’s handwriting.',
                  items=[
                      html('<div class="grids">' + grid() * (3 if short else 4) + '</div>'),
                      dict(kind='staves', n=9),
                      html('<p class="smallprint">Every exercise and piece in this book is original.</p>'),
                  ]))

    # ------------------------------------------------------------------ 19 two pieces from the app
    # Tagged 'Encore' so the app's export skips it: these two already live in its Show off part.
    from songs import pages as song_pages
    show = {i['id']: i for sec in song_pages() for i in sec['items'] if i.get('id') in ('S3', 'S4')}
    P.append(dict(tag='Encore', title='Two for the road.', pack=True, style='--gap:6mm',
                  app='36 more like these, with sound',
                  intro='Two of the thirty-eight show-off pieces from the app. One for the dance floor, one for Detroit. '
                        'Learn one. Play it for someone.',
                  items=[show['S3'], show['S4']]))

    # ------------------------------------------------------------------ 20 the visualizer, full bleed
    P.append(dict(full='photo', html=(
        '<img class="shot" src="../src/assets/viz.jpg" alt="">'
        '<div class="pad"><div class="caption">'
        '<div class="kicker">The visualizer</div>'
        '<p>Hit the bass drum.<br>Watch it breathe.</p></div></div>')))

    # ------------------------------------------------------------------ 21 the companion app
    phones = ''.join(
        f'<figure><img src="../src/assets/phone-{name}.jpg" alt=""><figcaption><b>{title}</b> {line}</figcaption></figure>'
        for name, title, line in (('page', 'The page.', 'Press play. Hear the line at your tempo.'),
                                  ('kit', 'The kit.', 'Tap the drums. Their names light up.'),
                                  ('book', 'The book.', 'Every line in here, and 38 more.')))
    P.append(dict(tag='The app', title='The companion.', pack=True,
                  intro='Everything in this book, with sound. Free. No account. Phone or laptop.',
                  items=[html(
                      f'<div class="companion"><div class="code">{qr.svg(URL, 52 if short else 58)}'
                      f'<div class="url">{SITE}</div><div class="hint">Point a phone camera here</div></div>'
                      '<div class="does">'
                      '<p><b>Hear it.</b> Every line plays itself, at the tempo you pick.</p>'
                      '<p><b>Play it.</b> A drum kit under your fingers. Or plug in a real electronic one.</p>'
                      '<p><b>It listens.</b> Prop the phone by your kit. It tells you when you rush and when you drag, '
                      'in plain words.</p>'
                      '<p><b>It glows.</b> Turn on the visualizer and the kit turns into a living thing.</p>'
                      '</div></div>'),
                      html(f'<div class="phones">{phones}</div>')]))

    # ------------------------------------------------------------------ 22 colophon
    P.append(dict(tag='Small print', title='Who did what.',
                  intro='Short version: a teacher, a learner, a machine, and a lot of hitting things.',
                  items=[html(
                      '<div class="colophon thanks"><p class="big">For Rahul.</p>'
                      '<p>Drum teacher, and the reason these notes exist. Every page started as something he said '
                      'at a lesson. <b>instagram.com/rahul.fl_</b></p></div>'), html(
                      '<div class="colophon">'
                      '<div class="cols">'
                      '<div><h3>Yours to copy</h3>'
                      '<p class="loud">Print it. Change it. Hand it out. More copies are welcome.</p>'
                      '<p>The words and music are <b>CC BY-SA 4.0</b>: share and adapt them, even for money, as long '
                      'as you credit this book and share what you make the same way. The programs that build the '
                      'book and run the app are <b>GPL-3.0</b>.</p>'
                      f'<p>Source files, the print-ready PDF and every change: <b>{REPO}</b></p>'
                      '<h3>Made by</h3>'
                      '<p><b>layogtima</b>, layogtima.com. First edition, 2026. Every exercise and piece is original.</p>'
                      '<h3>Sounds in the app</h3>'
                      '<p>The Wood kit is cut from the Versilian Community Sample Library (public domain, CC0). '
                      'The drum machines come from the sample collections the Strudel live-coding project shares. '
                      'Groundwork from nodewaves, by layogtima.</p>'
                      '<h3>Type</h3>'
                      '<p>Set in Avenir Next and Georgia. The typefaces belong to their makers and are not '
                      'covered by this licence.</p></div>'
                      '<div><h3>Made with AI. Checked by a human.</h3>'
                      '<p>The code, the program that engraves the music, the layout, and the first draft of every '
                      'exercise and sentence in this book and its app were generated by <b>Claude</b>, an AI model '
                      'made by Anthropic, working to layogtima’s direction and corrections. Nearly all of the code '
                      'is AI-written, and every change in the repository is co-signed by it.</p>'
                      '<p>It is being audited by a human: layogtima is playing every line and reading every page, '
                      'and fixes land in the repository.</p>'
                      f'<p class="loud">Found a wrong note? Open an issue at {REPO}.</p></div>'
                      '</div></div>')]))

    # ------------------------------------------------------------------ 23 inside back
    P.append(dict(full='coral', html=(
        '<div class="pad"><div class="outro">'
        '<p>Now close<br>the book.</p>'
        '<p style="color:#fff;margin-top:7mm">Play something<br>that isn’t in it.</p>'
        '<p class="sm">You never needed permission. Have it anyway.</p></div></div>')))

    # ------------------------------------------------------------------ 24 back cover
    bar = [[PLUM, YELLOW, PLUM, YELLOW]]
    P.append(dict(full='purple back', html=(
        f'<div class="pad"><div class="top">{dots(bar, r=6, step=16)}</div>'
        '<div class="outro"><p class="big1">From<br>the top.</p>'
        '<p class="sm">Hit things. On time.</p></div>'
        f'<div class="qrback">{qr.svg(URL, 24)}<div>{SITE}</div></div></div>')))
    return P
