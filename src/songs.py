"""Show-off pieces for the practice app. Not in the printed booklet.

Same notation and the same fields as content.py. Every piece is original: each is built on
a beat or a habit that belongs to everybody (the stomp and clap, four on the floor, snare on
all four, half-time, the surf beat, the train beat, three-then-two, the count-off, the
cha-cha-cha ending) and written to sound bigger than it is to count.
"""
from content import ex

END = 'c - -2 / b _ _2'      # one crash, bass drum under it, and let it ring
HO = '-8 h8 -8 h8 -8 h8 -8 h8'   # the hi-hat only between the beats
RO = '-8 r8 -8 r8 -8 r8 -8 r8'   # the same, on the ride
DOWN = 'sb8 s8 sb8 s8 tb8 t8 fb8 f8'   # down the kit, bass drum still on every beat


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
        dict(tag='Show off 3', title='Ways in. Ways out.',
             intro='How a song starts and how it stops is most of what people remember. '
                   'Short ones. Bolt them onto anything.',
             items=[
                 ex('S8', 'The Count-Off', 3, 'k - k - | k k k k | c - -2 / b _ _2', when='3 bars',
                    marks=[dict(bar=0, where='above', text='RIM')],
                    note='“One. Two. One, two, three, four.” Then everybody is in. '
                         'You are the only one who decides when.',
                    change='Count it out loud as well. Louder than feels polite.'),
                 ex('S9', 'Stairs', 3,
                    's8 s8 s8 s8 t8 t8 t8 t8 | f8 f8 f8 f8 >b >b | f8 f8 f8 f8 t8 t8 t8 t8 | '
                    f's8 s8 s8 s8 >sb - | {END}',
                    when='5 bars',
                    note='Down the kit, land on the bass drum, climb back up. Alternate hands, right first. '
                         'The toms are further apart than they look.',
                    change='Eyes closed. The kit does not move.'),
                 ex('S10', 'Drumroll, Please', 3, 's8*8 | s8*8 | >c - -2 / >b _ _2', when='3 bars',
                    marks=[dict(bar=0, text='p'), dict(hairpin='<', **{'from': (0, 0.3), 'to': (1, 3.6)}),
                           dict(bar=2, text='f')],
                    note='Two bars of even eighths that start as nothing and arrive as everything. '
                         'Then one hit. Look up.',
                    change='Stretch it to four bars. Hold the room.'),
                 ex('S11', 'Stop Time', 3,
                    'c8 h8 h8*6 / b s b s | h8*8 / b s b8 b8 s | >c - -2 / >b _ _2 | - s8 s8 >s >s | '
                    'c8 h8 h8*6 / b s b s | h8*8 / b s b8 b8 s | >c - >c - / >b _ >b _ | _2 >c - / >s8 s8 >s8 s8 >b _',
                    when='full kit, 8 bars', tempos=(60, 70, 80, 90, 100),
                    note='The band stops. You do not. Bar 3 is one hit and three beats of nerve. Count them.',
                    change='Leave bar 4 empty as well. Come back on the crash.'),
                 ex('S12', 'Cha-Cha-Cha', 3, 'h8*8 / b s b s | h8*8 / b s b8 b8 s | _2 _ >c / >sb - >s8 >s8 >b',
                    when='3 bars',
                    note='The oldest ending in show business: stop, then three hits. '
                         'The last one gets the crash.',
                    change='Play it after G1. Play it after everything.'),
                 ex('S13', 'False Ending', 3,
                    's8 s8 t8 t8 f8 f8 f8 f8 | c - -2 / b _ _2 | -2 -2 | s8 s8 t8 t8 f8 f8 f8 f8 | >c - >c - / >b _ >b _ | c - -2 / b _ _2',
                    when='6 bars',
                    marks=[dict(bar=2, where='above', text='WAIT')],
                    note='End it. Wait a whole bar. End it again, bigger. Works once per audience.',
                    change='Count the empty bar with your foot, not your face.'),
             ]),
        dict(tag='Show off 4', title='Borrowed beats.',
             intro='Rhythms older than anyone who plays them. Each one is a room: a porch, a dance hall, '
                   'a train. Learn the beat, then the room.',
             items=[
                 ex('S14', 'Hambone', 3,
                    'f -8 f8 - f / b b b b | - f f - / b b b b | f -8 f8 - f / b b b b | - f f - / b b b b | '
                    't -8 t8 - t / b b b b | - s s - / b b b b | '
                    f's8 s8 t8 t8 f8 f8 f8 f8 | {END}',
                    when='toms and bass, 8 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, where='above', text='THREE'), dict(bar=1, where='above', text='TWO')],
                    note='Three hits, then two. People slapped this on their knees long before it went on '
                         'a record. The bass drum walks underneath and never reacts.',
                    change='Say “shave and a hair-cut… two bits” over it. Same family.'),
                 ex('S15', 'Boom Bap', 3,
                    'c8 h8 h8*6 / b s -8 b8 s | h8*8 / b s -8 b8 s | h8*8 / b8 b8 s -8 b8 s | '
                    'h8*8 / b s -8 b8 s | c8 h8 h8*6 / b s -8 b8 s | h8*8 / b8 b8 s -8 b8 s | '
                    f'- s8 s8 - t8 f8 | {END}',
                    when='full kit, 8 bars', tempos=(60, 70, 80, 90),
                    note='The bass drum skips beat 3 and lands just after it. That gap is the whole style. '
                         'Head still. Nod only when it is right.',
                    change='Play it at 85 for four minutes. That is the job.'),
                 ex('S16', 'Freight Train', 3,
                    's8 s8 >s8 s8 s8 s8 >s8 s8 / b - b - | s8 s8 >s8 s8 s8 s8 >s8 s8 / b - b - | '
                    's8 s8 >s8 s8 s8 s8 >s8 s8 / b - b - | s8 s8 >s8 s8 s8 s8 >s8 s8 / b - b - | '
                    's8 s8 >s8 s8 s8 s8 >s8 s8 / b b b b | s8 s8 >s8 s8 s8 s8 >s8 s8 / b b b b | '
                    f'>s8 >s8 >s8 >s8 >s8 >s8 >s8 >s8 / b b b b | {END}',
                    when='snare and bass, 8 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, text='p'), dict(hairpin='<', **{'from': (0, 0.6), 'to': (3, 3.6)}),
                           dict(bar=4, text='f')],
                    note='All snare. The accents on 2 and 4 are the train; the quiet notes are the track. '
                         'Keep the quiet ones quiet.',
                    change='Brushes, if there are any in the house. Or play it on a newspaper.'),
                 ex('S17', 'Island Time', 3,
                    'h8*8 / -2 kb - | h8*8 / -2 kb - | h8*8 / -2 kb - | h8*8 / -2 kb b | '
                    'h8*8 / -2 kb - | h8*8 / -2 kb - | '
                    f't8 t8 - f8 f8 >s | {END}',
                    when='full kit, 8 bars', tempos=(60, 70, 80, 90),
                    marks=[dict(bar=0, where='above', text='RIM CLICK ON 3')],
                    note='Nothing on 1. Bass drum and rim click land together on 3 and the rest is air. '
                         'Lean back until it feels too slow. Now it is right.',
                    change='Put on Three Little Birds (about 75). Sit inside it.'),
                 ex('S18', 'Rolling Thunder', 3,
                    'f8 f8 f8 f8 t8 t8 >s / b - b - | f8 f8 t8 t8 f8 f8 >s / b - b - | '
                    'f8 f8 f8 f8 t8 t8 >s / b - b - | f8 f8 t8 t8 f8 f8 >s / b - b - | '
                    'f8*8 / b b b b | t8*8 / b b b b | '
                    f'>sf >sf >sf >sf | {END}',
                    when='toms, 8 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(hairpin='<', **{'from': (4, 0.3), 'to': (5, 3.6)}), dict(bar=6, text='ff')],
                    note='No cymbals until the last bar. The toms are the tune and the snare on 4 is '
                         'the full stop. Right hand leads.',
                    change='Swap every floor tom for the rack tom and back. Same sticking.'),
                 ex('S19', 'Waltz for Nobody', 3,
                    'r r r / b s s | r r r / b s s | r r r / b s s | r r r / b s8 s8 s | '
                    'c r r / b s s | r r r / b s s | t8 t8 f8 f8 >s | c - - / b _ _',
                    time=(3, 4), when='three in a bar, 8 bars', tempos=(60, 70, 80, 90, 100),
                    note='Three beats, not four. Boom, tick, tick. Play it gently enough and somebody '
                         'will try to dance.',
                    change='Make beat 1 heavy and the other two weightless.'),
                 ex('S20', 'Five’s Company', 3,
                    'h h h h h / b - s b s | h h h h h / b - s b s | h h h h h / b - s b s | '
                    'h h h h h / b - s b8 b8 s | c h h h h / b - s b s | h h h h h / b - s b s | '
                    's8 s8 s8 s8 t8 t8 f8 f8 >s | c - - -2 / b _ _ _2',
                    time=(5, 4), when='five in a bar, 8 bars', tempos=(60, 70, 80, 90),
                    note='Count “1 2 3, 1 2” and it stops being strange. People will not know why it '
                         'sounds clever. Do not tell them.',
                    change='Clap it for someone and ask them to find beat 1.'),
             ]),
        dict(tag='Show off 5', title='The long ones.',
             intro='Whole songs, start to finish, told in volume. Learn one until you can play it '
                   'while somebody talks to you.',
             items=[
                 ex('S21', 'Slow Burn', 3,
                    'b - b - | b - b - | h h h h / b - b - | h h h h / b - b - | '
                    'h h h h / b s b s | h h h h / b s b s | h8*8 / b s b s | h8*8 / b s b8 b8 s | '
                    'c8 h8 h8*6 / b s b8 b8 s | h8*8 / b s b8 b8 s | c8 r8 r8*6 / b s b8 b8 s | '
                    'r8*8 / b s b8 b8 s | s8*8 | s8 s8 s8 s8 t8 t8 f8 f8 | '
                    f'>sf - >sf >sf | {END}',
                    when='full kit, 16 bars', tempos=(60, 70, 80, 90),
                    marks=[dict(bar=0, text='p'), dict(bar=2, where='above', text='+ HI-HAT'),
                           dict(bar=4, where='above', text='+ SNARE'), dict(bar=6, where='above', text='TWICE AS BUSY'),
                           dict(bar=8, text='f'), dict(bar=10, where='above', text='RIDE'),
                           dict(hairpin='<', **{'from': (12, 0.3), 'to': (13, 3.6)}), dict(bar=14, text='ff')],
                    note='It starts with one drum and ends with all of them. Every two bars something joins. '
                         'Nothing ever leaves.',
                    change='Start so quietly that the first hi-hat is a surprise.'),
                 ex('S22', 'Quiet, Loud, Quiet', 3,
                    'h h h h / b k b k | h h h h / b k b k | h h h h / b k b k | h h h h / b k b8 b8 k | '
                    'c8 h8 h8*6 / b s b8 b8 s | h8*8 / b s b8 b8 s | c8 h8 h8*6 / b s b8 b8 s | '
                    's8 s8 s8 s8 t8 t8 f8 f8 | '
                    'c h h h / b k b k | h h h h / b k b k | h h h h / b k b k | h h h h / b k b8 b8 k | '
                    'c8 r8 r8*6 / b s b8 b8 s | r8*8 / b s b8 b8 s | '
                    f'>sf >sf >s8 >s8 >s8 >s8 | {END}',
                    when='full kit, 16 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, text='p'), dict(bar=0, where='above', text='RIM CLICK'), dict(bar=4, text='f'),
                           dict(bar=8, text='p'), dict(bar=8, where='above', text='RIM CLICK'), dict(bar=12, text='f'),
                           dict(bar=12, where='above', text='RIDE')],
                    note='Verse: a rim click, barely there. Chorus: everything. The hard part is bar 9, '
                         'dropping back to quiet. Anyone can get louder.',
                    change='Halve the verse volume again. Then again.'),
                 ex('S23', 'Call the Neighbours', 3,
                    'f8 f8 f8 f8 t8 t8 t8 t8 / b - b - | s8 s8 s8 s8 >s >s / b - b b | '
                    'f8 f8 f8 f8 t8 t8 t8 t8 / b - b - | t8 t8 f8 f8 >sb >sb | '
                    '>f f8 f8 >t t8 t8 / b b b b | >s s8 s8 >f f8 f8 / b b b b | '
                    '>f f8 f8 >t t8 t8 / b b b b | >sf - >sf - | '
                    'f8*8 / b b b b | t8*8 / b b b b | '
                    f'>s8 >s8 >s8 >s8 >sf >sf | {END}',
                    when='drums only, 12 bars', tempos=(60, 70, 80, 90),
                    marks=[dict(bar=0, text='f'), dict(bar=8, text='mf'),
                           dict(hairpin='<', **{'from': (8, 0.6), 'to': (9, 3.6)}), dict(bar=10, text='ff')],
                    note='Twelve bars, one cymbal, every drum you own. It is meant to be loud. '
                         'Close the window first. Or do not.',
                    change='Play it once at 60 with every note the same size. Much harder.'),
                 ex('S24', 'Greatest Hits', 3,
                    'c8 h8 h8*6 / b sb b sb | h8*8 / b sb b sb | h8*8 / b sb b sb | sb8 s8 sb8 s8 tb8 t8 fb8 f8 | '
                    'c8 h8 h8*6 / b - s - | h8*8 / b - s b | h8*8 / b - s - | t8 t8 t8 t8 f8 f8 f8 f8 | '
                    'c r r r / b s8 s8 b s | r r r r / b s8 s8 b s | r r r r / b s8 s8 b s | >s s8 s8 >s s8 s8 | '
                    'c8 h8 h8*6 / sb s sb s | h8*8 / sb s8 b8 sb s | '
                    f's8 s8 s8 s8 t8 t8 f8 f8 | {END}',
                    when='full kit, 16 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, where='above', text='DANCE FLOOR'), dict(bar=4, where='above', text='HALF-TIME'),
                           dict(bar=8, where='above', text='SURF'), dict(bar=12, where='above', text='DETROIT')],
                    note='A medley: four beats from these pages, four bars each, no stopping. '
                         'The fills are the doors between rooms. The tempo never moves, even when it feels like it.',
                    change='Shuffle the order. The fills still have to work.'),
                 ex('S25', 'Curtain Call', 3,
                    '>c - -2 / >b _ _2 | >c - >c - / >b _ >b _ | >c >c >c >c / >b >b >b >b | s8*8 | t8*8 | f8*8 | '
                    f'>sf >sf >sf >sf | {END}',
                    when='full kit, 8 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, text='f'), dict(bar=3, text='p'),
                           dict(hairpin='<', **{'from': (3, 0.8), 'to': (5, 3.6)}), dict(bar=6, text='ff')],
                    note='The ending that refuses to end. Hits, more hits, a roll round the whole kit, '
                         'four more hits, one last crash. Then bow.',
                    change='Hold the last crash until it is completely gone. Do not move before it is.'),
             ]),
        dict(tag='Show off 6', title='Dance floor.',
             intro="Glitterball's relatives. The bass drum walks a straight line all night. "
                   'Everything else dances round it.',
             items=[
                 ex('S26', 'Disco Nap', 3,
                    f'{HO} / b b b b | {HO} / b b b b | '
                    f'{HO} / b sb b sb | {HO} / b sb b sb | {HO} / b sb b sb | {HO} / b sb b sb | '
                    'b b b b | b b b b | sb sb sb sb | >sb8 >sb8 >sb8 >sb8 >sb8 >sb8 >sb8 >sb8 | '
                    f'c8 h8 -8 h8 -8 h8 -8 h8 / b sb b sb | {HO} / b sb b sb | {HO} / b sb b sb | {HO} / b sb b sb | '
                    f'{DOWN} | {END}',
                    when='full kit, 16 bars', tempos=(60, 70, 80, 90, 100, 110),
                    marks=[dict(bar=0, text='mf'), dict(bar=6, where='above', text='JUST THE FEET'), dict(bar=6, text='p'),
                           dict(hairpin='<', **{'from': (8, 0.3), 'to': (9, 3.6)}), dict(bar=10, text='f')],
                    note='The band drops out, the floor keeps moving, then everything comes back louder. '
                         'Bars 7 and 8 are the nap. Stay awake for them.',
                    change='Make the breakdown four bars. The comeback gets bigger.'),
                 ex('S27', 'Roller Rink', 3,
                    'h8 >h8 h8 >h8 h8 >h8 h8 >h8 / b b b b | h8 >h8 h8 >h8 h8 >h8 h8 >h8 / b b b b | '
                    'h8 >h8 h8 >h8 h8 >h8 h8 >h8 / b sb b sb | h8 >h8 h8 >h8 h8 >h8 h8 >h8 / b sb b sb | '
                    'h8 >h8 h8 >h8 h8 >h8 h8 >h8 / b sb b sb | h8 >h8 h8 >h8 h8 >h8 h8 >h8 / b sb b sb | '
                    'h8 >h8 h8 >h8 h8 >h8 h8 >h8 / b sb b sb | sb8 s8 s sb8 s8 s | '
                    'c8 >r8 r8 >r8 r8 >r8 r8 >r8 / b sb b sb | r8 >r8 r8 >r8 r8 >r8 r8 >r8 / b sb b sb | '
                    'r8 >r8 r8 >r8 r8 >r8 r8 >r8 / b sb b sb | r8 >r8 r8 >r8 r8 >r8 r8 >r8 / b sb b sb | '
                    'h8 >h8 h8 >h8 h8 >h8 h8 >h8 / b sb b sb | h8 >h8 h8 >h8 h8 >h8 h8 >h8 / b sb b sb | '
                    f's8 s8 t8 t8 f8 f8 sb | {END}',
                    when='full kit, 16 bars', tempos=(60, 70, 80, 90, 100, 110),
                    marks=[dict(bar=0, where='above', text='LEAN ON THE &'), dict(bar=8, where='above', text='RIDE')],
                    note='Every eighth on the hi-hat, but the ones between the beats lean harder. '
                         'That lean is the whole groove. The feet do nothing clever.',
                    change='Swap the lean: loud on the beat, soft on the &. Hear it go stiff.'),
                 ex('S28', 'Last Bus Home', 3,
                    f'{HO} / b b b b | {HO} / b b b b | {HO} / b kb b kb | {HO} / b kb b kb | '
                    'h8*8 / b kb b kb | h8*8 / b kb b kb | h8*8 / b kb b kb | h8*8 / b kb b8 b8 kb | '
                    f'{HO} / b sb b sb | {HO} / b sb b sb | {HO} / b sb b sb | sb8 s8 s8 s8 t8 t8 f8 f8 | '
                    f'{HO} / b kb b kb | {HO} / b kb b kb | b b b b | b - -2',
                    when='full kit, 16 bars', tempos=(60, 70, 80, 90, 100, 110),
                    marks=[dict(bar=0, text='mp'), dict(bar=2, where='above', text='RIM CLICK'),
                           dict(bar=8, text='f'), dict(bar=12, text='p'), dict(bar=15, where='above', text='GONE')],
                    note='Late-night house. A rim click where the clap would be, a real snare only in the middle, '
                         'and it fades out instead of crashing.',
                    change='Leave the last bar out. Just stop. See if anyone notices.'),
                 ex('S29', 'Glitter Again', 3,
                    f'{HO} / b sb b sb | {HO} / b sb b sb | {HO} / b sb b sb | tb8 t8 tb8 t8 fb8 f8 fb8 f8 | '
                    f'{HO} / b sb b sb | {HO} / b sb b sb | {HO} / b sb b sb | tb8 t8 tb8 t8 fb8 f8 fb8 f8 | '
                    'c8 r8 r8*6 / b sb b sb | r8*8 / b sb b sb | r8*8 / b sb b sb | tb8 t8 tb8 t8 fb8 f8 fb8 f8 | '
                    f'tb t8 t8 tb t8 t8 | fb f8 f8 fb f8 f8 | {DOWN} | {END}',
                    when='full kit, 16 bars', tempos=(60, 70, 80, 90, 100, 110),
                    marks=[dict(bar=0, where='above', text='THE SEQUEL'), dict(bar=12, where='above', text='TOMS'),
                           dict(hairpin='<', **{'from': (12, 0.3), 'to': (14, 3.6)})],
                    note='Glitterball, but every fourth bar the toms answer back. '
                         'The bass drum stays on every beat through all of it, toms included.',
                    change='Play Glitterball, then this, without stopping. That is a set.'),
                 ex('S30', 'The Drop', 3,
                    'b b b b | b b b b | b sb b sb | b sb b sb | '
                    'sb8 s8 sb8 s8 sb8 s8 sb8 s8 | >sb8 >sb8 >sb8 >sb8 >sb8 >sb8 >sb8 >sb8 | - - - - | '
                    f'c8 h8 -8 h8 -8 h8 -8 h8 / b sb b sb | {HO} / b sb b sb | {HO} / b sb b sb | {DOWN} | {END}',
                    when='full kit, 12 bars', tempos=(60, 70, 80, 90, 100, 110),
                    marks=[dict(bar=0, text='p'), dict(hairpin='<', **{'from': (2, 0.3), 'to': (5, 3.6)}),
                           dict(bar=6, where='above', text='HOLD YOUR BREATH'), dict(bar=7, text='ff')],
                    note='Six bars of getting louder, one bar of nothing, then everything at once. '
                         'The silent bar is the hardest one in the book. Count it out loud.',
                    change='Make the silent bar two bars. Watch who flinches.'),
                 ex('S31', 'Saturday Ride', 3,
                    'c8 r8 -8 r8 -8 r8 -8 r8 / b sb b sb | ' f'{RO} / b sb b sb | {RO} / b sb b sb | {RO} / b sb b8 b8 sb | '
                    'c8 r8 -8 r8 -8 r8 -8 r8 / b sb b sb | ' f'{RO} / b sb b sb | {RO} / b sb b sb | {DOWN} | '
                    'c8 r8 -8 r8 -8 r8 -8 r8 / b sb b sb | ' f'{RO} / b sb b sb | {RO} / b sb b sb | {RO} / b sb b8 b8 sb | '
                    'c8 r8 -8 r8 -8 r8 -8 r8 / b sb b sb | ' f'{RO} / b sb b sb | >sb8 s8 s8 >sb8 s8 s8 >sb8 s8 | {END}',
                    when='full kit, 16 bars', tempos=(60, 70, 80, 90, 100, 110),
                    marks=[dict(bar=0, where='above', text='RIDE ON THE &'), dict(bar=0, text='f')],
                    note='The ride between the beats, a crash every four bars. Bigger and shinier than the hi-hat, '
                         'same steps underneath.',
                    change='Hit the bell of the ride instead. Now it is a different club.'),
             ]),
        dict(tag='Show off 7', title='Soul.',
             intro="Motor City's cousins. The snare plays every beat like a tambourine with a grudge. "
                   'Even is everything.',
             items=[
                 ex('S32', 'Assembly Line', 3,
                    's s s s | s s s s | '
                    'h8*8 / sb sf sb sf | h8*8 / sb sf sb sf | h8*8 / sb sf sb sf | h8*8 / sb sf sb8 b8 sf | '
                    'h8*8 / sb sf sb sf | s8 s8 s8 s8 f f | '
                    'c r r r / sb sf sb sf | r r r r / sb sf sb sf | r r r r / sb sf sb sf | r r r r / sb sf sb8 b8 sf | '
                    f'h8*8 / sb sf sb sf | h8*8 / sb sf sb sf | sf8 sf8 sf8 sf8 >sf >sf | {END}',
                    when='full kit, 16 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, text='p'), dict(hairpin='<', **{'from': (0, 0.3), 'to': (1, 3.6)}),
                           dict(bar=2, text='f'), dict(bar=2, where='above', text='+ FLOOR TOM ON 2 AND 4'),
                           dict(bar=8, where='above', text='RIDE')],
                    note='Snare on all four, and the floor tom joins it on 2 and 4 so the backbeat lands twice as wide. '
                         'Every part arrives on time, every time. Hence the name.',
                    change='Drop the floor tom for a bar, then bring it back. Feel the floor fall away.'),
                 ex('S33', 'Early Shift', 3,
                    'h8*8 / sb s8 b8 sb s8 b8 | h8*8 / sb s8 b8 sb s8 b8 | h8*8 / sb s8 b8 sb s8 b8 | '
                    '>s8 s8 s8 >s8 s8 s8 >s8 s8 | '
                    'c r r r / sb s8 b8 sb s8 b8 | r r r r / sb s8 b8 sb s8 b8 | r r r r / sb s8 b8 sb s8 b8 | '
                    'r r r r / sb s8 b8 sb s8 s8 | '
                    f'h8*8 / sb s8 b8 sb s8 b8 | h8*8 / sb s8 b8 sb s8 b8 | s8 s8 t8 t8 f8 f8 f8 f8 | {END}',
                    when='full kit, 12 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, text='mf'), dict(bar=3, where='above', text='3 + 3 + 2'),
                           dict(bar=4, where='above', text='RIDE')],
                    note='Snare on every beat, and the bass drum sneaks in on the & of 2 and 4. '
                         'Those little kicks are what makes people nod.',
                    change='Move the sneaky kicks to the & of 1 and 3. Different nod.'),
                 ex('S34', 'Stomp Box', 3,
                    'b sf8 b8 b sf | b sf8 b8 b sf | '
                    'h h h h / b sf8 b8 b sf | h h h h / b sf8 b8 b sf | h h h h / b sf8 b8 b sf | '
                    'h h h h / b sf8 b8 b8 b8 sf | '
                    'c h h h / b sf8 b8 b sf | h h h h / b sf8 b8 b sf | h h h h / b sf8 b8 b sf | '
                    f'>sf - >sf - | sf8 sf8 sf8 sf8 f8 f8 f8 f8 | {END}',
                    when='full kit, 12 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, text='f'), dict(bar=0, where='above', text='SNARE + FLOOR TOM'),
                           dict(bar=9, where='above', text='STOP')],
                    note='Snare and floor tom together on 2 and 4, as one fat hit. Quarter notes on the hi-hat, '
                         'so the hands have room to land heavy.',
                    change='Play it at 60. Heavier. Then heavier than that.'),
                 ex('S35', 'Church Shoes', 3,
                    '- h - h / b s b8 b8 s | - h - h / b s b8 b8 s | - h - h / b s b8 b8 s | - h - h / b s b8 b8 >s | '
                    'h8*8 / b s b8 b8 s | h8*8 / b s b8 b8 s | h8*8 / b s b8 b8 s | s8 s8 t8 t8 f8 f8 >s | '
                    'c8 r8 r8*6 / b s b8 b8 s | r8*8 / b s b8 b8 s | r8*8 / b s b8 b8 s | r8*8 / b s b8 b8 s8 s8 | '
                    f'- h - h / b s b8 b8 s | - h - h / b s b8 b8 s | s8 s8 s8 s8 >sf >sf | {END}',
                    when='full kit, 16 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, text='mf'), dict(bar=0, where='above', text='HI-HAT = TAMBOURINE'),
                           dict(bar=8, text='f'), dict(bar=12, text='p')],
                    note='The hi-hat plays only on 2 and 4, like a tambourine in the back row. '
                         'Then the whole room stands up, then sits back down.',
                    change='Clap on 2 and 4 instead of playing the hi-hat. Yes, with your hands full.'),
                 ex('S36', 'Northern Floor', 3,
                    '>sb >sb >sb >sb | sb8 s8 sb8 s8 sb8 s8 sb8 s8 | '
                    'h8*8 / sb sb sb sb | h8*8 / sb sb sb sb | h8*8 / sb sb sb sb | h8*8 / sb sb sb8 s8 s8 s8 | '
                    f'c8 r8 r8*6 / sb sb sb sb | r8*8 / sb sb sb sb | r8*8 / sb sb sb sb | {DOWN} | '
                    f'>sb >sb >sb >sb | {END}',
                    when='full kit, 12 bars', tempos=(60, 70, 80, 90, 100, 110),
                    marks=[dict(bar=0, text='f'), dict(bar=2, where='above', text='EVERYTHING ON EVERY BEAT'),
                           dict(bar=6, where='above', text='RIDE')],
                    note='Bass drum and snare together on all four beats. Fast, flat out, built for '
                         'dancing until the morning bus. Even is everything.',
                    change='Push it up to 110. Keep every hit the same size at speed.'),
                 ex('S37', 'Backbeat Choir', 3,
                    'h h h h / b s b s | h h h h / b s b s | h c h c / b s b s | h c h c / b s b s | '
                    'h8 h8 c h8 h8 c / b s b8 b8 s | h8 h8 c h8 h8 c / b s b8 b8 s | '
                    f'>s >s >s8 >s8 >s8 >s8 | {END}',
                    when='full kit, 8 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, text='mf'), dict(bar=2, text='f'), dict(bar=2, where='above', text='CRASH ON THE BACKBEAT')],
                    note='The snare on 2 and 4 gets a crash on top of it, every time. '
                         'Loud, happy, and over in eight bars.',
                    change='Do it at a whisper. Crashes can be quiet. Ask a cymbal.'),
                 ex('S38', 'Doors Close at Two', 3,
                    'b b b b | b b b b | '
                    f'{HO} / b sb b sb | {HO} / b sb b sb | {HO} / b sb b sb | {DOWN} | '
                    'c8 h8 h8*6 / b sb b sb | h8*8 / b sb b sb | '
                    'c8 h8 h8*6 / sb s sb s | h8*8 / sb s8 b8 sb s | h8*8 / sb s8 b8 sb s | s8 s8 t8 t8 f f | '
                    'c r r r / sb s sb s | r r r r / sb s8 b8 sb s | r r r r / sb s8 b8 sb s | s8 s8 s8 s8 t8 t8 f8 f8 | '
                    f'c8 h8 -8 h8 -8 h8 -8 h8 / b sb b sb | {HO} / b sb b sb | {HO} / b sb b sb | {DOWN} | '
                    f'c8 r8 r8*6 / b sb b sb | r8*8 / b sb b sb | >sb >sb >sb8 >sb8 >sb8 >sb8 | {END}',
                    when='full kit, 24 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, where='above', text='DANCE FLOOR'), dict(bar=8, where='above', text='SOUL'),
                           dict(bar=16, where='above', text='DANCE FLOOR AGAIN'), dict(bar=22, text='ff')],
                    note='A whole night in 24 bars: the dance floor, a detour to Detroit, back to the floor, lights up. '
                         'The fills are the doors. The tempo never moves.',
                    change='Play it straight through twice. The second time, nobody is tired. Pretend.'),
             ]),
    ]
