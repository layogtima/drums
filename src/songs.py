"""Show-off pieces for the practice app. Not in the printed booklet.

Same notation and the same fields as content.py. Every piece is original: each is built on
a beat that belongs to everybody (the stomp and clap, four on the floor, snare on all four,
half-time, the surf beat) and written to sound bigger than it is to count.
"""
from content import ex

END = 'c - -2 / b _ _2'      # one crash, bass drum under it, and let it ring


def pages():
    return [
        dict(tag='Show off 1', title='Play it for someone.',
             intro='Pieces built to be watched. Nothing here is hard to count. All of it is hard to fake. '
                   'Learn one, find an audience. A cat counts.',
             items=[
                 ex('S1', 'Two Bits', 3, 's s8 s8 s s | - sb sb -', tempos=(60, 70, 80, 90, 100),
                    when='2 bars',
                    note='The ending everybody knows. Stick it on the end of anything.',
                    change='Move the first bar round the toms. Keep the last two hits where they are.'),
                 ex('S2', 'Stadium', 3,
                    'fb8 fb8 s fb8 fb8 s | fb8 fb8 s fb8 fb8 s | fb8 fb8 s fb8 fb8 s | fb8 fb8 s fb8 fb8 >s | '
                    '>fb8 fb8 >s >fb8 fb8 >s | >fb8 fb8 >s >fb8 fb8 >s | >fb8 fb8 >s >fb8 fb8 >s | '
                    's8 s8 s8 s8 t8 t8 f8 f8 | '
                    'c8 h8 h8*6 / b8 b8 s b8 b8 s | h8*8 / b8 b8 s b8 b8 s | '
                    'h8*8 / b8 b8 s b8 b8 s | h8*8 / b8 b8 s b8 b8 s | '
                    'c8 r8 r8*6 / b8 b8 s b8 b8 s | r8*8 / b8 b8 s b8 b8 s | '
                    f's8 s8 t8 t8 f8 f8 f8 f8 | {END}',
                    when='full kit, 16 bars', tempos=(60, 70, 80, 90),
                    marks=[dict(bar=0, where='above', text='STOMP, STOMP, CLAP'), dict(bar=0, text='mf'),
                           dict(bar=4, text='f'), dict(bar=8, where='above', text='HI-HAT'),
                           dict(bar=12, where='above', text='RIDE')],
                    note='Floor tom and bass drum together are the stomp. The snare is the clap. '
                         'Line 3 keeps the same feet and adds the hands.',
                    change='Put on We Will Rock You (about 81) and play lines 1 and 2 with it.'),
                 ex('S3', 'Glitterball', 3,
                    'b b b b | b b b b | '
                    '-8 h8 -8 h8 -8 h8 -8 h8 / b b b b | -8 h8 -8 h8 -8 h8 -8 h8 / b b b b | '
                    '-8 h8 -8 h8 -8 h8 -8 h8 / b sb b sb | -8 h8 -8 h8 -8 h8 -8 h8 / b sb b sb | '
                    '-8 h8 -8 h8 -8 h8 -8 h8 / b sb b sb | sb8 s8 sb8 s8 tb8 t8 fb8 f8 | '
                    'c8 h8 h8*6 / b sb b sb | h8*8 / b sb b sb | h8*8 / b sb b sb | h8*8 / b sb b8 b8 sb | '
                    f'c8 r8 r8*6 / b sb b sb | r8*8 / b sb b sb | sb8 s8 sb8 s8 tb8 t8 fb8 f8 | {END}',
                    when='full kit, 16 bars', tempos=(60, 70, 80, 90, 100, 110),
                    marks=[dict(bar=0, where='above', text='FOUR ON THE FLOOR'),
                           dict(bar=2, where='above', text='HI-HAT ON THE &'),
                           dict(bar=12, where='above', text='RIDE')],
                    note='The bass drum never stops: every beat, start to finish, fills included. '
                         'In lines 1 and 2 the hi-hat only plays between the beats.',
                    change='A dance floor wants 110 to 125. Get there five at a time.'),
                 ex('S4', 'Motor City', 3,
                    's s s s | s s s8 s8 s8 s8 | '
                    'c8 h8 h8*6 / sb s sb s | h8*8 / sb s sb s | h8*8 / sb s8 b8 sb s | h8*8 / sb s sb s8 s8 | '
                    'h8*8 / sb s8 b8 sb s | s8 s8 t8 t8 f f | '
                    'c r r r / sb s sb s | r r r r / sb s8 b8 sb s | r r r r / sb s sb s | '
                    'r r r r / sb s8 b8 sb s8 s8 | '
                    f'c8 h8 h8*6 / sb s sb s | h8*8 / sb s8 b8 sb s | s8 s8 s8 s8 t8 t8 f8 f8 | {END}',
                    when='full kit, 16 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, text='p'), dict(hairpin='<', **{'from': (0, 0.3), 'to': (1, 3.6)}),
                           dict(bar=2, text='f'), dict(bar=8, where='above', text='RIDE'),
                           dict(bar=12, where='above', text='HI-HAT')],
                    note='Snare on all four beats, the way Detroit made it in the sixties. '
                         'The first two bars start as a whisper and arrive as a shout.',
                    change='Keep every snare the same size. That is the whole sound.'),
             ]),
        dict(tag='Show off 2', title='Bigger than it looks.',
             intro='Slow and heavy, fast and splashy, and one that is mostly yours. '
                   'Count the long notes all the way through. That is where it falls apart.',
             items=[
                 ex('S5', 'Half-Time Hero', 3,
                    'c8 h8 h8*6 / b - s - | h8*8 / b - s b | h8*8 / b - s - | h8*8 / b b8 b8 s - | '
                    'c8 h8 h8*6 / b - s - | h8*8 / b - s b8 b8 | h8*8 / b - s - | t8 t8 t8 t8 f8 f8 f8 f8 | '
                    'c r r r / b - s - | r r r r / b - s b | r r r r / b b s - | r r r r / b - s8 s8 s8 s8 | '
                    f'c8 h8 h8*6 / b - s - | s8 s8 s8 s8 t8 t8 f8 f8 | >sf - >sf - | {END}',
                    when='full kit, 16 bars', tempos=(50, 60, 70, 80, 90),
                    marks=[dict(bar=0, text='f'), dict(bar=8, where='above', text='RIDE'),
                           dict(bar=12, where='above', text='HI-HAT'), dict(bar=14, text='ff')],
                    note='One snare a bar, on 3. It sounds half as fast and twice as big. '
                         'Do not fill the gaps. The gaps are the point.',
                    change='Play it at 60 and make it sound like the last song of the night.'),
                 ex('S6', 'Surf’s Up', 3,
                    '>f8 f8 f8 f8 >f8 f8 f8 f8 | >f8 f8 f8 f8 >t8 t8 >s8 s8 | '
                    'c r r r / b s8 s8 b s | r r r r / b s8 s8 b s | r r r r / b s8 s8 b s | '
                    'r r r r / b s8 s8 b8 b8 s | '
                    '>f8 f8 f8 f8 >f8 f8 f8 f8 | s8 s8 s8 s8 >s >s | '
                    'c8 r8 r8*6 / b s8 s8 b s | r8*8 / b s8 s8 b s | r8*8 / b s8 s8 b s | '
                    'r8*8 / b s8 s8 b8 b8 s | '
                    f'>f8 f8 >t8 t8 >f8 f8 >t8 t8 | >s8 s8 >t8 t8 >f8 f8 f8 f8 | >s s8 s8 >s s8 s8 | {END}',
                    when='full kit, 16 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, where='above', text='FLOOR TOM'), dict(bar=2, where='above', text='RIDE'),
                           dict(bar=8, where='above', text='RIDE, TWICE AS BUSY')],
                    note='The surf beat: bass, two snares, bass, snare. Boom, ba-da, boom, bap. '
                         'The tom bars alternate hands, right first.',
                    change='Say “boom ba-da boom bap” out loud for a whole line. Then stop saying it.'),
                 ex('S7', 'The Big Finish', 3,
                    '>s s8 s8 >s s8 s8 | >t t8 t8 >f f8 f8 | s8 s8 t8 t8 f8 f8 b | >sf - >sf - | '
                    's8 s8 s8 s8 t8 t8 t8 t8 | f8 f8 f8 f8 b b | >s8 s8 >t8 t8 >f8 f8 b8 b8 | '
                    f'{END} | ? | ? | s8 s8 t8 t8 f8 f8 f8 f8 | {END}',
                    when='solo, 12 bars', tempos=(60, 70, 80, 90),
                    marks=[dict(bar=0, text='f'), dict(bar=8, where='above', text='YOURS')],
                    note='A solo with the hard part written for you. Bars 9 and 10 are blank: '
                         'fill them, or leave them empty and stare at the audience.',
                    change='Play the last crash, then count four more beats before you move.'),
             ]),
    ]
