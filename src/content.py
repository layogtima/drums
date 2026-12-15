"""Everything printed in the booklet. Notation syntax is documented in engrave.py.

Levels: 1 = playable today (quarter notes, quarter/half rests, snare / hi-hat / bass, two limbs together)
        2 = next step (three limbs together)
        3 = stretch (eighth notes, toms, cymbals, accents, dynamics, odd metres, improvising)
"""
import editions
import qr
import watercolour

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
    """A beat drawn as drops of paint: one row per voice, one column per beat."""
    w = 2 * r + step * (len(rows[0]) - 1)
    h = 2 * r + step * (len(rows) - 1) + (10 if numbers else 0)
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">']
    for j, row in enumerate(rows):
        for i, colour in enumerate(row):
            # Drawn a touch smaller than r: the wobble and the rim reach past it.
            out.append(watercolour.drop(r + step * i, r + step * j, r * 0.94, colour, seed=97 * j + 13 * i + len(rows)))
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
        '<div class="line">Warm up, drill, go wild, and then experiment.</div></div>')))

    # ------------------------------------------------------------------ 2 inside front
    P.append(dict(full='yellow', html=(
        '<div class="pad"><div class="manifesto">'
        '<p>Is anyone born with rhythm? I doubt it.</p>'
        '<p class="dim">Drummers learn it by counting, and by coming back tomorrow to count again.</p>'
        '<p>Playing slowly is nothing to be shy of; it’s where steadiness gets built.</p>'
        '<p class="dim">Think of the click as a finger keeping your place on the page.</p>'
        '<p>Loud comes easily. Even takes longer, and it’s what people dance to.</p>'
        '<p class="dim">Your heroes once sat where you’re sitting, playing simple things rather badly.</p>'
        '<p class="sm">Turn the page</p></div></div>')))

    # ------------------------------------------------------------------ 3 how it works
    P.append(dict(tag='How it works', title='Read this once.', style='font-size:10pt',
                  app='The app plays every line in this book',
                  intro='It’s only one page, and after that you can get on the stool.',
                  items=[
                      dict(kind='group', items=[
                      html('<div class="box"><h3>The kit, on paper</h3></div>'),
                      dict(kind='music', bars='b f s t h r c p', time=(8, 4), per_line=1, notime=True, final=False,
                           under='bass~drum floor~tom snare high~tom hi-hat ride crash hi-hat~foot'),
                      dict(kind='music', bars='>s s >s s | k k k k | ? | %', notime=True, final=False,
                           marks=[dict(bar=0, where='above', text='ACCENT: LOUDER'),
                                  dict(bar=1, where='above', text='RIM CLICK'),
                                  dict(bar=2, where='above', text='YOUR BAR'),
                                  dict(bar=3, where='above', text='SAME AGAIN')]),
                      ]),
                      html('<div class="inpaint"><div class="kitlab">'
                           '<img src="../src/assets/kit-painted.png" alt=""><span style="left:31.2%;top:18.3%">Crash</span><span style="left:92.3%;top:18.9%">Ride</span><span style="left:5.2%;top:24.5%">Hi-hat</span><span style="left:44.7%;top:12.9%">High tom</span><span style="left:61.4%;top:14.3%">Mid tom</span><span style="left:29.4%;top:33.2%">Snare</span><span style="left:80.4%;top:35.3%">Floor tom</span><span class=on style="left:49.9%;top:58.0%">Bass drum</span><span style="left:31.8%;top:99.1%">Hi-hat foot</span></div>'
                           '<div class="box"><h3>The kit, in paint</h3>'
                           '<p>The same kit, with the same names. In the app this picture is the kit: tap a drum and '
                           'it plays, and it lights up whenever the music does.</p></div></div>'),
                      html('<div class="cols">'
                           '<div class="box"><h3>Thirty minutes</h3><div class="recipe">'
                           '<span class="min">5</span><span class="what">Warm up</span><span>Any three lines from pages 4–5.</span>'
                           '<span class="min">12</span><span class="what">Drill</span><span>One page from 6–10, slowly.</span>'
                           '<span class="min">8</span><span class="what">Go wild</span><span>Pages 11–12, for the fun of it.</span>'
                           '<span class="min">5</span><span class="what">Experiment</span><span>One idea from pages 13–15.</span>'
                           '</div></div>'
                           '<div class="box"><h3>Three rules</h3><ol>'
                           '<li><b>Use the click,</b> every time.</li>'
                           '<li><b>Three clean runs</b> at one tempo? Circle that number and move up.</li>'
                           '<li><b>If it falls apart, drop 10.</b> Your hands learn whatever you repeat, so repeat it right.</li>'
                           '</ol></div></div>'),
                      html('<div class="cols">'
                           '<div class="box"><h3>What does clean mean?</h3><ul>'
                           '<li>Each note lands right on the click.</li>'
                           '<li>Limbs that play together sound as <b>one</b>.</li>'
                           '<li>Every note is the same volume, unless the page says otherwise.</li>'
                           '<li>Your grip is loose, your shoulders low, and you’re still breathing.</li>'
                           '<li>You could do it all again right now.</li></ul></div>'
                           '<div class="box"><h3>Counting</h3>'
                           '<p>Quarter notes: <b>1 &nbsp;2 &nbsp;3 &nbsp;4</b>, one for each click.</p>'
                           '<p>Eighth notes: <b>1 &amp; 2 &amp; 3 &amp; 4 &amp;</b>, two for each click.</p>'
                           '<p>Rests are counted too, because the count never stops.</p>'
                           '<h3 style="margin-top:4mm">Hands and feet</h3>'
                           '<p><b>R</b> is right and <b>L</b> left. If no sticking is printed, your right hand plays '
                           'the cymbals and your left the snare – or alternate, starting with the right.</p>'
                           '<p>Your right foot plays the bass drum; your left holds the hi-hat shut.</p></div></div>'),
                      html('<div class="box"><h3>Three dots</h3><p>'
                           + LV.format(n=1) + ' &nbsp;playable today &nbsp;&nbsp;&nbsp; '
                           + LV.format(n=2) + ' &nbsp;next &nbsp;&nbsp;&nbsp; '
                           + LV.format(n=3) + ' &nbsp;a stretch: give it a few weeks.</p></div>'),
                      html('<p class="big">Did you notice the cover is a drum beat?<br>You’ll be reading it by page 8.</p>'),
                  ]))

    # ------------------------------------------------------------------ 4 warm-up 1
    rl = x4('R L R L')
    P.append(dict(tag='Warm-up 1', title='Hands first.', prop=('snare', 17), app='Hear this page',
                  intro='Play these on the snare or a practice pad. The three stickings here are older than the '
                        'drum kit itself, and most fills are built out of them.',
                  items=[
                      ex('W1', 'Single strokes', 1, x4('s s s s'), sticks=rl, counts=True,
                         note='Keep both sticks at the same height, so the two hands sound like one. It should be '
                              'almost dull – that’s how you know it’s even.'),
                      ex('W2', 'Singles, left hand leads', 1, x4('s s s s'), sticks=x4('L R L R'),
                         note='Could a listener tell which hand started? They shouldn’t be able to.'),
                      ex('W3', 'Double strokes', 1, x4('s s s s'), sticks=x4('R R L L'),
                         note='The second stroke of each pair tends to come out weaker, so give it a little extra.'),
                      ex('W4', 'Paradiddle', 1, x4('s s s s'), sticks='R L R R | L R L L | R L R R | L R L L',
                         note='Say it as you play: <i>pa-ra-did-dle</i>. The double at the end is what sends each '
                              'bar to the other hand.'),
                      ex('W5', 'Four on a hand', 1, x4('s s s s'), sticks='R R R R | L L L L | R R R R | L L L L',
                         note='Let the stick bounce back up by itself, while the other hand rests quite still.'),
                      ex('W6', 'Sticking switch', 1, x4('s s s s'), sticks='R L R L | R R L L | R L R R | L R L L',
                         note='Three stickings in a row, and a listener shouldn’t hear where one becomes the next.'),
                      ex('W7', 'Moving accent', 3, '>s s s s | s >s s s | s s >s s | s s s >s', sticks=rl,
                         tempos=TEMPOS[1], note='The &gt; asks for a louder note. Play accents from about 30 cm and '
                                                'the rest from 5, and let the height do the work.'),
                      ex('W8', 'Loud bar, soft bar', 3, x4('s s s s'), sticks=rl, tempos=TEMPOS[1],
                         marks=[dict(bar=0, text='f'), dict(bar=1, text='p'), dict(bar=2, text='f'),
                                dict(bar=3, text='p')],
                         note='<b><i>f</i></b> means loud and <b><i>p</i></b> soft (forte and piano, in Italian). '
                              'Watch that the soft bars don’t slow down.'),
                  ]))

    # ------------------------------------------------------------------ 5 warm-up 2
    P.append(dict(tag='Warm-up 2', title='Now the feet.', prop=('pedals', 26),
                  intro='Your right foot has had this job since 1909, when William F. Ludwig patented a pedal that '
                        'really worked. The left foot was given the hi-hat in the 1920s, and neither has had a '
                        'day off since.',
                  items=[
                      ex('W9', 'Bass drum pulse', 1, 'b b b b | b - b - | b b -2 | b - - b', counts=True,
                         note='Play it heel down, then again heel up. Let the beater bounce off the head, like a '
                              'ball off the floor.'),
                      ex('W10', 'Hi-hat foot', 3, x4('- p - p'), counts=True, tempos=TEMPOS[1],
                         note='Put the sticks down. Your left foot closes the hi-hat on 2 and 4, and it should '
                              'make a crisp “chick”.'),
                      ex('W11', 'Walking feet', 3, x4('b p b p'), tempos=TEMPOS[1],
                         note='Right, left, right, left: it’s walking, sitting down. Count out loud as you go.'),
                      ex('W12', 'Hands over feet', 1, over(HATS4, 'b b b b', 's s s s', 'b b b b', 's s s s'),
                         note='Hand and foot should land as a single sound. If you hear “ka-dunk”, slow down '
                              'until they meet.'),
                      ex('W13', 'The stack', 2, over(HATS4, 'b b b b', 's s s s', 'sb sb sb sb', 'sb sb sb sb'),
                         note='In bars 3 and 4 three limbs land at once, and you should still hear one sound.'),
                      ex('W14', 'Around the kit', 3, 's s s s | t t t t | f f f f | t t s s', sticks=rl,
                         tempos=TEMPOS[1], note='Snare, high tom, floor tom, then back. Keep your eyes a beat '
                                                'ahead of your hands, as you would reading aloud.'),
                      ex('W15', 'The swell', 3, x4('s s s s'), tempos=TEMPOS[1],
                         marks=[dict(bar=0, text='p'), dict(hairpin='<', **{'from': (0, 1), 'to': (3, 2.4)}),
                                dict(bar=3, beat=3, text='f')],
                         note='Start in a whisper and grow, a little each beat, to a roar by bar 4. Then try it '
                              'the other way round.'),
                  ]))

    # ------------------------------------------------------------------ 6 drills 1
    P.append(dict(tag='Drills 1', title='What is a rest?', app='Hear this page',
                  intro='It’s a note you play in the air. The count goes on, and so do your hands, only '
                        'silently – which is why the stickings seem to skip.',
                  items=[
                      ex('D1', 'The rest moves', 1, 's s s - | s s - s | s - s s | - s s s', counts=True,
                         sticks='R L R | R L L | R R L | L R L'),
                      ex('D2', 'Two rests', 1, 's - - s | - s s - | s - s - | - s - s', counts=True,
                         sticks='R L | L R | R R | L L'),
                      ex('D3', 'Half rests', 1, 's s -2 | -2 s s | b b -2 | -2 b b', counts=True,
                         note='That little block on the middle line is a half rest: two beats of silence. Count both.'),
                      ex('D4', 'Hi-hat and snare take turns', 1, 'h h h - | s s s - | h h - s | s - h h',
                         note='The rest gives your hand time to travel, so arrive early.'),
                      ex('D5', 'No rest to hide in', 1, 'h h s s | h s h s | s s h h | s h s h',
                         sticks='R R L L | R L R L | L L R R | L R L R',
                         note='Right hand stays on the hi-hat, left on the snare.'),
                      ex('D6', 'Three voices, one line', 1, 'b s h h | b b s - | h s b s | b - s h', counts=True),
                      ex('D7', 'Foot talks, hand answers', 1, 'b b h h | b h b h | b - h h | b b b h'),
                      ex('D8', 'The long count', 1, 's s s s | -2 -2 | b b b b | -2 -2', counts=True,
                         note='Count the empty bars out loud, and come in on 1 as if you’d never stopped.'),
                  ]))

    # ------------------------------------------------------------------ 7 drills 2
    P.append(dict(tag='Drills 2', title='All sixteen.',
                  intro='How many bars can you make from four beats, if each is a note or a rest? Sixteen. The '
                        'hi-hat keeps time on top while the bass drum works through every one.',
                  items=[
                      ex('D9', 'The bass drum grid', 1, over(HATS4, *[g.replace('X', 'b') for g in GRID16]),
                         barlabels=True,
                         note='Loop each bar four times, then play all sixteen without stopping.'),
                      ex('D10', 'The snare grid', 1, over(HATS4, *[g.replace('X', 's') for g in GRID16]),
                         barlabels=True,
                         note='The same bars on the snare, left hand. Bar 10 is the <b>backbeat</b>, and the next '
                              'page is built on it.'),
                      box('Too easy?',
                          '<div class="cols2"><ol><li>Count out loud.</li><li>Close your eyes.</li>'
                          '<li>Swap hands.</li><li>Move the hi-hat hand to the ride.</li>'
                          '<li>Play the hi-hat soft and the drum loud, then the other way round.</li></ol></div>'),
                  ]))

    # ------------------------------------------------------------------ 8 drills 3
    P.append(dict(tag='Drills 3', title='Why two and four?',
                  intro='Because that’s where your hands want to clap. The snare on 2 and 4 is called the '
                        'backbeat; Earl Palmer leaned on it in New Orleans in 1949, and popular music has leaned '
                        'on it ever since.',
                  items=[
                      ex('D11', 'The beat', 2, x4(BEAT),
                         note='Bass drum on 1 and 3, snare on 2 and 4: that’s the whole recipe. Loop it until you '
                              'could chat to a friend over it.'),
                      ex('D12', 'Four on the floor', 2, x4('h h h h / b sb b sb'),
                         note='The bass drum on every beat is Earl Young in Philadelphia in 1973, and the sound '
                              'of disco.'),
                      ex('D13', 'Half-time', 2, over(HATS4, 'b - s -', 'b - s -', 'b b s -', 'b - s b'),
                         note='The snare moves to beat 3. The tempo hasn’t changed, yet the beat feels twice as '
                              'heavy.'),
                      ex('D14', 'One drop', 2, over(HATS4, '-2 sb -', '-2 sb -', '-2 sb -', '-2 sb s'),
                         note='Reggae, as Carlton Barrett played it: nothing at all on 1, and the weight all on 3.'),
                      ex('D15', 'Snare on all four', 2, x4('h h h h / sb s sb s'),
                         note='An old Motown favourite, and lighter on its feet than a backbeat.'),
                      ex('D16', 'The bass drum moves', 2, over(HATS4, 'b s b s', 'b b - s', 'b s b s', '- s b s')),
                      ex('D17', 'Gear change', 2, over(HATS4, 'b s b s', 'b s b s', 'b - s -', 'b - s -'),
                         note='Two bars of the beat, then two of half-time. Change gear smoothly, so nobody '
                              'feels the join.'),
                  ]))

    # ------------------------------------------------------------------ 9 drills 4
    P.append(dict(tag='Drills 4', title='Two notes to a click.', prop=('hihat', 22),
                  intro='What is an eighth note? Half a beat. The click stays where it was, and you fit two notes '
                        'into each one, counting “1 &amp; 2 &amp; 3 &amp; 4 &amp;”. Start at 50; nobody’s timing you.',
                  items=[
                      ex('D18', 'Quarters, then eighths', 3, 's s s s | s8*8 | s s s s | s8*8', counts=True,
                         sticks='R L R L | R L R L R L R L | R L R L | R L R L R L R L'),
                      ex('D19', 'Mixing them', 3,
                         's s s8 s8 s | s8 s8 s s8 s8 s | s s8 s8 s s8 s8 | s8 s8 s8 s8 s s', counts=True,
                         sticks='R R R L R | R L R R L R | R R L R R L | R L R L R R',
                         note='Your right hand plays the numbers and your left the &amp;s, so each hand always '
                              'knows where it is.'),
                      ex('D20', 'Slow hands, quick foot', 3,
                         over(HATS4, 'b s b8 b8 s', 'b8 b8 s b s', 'b s b8 b8 s', 'b8 b8 s b8 b8 s'), counts=True),
                      ex('D21', 'Eighth-note hi-hat', 3, f'{HATS8} | {HATS8} | {HATS8} / - s - s | {HATS8} / - s - s',
                         counts=True, note='Keep the strokes small and all the same height. In bars 3 and 4 the '
                                           'backbeat joins in.'),
                      ex('D22', 'The eighth-note beat', 3, x4(BEAT8),
                         note='This may be the most recorded bar in drumming. Compare it with D11: only the hi-hat '
                              'has changed.'),
                      ex('D23', 'Bass drum on the &amp;', 3,
                         over(HATS8, 'b s b8 b8 s', 'b8 b8 s b s', 'b s8 b8 b s', 'b8 b8 s b8 b8 s')),
                      ex('D24', 'Snare on the &amp;', 3,
                         over(HATS8, 'b s b s', 'b s b s8 s8', 'b s b s', 'b s8 s8 b s8 s8')),
                  ]))

    # ------------------------------------------------------------------ 10 drills 5
    g3 = f'{CRASH_BEAT} | {BEAT} | {BEAT} | '
    g8 = f'{CRASH_BEAT8} | {BEAT8} | {BEAT8} | '
    P.append(dict(tag='Drills 5', title='There and back.',
                  intro='A fill is a short walk away from the beat. Keep counting all through it, and come home on '
                        '1 with crash and bass drum together – that landing is what the band is listening for.',
                  items=[
                      ex('D25', 'Four on the snare', 3, g3 + 's s s s', sticks='| | | R L R L',
                         note='Three bars of beat and one of fill, then back round to the crash.'),
                      ex('D26', 'Down the toms', 3, g3 + 's t f f', sticks='| | | R L R L'),
                      ex('D27', 'Eighth-note fill', 3, g8 + 's8*8', sticks='| | | R L R L R L R L'),
                      ex('D28', 'Eighths down the toms', 3, g8 + 's8 s8 s8 s8 t8 t8 f8 f8',
                         sticks='| | | R L R L R L R L'),
                      ex('D29', 'Half-bar fill', 3, g3 + 'h h _2 / b s s8 s8 f8 f8',
                         note='In bar 4 the beat carries on for two beats, and the fill has the other two.'),
                      ex('D30', 'Gallop', 3, g8 + 's8 s8 s t8 t8 f', sticks='| | | R L R R L R'),
                      ex('D31', 'Four fills to steal', 3,
                         's s8 s8 t f | s8 s8 t8 t8 f f | f8 f8 f8 f8 s s | s8 s8 t f8 f8 b',
                         note='Each bar is a fill on its own, so take them and use them. Then try writing a fifth.'),
                  ]))

    # ------------------------------------------------------------------ 11 go wild 1
    P.append(dict(tag='Go wild 1', title='Play it to the end.', app='Hear this page', pack=True, style='--gap:6mm',
                  intro='Two pieces. Learn them four bars at a time, then play each from top to bottom and carry on '
                        'through the mistakes, as you would on a stage.',
                  items=[
                      ex('G1', 'Parade Ground', 3,
                         '>s s s s | >s s >s s | s8 s8 s s8 s8 s | >s - >s - | '
                         '>s s8 s8 >s s8 s8 | s8 s8 s8 s8 >s - | >s s s8 s8 s | >s >s >s - | '
                         's s s s | s8 s8 s s8 s8 s | s s s8 s8 s8 s8 | s - -2 | '
                         's8*8 | >s s8 s8 >s s8 s8 | >s8 s8 >s8 s8 >s8 s8 >s8 s8 | >s >s >s -',
                         when='snare, 16 bars', tempos=(60, 70, 80, 90),
                         marks=[dict(bar=0, text='f'), dict(bar=8, text='p'),
                                dict(hairpin='<', **{'from': (12, 0.3), 'to': (14, 3.6)}), dict(bar=15, text='f')],
                         note='Alternate hands, starting right. Line 3 is quiet, and line 4 grows back to loud.'),
                      ex('G2', 'Small Hours', 3,
                         'h h h h / -2 -2 | h h h h / -2 s s | c h h h / b s b s | h h h h / b s b8 b8 s | '
                         'h h h h / b s b s | h h h h / b s b8 b8 s | h h h h / b s b s | s8 s8 s8 s8 t8 t8 f8 f8 | '
                         'c r r r / b s b s | r r r r / b s b8 b8 s | r r r r / b - s - | r r r r / b - s s | '
                         'c8 h8 h8*6 / b s b s | h8*8 / b s b8 b8 s | s8 s8 t8 t8 f8 f8 f8 f8 | c - -2 / b _ _2',
                         when='full kit, 16 bars', tempos=(60, 70, 80, 90),
                         marks=[dict(bar=0, where='above', text='HI-HAT'), dict(bar=8, where='above', text='RIDE'),
                                dict(bar=12, where='above', text='HI-HAT')],
                         note='In line 3 your right hand moves to the ride. Let the last crash ring until it fades.'),
                      box('Finished?',
                          '<div class="cols2"><ol><li>Count yourself in, out loud.</li>'
                          '<li>Play it three days running at the same tempo.</li>'
                          '<li>Record yourself and listen back with the page open.</li>'
                          '<li>Play it for someone. The nerves are part of the instrument too.</li>'
                          '<li>Change four bars, and it becomes your piece.</li></ol></div>'),
                  ]))

    # ------------------------------------------------------------------ 12 go wild 2
    P.append(dict(tag='Go wild 2', title='Your turn to talk.', prop=('toms', 18),
                  intro='A bar of slashes is yours to fill however you like. No note on this page can be wrong, '
                        'though it can certainly be late.',
                  items=[
                      ex('G3', 'Call and response', 3,
                         's s8 s8 s - | t t f - | ? | ? | h h h h / b s b s | h h h h / b s b8 b8 s | ? | ?',
                         tempos=(60, 70, 80, 90),
                         note='The page asks and you answer. Copy its rhythm on other drums, then keep its drums '
                              'with a new rhythm, then say anything.'),
                      ex('G4', 'Trading fours', 3, f'{CRASH_BEAT} | h h h h / b s b s | % | % | ? | ? | ? | ?', repeat=True,
                         tempos=(60, 70, 80, 90), marks=[dict(bar=4, where='above', text='SOLO')],
                         note='Four bars of time, then four of solo, and the dotted barlines mean go round again. '
                              'Whatever you play, be back on 1.'),
                      ex('G5', 'Tom thunder', 3,
                         '>f8 f8 f8 f8 >f8 f8 f8 f8 / b b b b | >f8 f8 f8 f8 >f8 f8 f8 f8 / b b b b | '
                         '>f8 f8 >t8 t8 >f8 f8 >t8 t8 / b b b b | >f8 f8 f8 f8 >s s / b b b b',
                         sticks='R L R L R L R L | R L R L R L R L | R L R L R L R L | R L R L R L',
                         note='Both hands on the toms and the bass drum on every beat: more or less what Gene Krupa '
                              'did in 1937.'),
                      ex('G6', 'Whisper and shout', 3, x4(BEAT), tempos=TEMPOS[1],
                         marks=[dict(bar=0, text='pp'), dict(bar=2, text='ff')],
                         note='<b>pp</b> is as quiet as the kit will go, <b>ff</b> as loud as you dare. The tempo '
                              'stays put while the volume moves.'),
                      html('<div class="cols">'
                           '<div class="box"><h3>Solo rules</h3><p>Pick one rule and play eight bars.</p><ol>'
                           '<li>Use only two drums.</li><li>Only quarter notes and rests.</li>'
                           '<li>Never play on beat 1.</li><li>End every bar on the floor tom.</li>'
                           '<li>Play the rhythm of your own name.</li><li>Play the quietest solo you can.</li>'
                           '</ol></div>'
                           '<div class="box"><h3>Play along</h3><p>D11 or D22 will fit every one of these, and the '
                           'tempos are close enough.</p>'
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
    P.append(dict(tag='The lab 1', title='Who invented the drum kit?', prop=('kick', 25), app='Hear this page', stack=True,
                  intro='Nobody, exactly. It’s about a hundred years old, and before that every sound on it had a '
                        'player of its own. Here are five steps in how they all ended up with you.',
                  items=[
                      ex('X1', 'Field drum', 3, '>s s8 s8 >s s8 s8 | >s s >s s | s8 s8 s8 s8 >s s8 s8 | >s >s >s -',
                         when='1300s to 1800s',
                         hist='Swiss mercenary drummers beat out signals for soldiers on the march, and their '
                              'stickings became the rudiments. In 1812 Charles Ashworth of the US Marine Band wrote '
                              'them down in a book and gave them that name.',
                         change='March on the spot while you play, left foot landing on 1.'),
                      ex('X2', 'Double drumming', 3, 'f s f s | f s f8 f8 s | f s f s | f8 f8 s f s',
                         when='late 1800s', sticks='R L R L | R L R R L | R L R L | R R L R L',
                         hist='There was no pedal yet, so theatre drummers played bass drum and snare with sticks, '
                              'darting between the two. Here your right stick on the floor tom takes the bass '
                              'drum’s part.',
                         change='Give the floor tom notes to your right foot and move your right hand to a cymbal, '
                                'and you’ve arrived in 1909.'),
                      ex('X3', 'Second line', 3,
                         's s8 s8 s s8 s8 / b _ b _ | s s8 s8 s s8 s8 / b _ b b | '
                         's s8 s8 s s8 s8 / b _ b _ | s s8 s8 s s8 s8 / b _ b b',
                         when='New Orleans', marks=[dict(bar=1, beat=3, text='BIG FOUR', cls='mk'),
                                                    dict(bar=3, beat=3, text='BIG FOUR', cls='mk')],
                         hist='Picture a street parade. The bass drum marches on 1 and 3, and then comes the “big '
                              'four”, a shove on beat 4 of every second bar, credited to Buddy Bolden. That push '
                              'is where the march begins to dance.',
                         change='Make the big four the loudest thing on the street.'),
                      ex('X4', 'Time moves to the cymbals', 3,
                         over('r r r r', '_ p _ p', '_ p _ p', 'b bp b bp', 'b bp b bp'), when='1930s and 1940s',
                         counts=True,
                         hist='Jo Jones lifted the time off the bass drum and gave it to the hi-hat. Then, around '
                              '1940, Kenny Clarke moved it to the ride and saved the bass drum for surprises, which '
                              'players called “bombs”.',
                         note='Ride with the right hand, hi-hat foot on 2 and 4. In bars 3 and 4 play the bass drum '
                              'so softly it’s felt more than heard.',
                         change='Drop a single bomb, somewhere nobody expects it.'),
                      ex('X5', 'The backbeat takes over', 3, x4('h h h h / b >s b >s'), when='1949',
                         hist='“The Fat Man” is often named as one of the first rock and roll records, and Earl '
                              'Palmer’s snare on 2 and 4 is a big part of the reason.',
                         change='Turn it round: play the snare in a whisper and let the bass drum lead.'),
                  ]))

    # ------------------------------------------------------------------ 14 lab 2
    P.append(dict(tag='The lab 2', title='Around the world.', prop=('floor', 34),
                  intro='Most of the world’s rhythm was never written on a staff. Here are five ideas from India, '
                        'Cuba, Brazil and Japan, and you’ve heard every one of them in songs already.',
                  items=[
                      ex('X6', 'Konnakol', 3,
                         '>s8 s8 s8 s8 >s8 s8 s8 s8 | >s8 s8 s8 >s8 s8 s8 >s8 s8 | '
                         '>s8 s8 >s8 s8 s8 >s8 s8 s8 | >s8 s8 s8 s8 >s8 s8 s8 s8', when='South India',
                         under='ta ka di mi ta ka di mi | ta ki ta ta ki ta ta ka | '
                               'ta ka ta ki ta ta ki ta | ta ka di mi ta ka di mi',
                         hist='In South India a rhythm is spoken before it’s played. <i>Ta-ka-di-mi</i> is four '
                              'notes, <i>ta-ki-ta</i> three and <i>ta-ka</i> two. Speak a bar, play a bar, then do '
                              'both at once.',
                         change='Make your own bar of eight out of threes and twos.'),
                      ex('X7', 'Tresillo', 3,
                         'h h h h / b4. b8 - b | h h h h / b4. b8 - b | h8*8 / b4. b8 - b | h8*8 / b4. b8 - b',
                         when='Cuba to New Orleans, 1800s', counts=True,
                         hist='Three, three, two: that’s bar 2 of X6, handed to the bass drum. It sailed from Cuba '
                              'to New Orleans inside a dance called the habanera, and you can still hear it in the '
                              'charts.',
                         change='Move the three bass drum notes to the floor tom and play them with your hands.'),
                      ex('X8', 'Clave', 3,
                         'u: k4. k8 - k | u: - k k - | k4. k8 _ k / b _ b _ | _ k k _ / b _ b _',
                         when='Cuba', counts=True,
                         hist='Two wooden sticks play five notes, and the whole band lines up behind them. Bo '
                              'Diddley’s 1955 beat is a close cousin. Play it as a rim click: lay the stick across '
                              'the snare and tap the rim.',
                         change='Start on bar 2 and you have 2-3 clave. Notice how the whole groove leans the '
                                'other way.'),
                      ex('X9', 'Surdo', 3, x4('f8 s8 >f8 s8 f8 s8 >f8 s8'), when='Brazil', sticks=x4('R L R L R L R L'),
                         hist='The surdo, the big drum of the samba school, answers itself: muffled on 1, open on 2. '
                              'Press the stick into the floor tom for the plain notes and let the accents ring, '
                              'while the snare stays a whisper.',
                         change='Add the bass drum under every accent.'),
                      ex('X10', 'Taiko', 3, 'f f8 f8 f f8 f8 | f f8 f8 f f8 f8 | f f f8 f8 f8 f8 | >f - >f -',
                         when='Japan', under='don do ko don do ko | don do ko don do ko | don don do ko do ko | DON DON',
                         hist='Taiko players sing a piece before they play it. <i>Don</i> is one deep stroke; '
                              '<i>do-ko</i> is two quick ones, right then left. Use your whole arm, because taiko is '
                              'half dance.',
                         change='Now sing it while you play.'),
                  ]))

    # ------------------------------------------------------------------ 15 lab 3
    beat8 = {'HH': range(16), 'SN': (2, 6, 10, 14), 'BD': (0, 4, 8, 12, 13)}
    P.append(dict(tag='The lab 3', title='Why always four?', prop=('ride', 26),
                  intro='No rule says a bar must have four beats, and no rule says a beat needs a drummer '
                        'either, as 1980 showed.',
                  items=[
                      ex('X11', 'Three', 3, over('h h h', 'b s s', 'b s s', 'b s s', 'b s8 s8 s'), time=(3, 4),
                         when='the waltz, around 1800', counts=True, tempos=TEMPOS[1],
                         hist='Vienna in the early 1800s: one strong beat and two light ones, going round and '
                              'round like the dancers.'),
                      ex('X12', 'Five and seven', 3, when='1959', tempos=TEMPOS[1],
                         hist='“Take Five” put 5/4 on the radio. Paul Desmond wrote it, and Joe Morello’s drumming '
                              'made it. Count five as 3 + 2, and seven as 4 + 3.',
                         parts=[dict(bars=over('h*5', 'b s s b s', 'b s s b s', 'b s s b b', 'b s s b s'),
                                     time=(5, 4), counts=True),
                                dict(bars=over('h*7', 'b s b s b s s', 'b s b s b b s'), time=(7, 4), per_line=2,
                                     counts=True)]),
                      ex('X13', 'One line, many limbs', 3,
                         hist='What happens if you split a paradiddle between hi-hat and snare? It turns into a '
                              'groove. Funk drummers call this linear, because no two limbs land together. <b>F</b> '
                              'is your bass drum foot, and every stem points up.',
                         parts=[
                                dict(bars='u: h8 s8 h8 h8 s8 h8 s8 s8 / b _ b _ | u: h8 s8 h8 h8 s8 h8 s8 s8 / b _ b _ | '
                                          'u: b8 h8 s8 h8 b8 b8 s8 h8 | u: b8 h8 s8 h8 b8 b8 s8 h8',
                                     sticks='R L R R L R L L | R L R R L R L L | F R L R F F L R | F R L R F F L R')]),
                      ex('X14', 'Phasing', 3,
                         's8 s8 -8 s8 s8 -8 s8 -8 | s8 -8 s8 s8 -8 s8 -8 s8 | '
                         '-8 s8 s8 -8 s8 -8 s8 s8 | s8 s8 -8 s8 -8 s8 s8 -8', when='1972', counts='all',
                         final=False,
                         hist='In Steve Reich’s <i>Clapping Music</i> two people clap one pattern, and one of them '
                              'keeps skipping a note ahead. His pattern has twelve notes; this cousin has eight. '
                              'Loop bar 1 on your phone, then play bars 2, 3 and 4 against yourself.'),
                      html('<div class="ex"><div class="exhead"><span class="id">X15</span>'
                           '<span class="ttl">Program yourself</span><span class="when">1980</span></div>'
                          '<p class="hist">The Roland TR-808 (1980) built its beats from sixteen lit-up steps. This one '
                          'is D22, then bar 1 of D23. There are blank grids on page 18: draw a beat, then play what '
                          'you drew.</p>'
                          + grid(beat8) + '</div>'),
                  ]))

    # ------------------------------------------------------------------ 16 timeline
    T = [
        ('5500–2350 BCE', 'Drums of alligator skin in Neolithic China, the oldest anyone has found.', ''),
        ('Before 2000 BCE', 'Drums turn up in the art of Mesopotamia.', ''),
        ('1300s', 'Swiss mercenaries drum signals for soldiers on the march; the patterns become the '
                  'rudiments, and Basel still plays them.', 'W1–W6, X1'),
        ('1623', 'Avedis Zildjian starts making cymbals in Constantinople.', ''),
        ('1700s', 'Europe falls for Ottoman military bands, and the bass drum and cymbals join the orchestra.', ''),
        ('1700s–c. 1850', 'On Sundays in Congo Square, New Orleans, enslaved Africans drum and dance.', 'X3'),
        ('1812', 'Charles Ashworth prints a drum manual and calls the exercises “rudiments”.', 'X1'),
        ('late 1800s', 'Double drumming: one player covers two drums, with no pedal.', 'X2'),
        ('1909', 'In Chicago, William F. Ludwig patents the first bass drum pedal to sell widely.', 'W9'),
        ('1910s–20s', '“Trap” kits gather woodblocks, cowbells and Chinese <span style="white-space:nowrap">tom-toms</span> around one drummer, and '
                      'Baby Dodds of New Orleans becomes one of the first great kit players.', 'W14'),
        ('c. 1926', 'The floor-level “low-boy” cymbals are raised to stick height, and the hi-hat is born.', 'W10'),
        ('1930s', 'Jo Jones, with Count Basie, moves the time from bass drum to hi-hat.', 'X4'),
        ('1933', 'American drummers agree on thirteen essential rudiments, with thirteen more by 1936.', 'W3, W4'),
        ('1935', 'George Lawrence Stone publishes <i>Stick Control</i>; page one is singles, doubles and '
                 'paradiddles.', 'W1–W6'),
        ('1937', 'Gene Krupa’s tom-toms on “Sing, Sing, Sing”, one of the first long drum solos on record.', 'G5'),
        ('c. 1940', 'Kenny Clarke moves the time to the ride and drops “bombs” on the bass drum: the sound of '
                    'bebop.', 'X4'),
        ('1949', 'Earl Palmer’s backbeat on “The Fat Man”.', 'D10, D11, X5'),
        ('1955', 'The Bo Diddley beat makes a clave rhythm famous in rock and roll.', 'X8'),
        ('1957', 'Remo’s Weather King: the first successful plastic drumhead.', ''),
        ('1959', '“Take Five” puts 5/4 on the radio.', 'X12'),
        ('1969–70', 'Two short breaks are recorded and then sampled for ever after: Clyde Stubblefield’s on '
                 '“Funky Drummer” and Gregory Coleman’s on “Amen, Brother”.', 'D23'),
        ('1972', 'Steve Reich writes <i>Clapping Music</i>.', 'X14'),
        ('1973', 'Earl Young puts the bass drum on every beat of “The Love I Lost”, and disco has its pulse.', 'D12'),
        ('1980', 'The Roland TR-808, and the Linn LM-1: the first drum machine built from recordings of real '
                 'drums.', 'X15'),
        ('1984', 'The Percussive Arts Society publishes 40 International Drum Rudiments.', 'W1–W8'),
    ]
    tl = '<div class="tl">' + ''.join(
        f'<div class="e"><div class="y">{y}</div><div class="t">{t}'
        f'{" <span class=go>→ " + g + "</span>" if g else ""}</div></div>' for y, t, g in T)
    tl += '<div class="e you"><div class="y">Today</div><div class="t"><span>You, starting on page 4.</span></div></div></div>'
    P.append(dict(tag='Where it comes from', title='A short history of hitting things.', pack=True, stack=True,
                  style='--tlgap:1.9mm;--gap:5mm' if short else '--tlgap:3mm;--gap:7mm',
                  intro='Each line in this book was somebody’s new idea once. Follow an arrow to the line where '
                        'you can play it.',
                  items=[html(tl),
                         box('Hear it',
                             '<p>Six records. Listen only to the drums, as if the rest of the band had gone home.</p>'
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
    P.append(dict(tag='The log', title='Keep a record.', pack=True,
                  intro='Write the tempo down each time. In a month you can look back and watch the numbers climb.',
                  items=[html(log)]))

    # ------------------------------------------------------------------ 18 blank
    P.append(dict(tag='Yours', title='Room for your own.', pack=True, style='--gap:7mm',
                  intro='Grids for your own beats and staves for your own lines, with margins for your teacher’s '
                        'handwriting.',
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
                  intro='Two show-off pieces from the app, one for the dance floor and one for Detroit. Learn '
                        'one and play it for somebody.',
                  items=[show['S3'], show['S4']]))

    # ------------------------------------------------------------------ 20 the visualizer, full bleed
    P.append(dict(full='photo', html=(
        '<img class="shot" src="../src/assets/viz.jpg" alt="">'
        '<div class="pad"><div class="caption">'
        '<p>The bass drum breathes<br>and the snare bites.</p></div></div>')))

    # ------------------------------------------------------------------ 21 the companion app
    phones = ''.join(
        f'<figure><img src="../src/assets/phone-{name}.jpg" alt=""><figcaption><b>{title}</b> {line}</figcaption></figure>'
        for name, title, line in (('page', 'The page.', 'Press play and hear the line at your tempo.'),
                                  ('kit', 'The kit.', 'Tap a drum and its name lights up.'),
                                  ('book', 'The book.', 'Every line in here, and 36 more.')))
    P.append(dict(tag='The app', title='The companion app.', pack=True,
                  intro='This book with sound. It’s free, needs no account, and works on a phone or a laptop.',
                  items=[html(
                      f'<div class="companion"><div class="code">{qr.svg(URL, 52 if short else 58)}'
                      f'<div class="url">{SITE}</div><div class="hint">Point a phone camera here</div></div>'
                      '<div class="does">'
                      '<p><b>Hear it.</b> Every line plays itself, at whatever tempo you pick.</p>'
                      '<p><b>Play it.</b> There’s a kit under your fingers, or you can plug in an electronic one.</p>'
                      '<p><b>It listens.</b> Prop the phone by your kit and it will tell you when you rush or drag.</p>'
                      '<p><b>It glows.</b> The visualiser turns every hit into light.</p>'
                      '</div></div>'),
                      html(f'<div class="phones">{phones}</div>')]))

    # ------------------------------------------------------------------ 22 colophon
    P.append(dict(tag='Small print', title='Who did what.',
                  intro='It took a teacher, a learner, several centuries of drummers and a great deal of hitting '
                        'things.',
                  items=[html(
                      '<div class="colophon thanks"><p class="big">Dedicated to Rahul.</p>'
                      '<p>Teacher, and the reason these notes exist: every page began at one of Rahul’s lessons. '
                      '<b>instagram.com/rahul.fl_</b></p></div>'), html(
                      '<div class="colophon">'
                      '<div class="cols">'
                      '<div><h3>Yours to copy</h3>'
                      '<p class="loud">Please print it, change it and hand it out. The more copies, the better.</p>'
                      '<p>The words and music are <b>CC BY-SA 4.0</b>: share and adapt them, even for money, as long '
                      'as you credit this book and share alike. The code is <b>GPL-3.0</b>.</p>'
                      f'<p>The source, the PDFs and every change are at <b>{REPO}</b></p>'
                      '<h3>Made by</h3>'
                      f'<p><b>Amit</b> (layogtima), layogtima.com. Every exercise in it is original.</p>'
                      f'<p>This is the <b>{editions.name().lower()}</b>, and this file was made on {editions.made()}. '
                      'The edition is also on the back cover, and the app lists every edition and what changed, '
                      'so you can tell whether your copy is the latest.</p>'
                      '<h3>Sounds in the app</h3>'
                      '<p>The wood kit comes from the Versilian Community Sample Library (public domain, CC0), and '
                      'the drum machines from sample banks shared by the Strudel project.</p>'
                      '<h3>Type and pictures</h3>'
                      '<p>Set in Avenir Next and Georgia. The painted kit was made with an AI image tool. '
                      'This licence covers neither.</p></div>'
                      '<div><h3>Borrowed from</h3>'
                      '<p>Swiss and Basel drum corps. Charles Ashworth. William F. Ludwig. Baby Dodds and the '
                      'New Orleans second line. Jo Jones. Gene Krupa. Kenny Clarke. Earl Palmer. Bo Diddley. '
                      'Joe Morello. Clyde Stubblefield. Gregory Coleman. Earl Young. Steve Reich.</p>'
                      '<p>Afro-Cuban clave. Carnatic konnakol. Brazilian samba. Japanese taiko. '
                      'Carlton Barrett and Jamaican reggae. Detroit soul. Disco.</p>'
                      '<h3>Made with AI, checked by a human</h3>'
                      '<p>AI tools helped write the code, draft the words and paint the kit, all to Amit’s '
                      'direction. Amit plays every exercise and reads every page before it goes in.</p>'
                      f'<p class="loud">Found a wrong note? Please open an issue at {REPO}.</p></div>'
                      '</div></div>')]))

    # ------------------------------------------------------------------ 23 inside back
    P.append(dict(full='coral', html=(
        '<div class="pad"><div class="outro">'
        '<p>Now close<br>the book,</p>'
        '<p style="color:#fff;margin-top:7mm">and play something<br>that isn’t in it.</p>'
        '<p class="sm">You never needed permission, but here it is anyway.</p></div></div>')))

    # ------------------------------------------------------------------ 24 back cover
    bar = [[PLUM, YELLOW, PLUM, YELLOW]]
    P.append(dict(full='purple back', html=(
        f'<div class="pad"><div class="top">{dots(bar, r=6, step=16)}</div>'
        '<img class="kitpaint" src="../src/assets/kit-painted.png" alt="">'
        '<div class="outro"><p class="big1">From<br>the top.</p>'
        '<p class="sm">Hit things. On time.</p></div>'
        f'<div class="qrback">{qr.svg(URL, 24)}<div>{SITE}</div><div class="ed">{editions.stamp()}</div></div></div>')))
    return P
