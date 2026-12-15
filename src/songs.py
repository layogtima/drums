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
        dict(tag='Show off 1', title='Play these for someone.',
             intro='These are made to be watched. Each is easy to count and sounds harder than it is, '
                   'which is rather the idea. Learn one, then find an audience – a cat will do.',
             items=[
                 ex('S1', 'Two Bits', 3, 's s8 s8 s s | - sb sb -', tempos=(60, 70, 80, 90, 100),
                    when='2 bars',
                    note='Everybody knows this ending, so you can tack it on to almost anything.',
                    change='Try moving the first bar round the toms, but leave the last two hits where they are.'),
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
                    note='The stomp is the floor tom and bass drum together, and the clap is the snare. '
                         'In line 3 the feet keep their pattern and the hands add the hi-hat.',
                    change='Put on Queen’s We Will Rock You (about 81) and play lines 1 and 2 along with it.'),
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
                    note='The bass drum plays every beat, fills included; that’s what keeps people dancing. '
                         'In lines 1 and 2 the hi-hat plays only between the beats.',
                    change='A dance floor likes 110 to 125, so creep up five at a time.'),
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
                    note='The snare takes all four beats, as on so many sixties Detroit records. '
                         'The first two bars grow from a whisper to a shout.',
                    change='Keep every snare the same size – that evenness is the Detroit sound.'),
             ]),
        dict(tag='Show off 2', title='Bigger than they look.',
             intro='One slow and heavy, one fast and splashy, and one you mostly write yourself. '
                   'Where do pieces like these come apart? In the long notes, so count them right through.',
             items=[
                 ex('S5', 'Half-Time Hero', 3,
                    'c8 h8 h8*6 / b - s - | h8*8 / b - s b | h8*8 / b - s - | h8*8 / b b8 b8 s - | '
                    'c8 h8 h8*6 / b - s - | h8*8 / b - s b8 b8 | h8*8 / b - s - | t8 t8 t8 t8 f8 f8 f8 f8 | '
                    'c r r r / b - s - | r r r r / b - s b | r r r r / b b s - | r r r r / b - s8 s8 s8 s8 | '
                    f'c8 h8 h8*6 / b - s - | s8 s8 s8 s8 t8 t8 f8 f8 | >sf - >sf - | {END}',
                    when='full kit, 16 bars', tempos=(50, 60, 70, 80, 90),
                    marks=[dict(bar=0, text='f'), dict(bar=8, where='above', text='RIDE'),
                           dict(bar=12, where='above', text='HI-HAT'), dict(bar=14, text='ff')],
                    note='There’s one snare a bar, on 3, so it feels half as fast and twice as big. '
                         'Leave the gaps empty; they’re what makes it heavy.',
                    change='Try it at 60, as though it were the last song of the night.'),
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
                    note='The surf beat is bass drum, two snares, bass drum, snare: boom ba-da boom bap. '
                         'In the tom bars, alternate hands and start with the right.',
                    change='Say “boom ba-da boom bap” aloud for a whole line, then carry on saying it in your head.'),
                 ex('S7', 'The Big Finish', 3,
                    '>s s8 s8 >s s8 s8 | >t t8 t8 >f f8 f8 | s8 s8 t8 t8 f8 f8 b | >sf - >sf - | '
                    's8 s8 s8 s8 t8 t8 t8 t8 | f8 f8 f8 f8 b b | >s8 s8 >t8 t8 >f8 f8 b8 b8 | '
                    f'{END} | ? | ? | s8 s8 t8 t8 f8 f8 f8 f8 | {END}',
                    when='solo, 12 bars', tempos=(60, 70, 80, 90),
                    marks=[dict(bar=0, text='f'), dict(bar=8, where='above', text='YOURS')],
                    note='A solo with the difficult part written out for you. Bars 9 and 10 are blank and yours – '
                         'fill them, or leave them empty and look the audience in the eye.',
                    change='After the last crash, count four more beats before you move a muscle.'),
             ]),
        dict(tag='Show off 3', title='How to begin and end.',
             intro='What do people remember of a song? Mostly how it began and how it ended. '
                   'These are short, so you can bolt them onto anything.',
             items=[
                 ex('S8', 'The Count-Off', 3, 'k - k - | k k k k | c - -2 / b _ _2', when='3 bars',
                    marks=[dict(bar=0, where='above', text='RIM')],
                    note='“One… two… one, two, three, four,” and the whole band comes in together. '
                         'You’re the one who decides when.',
                    change='Count it aloud as you play, a little louder than feels polite.'),
                 ex('S9', 'Stairs', 3,
                    's8 s8 s8 s8 t8 t8 t8 t8 | f8 f8 f8 f8 >b >b | f8 f8 f8 f8 t8 t8 t8 t8 | '
                    f's8 s8 s8 s8 >sb - | {END}',
                    when='5 bars',
                    note='Walk down the kit, land on the bass drum and climb back up, alternating hands from the right. '
                         'The toms are further apart than they look.',
                    change='Then try it with your eyes shut.'),
                 ex('S10', 'Drumroll, Please', 3, 's8*8 | s8*8 | >c - -2 / >b _ _2', when='3 bars',
                    marks=[dict(bar=0, text='p'), dict(hairpin='<', **{'from': (0, 0.3), 'to': (1, 3.6)}),
                           dict(bar=2, text='f')],
                    note='Two bars of even eighths grow from almost nothing to as loud as you dare, '
                         'then comes one hit. That’s when you look up.',
                    change='Stretch it to four bars and make them wait.'),
                 ex('S11', 'Stop Time', 3,
                    'c8 h8 h8*6 / b s b s | h8*8 / b s b8 b8 s | >c - -2 / >b _ _2 | - s8 s8 >s >s | '
                    'c8 h8 h8*6 / b s b s | h8*8 / b s b8 b8 s | >c - >c - / >b _ >b _ | _2 >c - / >s8 s8 >s8 s8 >b _',
                    when='full kit, 8 bars', tempos=(60, 70, 80, 90, 100),
                    note='In bar 3 everyone stops after one hit, and you keep counting through three silent beats.',
                    change='Leave bar 4 empty too, and come back in on the crash.'),
                 ex('S12', 'Cha-Cha-Cha', 3, 'h8*8 / b s b s | h8*8 / b s b8 b8 s | _2 _ >c / >sb - >s8 >s8 >b',
                    when='3 bars',
                    note='A favourite ending in show business: the band stops, then three hits, '
                         'with the crash saved for the last.',
                    change='Play it after G1, then after everything.'),
                 ex('S13', 'False Ending', 3,
                    's8 s8 t8 t8 f8 f8 f8 f8 | c - -2 / b _ _2 | -2 -2 | s8 s8 t8 t8 f8 f8 f8 f8 | >c - >c - / >b _ >b _ | c - -2 / b _ _2',
                    when='6 bars',
                    marks=[dict(bar=2, where='above', text='WAIT')],
                    note='You end it, wait a whole bar, then end it again, bigger. It fools each audience only once.',
                    change='Count the empty bar with your foot, and keep a straight face.'),
             ]),
        dict(tag='Show off 4', title='Borrowed beats.',
             intro='These rhythms are older than anyone playing them, and each comes from a place – '
                   'a porch, a dance hall, a railway line. Learn the beat, then where it lived.',
             items=[
                 ex('S14', 'Hambone', 3,
                    'f -8 f8 - f / b b b b | - f f - / b b b b | f -8 f8 - f / b b b b | - f f - / b b b b | '
                    't -8 t8 - t / b b b b | - s s - / b b b b | '
                    f's8 s8 t8 t8 f8 f8 f8 f8 | {END}',
                    when='toms and bass, 8 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, where='above', text='THREE'), dict(bar=1, where='above', text='TWO')],
                    note='Three hits, then two. People slapped this on their knees and chest long before anyone '
                         'recorded it. The bass drum walks steadily underneath and pays it no attention.',
                    change='Say “shave and a haircut… two bits” over it. Hear the family likeness?'),
                 ex('S15', 'Boom Bap', 3,
                    'c8 h8 h8*6 / b s -8 b8 s | h8*8 / b s -8 b8 s | h8*8 / b8 b8 s -8 b8 s | '
                    'h8*8 / b s -8 b8 s | c8 h8 h8*6 / b s -8 b8 s | h8*8 / b8 b8 s -8 b8 s | '
                    f'- s8 s8 - t8 f8 | {END}',
                    when='full kit, 8 bars', tempos=(60, 70, 80, 90),
                    note='The bass drum skips beat 3 and lands just after it; that little gap gives hip hop its lope. '
                         'Keep your head still until it feels right, then nod.',
                    change='Hold it at 85 for four minutes, which is the whole job.'),
                 ex('S16', 'Freight Train', 3,
                    's8 s8 >s8 s8 s8 s8 >s8 s8 / b - b - | s8 s8 >s8 s8 s8 s8 >s8 s8 / b - b - | '
                    's8 s8 >s8 s8 s8 s8 >s8 s8 / b - b - | s8 s8 >s8 s8 s8 s8 >s8 s8 / b - b - | '
                    's8 s8 >s8 s8 s8 s8 >s8 s8 / b b b b | s8 s8 >s8 s8 s8 s8 >s8 s8 / b b b b | '
                    f'>s8 >s8 >s8 >s8 >s8 >s8 >s8 >s8 / b b b b | {END}',
                    when='snare and bass, 8 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, text='p'), dict(hairpin='<', **{'from': (0, 0.6), 'to': (3, 3.6)}),
                           dict(bar=4, text='f')],
                    note='Both hands stay on the snare. The accents on 2 and 4 are the train and the soft notes '
                         'are the track, so keep the soft ones soft.',
                    change='If there are brushes in the house, use them; if not, try it on a newspaper.'),
                 ex('S17', 'Island Time', 3,
                    'h8*8 / -2 kb - | h8*8 / -2 kb - | h8*8 / -2 kb - | h8*8 / -2 kb b | '
                    'h8*8 / -2 kb - | h8*8 / -2 kb - | '
                    f't8 t8 - f8 f8 >s | {END}',
                    when='full kit, 8 bars', tempos=(60, 70, 80, 90),
                    marks=[dict(bar=0, where='above', text='RIM CLICK ON 3')],
                    note='Nothing on 1. Bass drum and rim click land together on 3 – the one drop, in reggae – '
                         'and the rest is air. Lean back until it feels too slow; that’s right.',
                    change='Put on Three Little Birds (about 75) and settle right into it.'),
                 ex('S18', 'Rolling Thunder', 3,
                    'f8 f8 f8 f8 t8 t8 >s / b - b - | f8 f8 t8 t8 f8 f8 >s / b - b - | '
                    'f8 f8 f8 f8 t8 t8 >s / b - b - | f8 f8 t8 t8 f8 f8 >s / b - b - | '
                    'f8*8 / b b b b | t8*8 / b b b b | '
                    f'>sf >sf >sf >sf | {END}',
                    when='toms, 8 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(hairpin='<', **{'from': (4, 0.3), 'to': (5, 3.6)}), dict(bar=6, text='ff')],
                    note='There are no cymbals until the last bar; the toms carry the tune and the snare on 4 is '
                         'the full stop. The right hand leads.',
                    change='Swap the floor tom and the rack tom everywhere, keeping the same sticking.'),
                 ex('S19', 'Waltz for Nobody', 3,
                    'r r r / b s s | r r r / b s s | r r r / b s s | r r r / b s8 s8 s | '
                    'c r r / b s s | r r r / b s s | t8 t8 f8 f8 >s | c - - / b _ _',
                    time=(3, 4), when='three in a bar, 8 bars', tempos=(60, 70, 80, 90, 100),
                    note='Three beats in a bar: boom, tick, tick. Play it gently enough and somebody '
                         'will try to waltz.',
                    change='Lean on beat 1 and let the other two float.'),
                 ex('S20', 'Five’s Company', 3,
                    'h h h h h / b - s b s | h h h h h / b - s b s | h h h h h / b - s b s | '
                    'h h h h h / b - s b8 b8 s | c h h h h / b - s b s | h h h h h / b - s b s | '
                    's8 s8 s8 s8 t8 t8 f8 f8 >s | c - - -2 / b _ _ _2',
                    time=(5, 4), when='five in a bar, 8 bars', tempos=(60, 70, 80, 90),
                    note='Count “1 2 3, 1 2”, the split Take Five uses, and five stops feeling strange. '
                         'Listeners hear something clever without knowing what.',
                    change='Clap it for a friend and ask them to find beat 1.'),
             ]),
        dict(tag='Show off 5', title='The long ones.',
             intro='Whole songs, start to finish, that tell their story in loud and soft. '
                   'Learn one well enough to play it while somebody chats to you.',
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
                    note='It begins with one drum and ends with all of them. Every two bars something new joins in, '
                         'and nothing ever leaves.',
                    change='Start so quietly that the first hi-hat comes as a surprise.'),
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
                    note='The verse is a rim click, barely there; the chorus is everything. Which part is hardest? '
                         'Bar 9, where you drop back to quiet. Getting louder is easy.',
                    change='Halve the verse volume, and then halve it again.'),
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
                    note='Twelve bars, one cymbal and every drum you own. It’s meant to be loud, '
                         'so you might close the window first (or you might not).',
                    change='Try it at 60 with every note the same size. It’s harder than it sounds.'),
                 ex('S24', 'Greatest Hits', 3,
                    'c8 h8 h8*6 / b sb b sb | h8*8 / b sb b sb | h8*8 / b sb b sb | sb8 s8 sb8 s8 tb8 t8 fb8 f8 | '
                    'c8 h8 h8*6 / b - s - | h8*8 / b - s b | h8*8 / b - s - | t8 t8 t8 t8 f8 f8 f8 f8 | '
                    'c r r r / b s8 s8 b s | r r r r / b s8 s8 b s | r r r r / b s8 s8 b s | >s s8 s8 >s s8 s8 | '
                    'c8 h8 h8*6 / sb s sb s | h8*8 / sb s8 b8 sb s | '
                    f's8 s8 s8 s8 t8 t8 f8 f8 | {END}',
                    when='full kit, 16 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, where='above', text='DANCE FLOOR'), dict(bar=4, where='above', text='HALF-TIME'),
                           dict(bar=8, where='above', text='SURF'), dict(bar=12, where='above', text='DETROIT')],
                    note='A medley of four beats from these pages, four bars each, with no stops. The fills are the '
                         'doors from one room to the next, and the tempo stays put even when it feels as if it’s moving.',
                    change='Shuffle the order, and make the fills still work.'),
                 ex('S25', 'Curtain Call', 3,
                    '>c - -2 / >b _ _2 | >c - >c - / >b _ >b _ | >c >c >c >c / >b >b >b >b | s8*8 | t8*8 | f8*8 | '
                    f'>sf >sf >sf >sf | {END}',
                    when='full kit, 8 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, text='f'), dict(bar=3, text='p'),
                           dict(hairpin='<', **{'from': (3, 0.8), 'to': (5, 3.6)}), dict(bar=6, text='ff')],
                    note='This is the ending that won’t end: hits, more hits, a roll round the whole kit, '
                         'four more hits and one last crash. Then take your bow.',
                    change='Let the last crash ring until it has completely gone, and don’t move until it has.'),
             ]),
        dict(tag='Show off 6', title='Dance floor.',
             intro='These are Glitterball’s relatives. The bass drum walks a straight line all night long, '
                   'and everything else dances round it.',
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
                    note='The band drops out while the floor keeps moving, then everything comes back louder. '
                         'Bars 7 and 8 are the nap, so stay awake through them.',
                    change='Stretch the breakdown to four bars and the comeback feels bigger.'),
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
                    note='The hi-hat plays every eighth, but the ones between the beats lean a little harder, and that '
                         'lean is what makes it skate. The feet keep things simple.',
                    change='Swap the lean, loud on the beat and soft on the &, and listen to it stiffen.'),
                 ex('S28', 'Last Bus Home', 3,
                    f'{HO} / b b b b | {HO} / b b b b | {HO} / b kb b kb | {HO} / b kb b kb | '
                    'h8*8 / b kb b kb | h8*8 / b kb b kb | h8*8 / b kb b kb | h8*8 / b kb b8 b8 kb | '
                    f'{HO} / b sb b sb | {HO} / b sb b sb | {HO} / b sb b sb | sb8 s8 s8 s8 t8 t8 f8 f8 | '
                    f'{HO} / b kb b kb | {HO} / b kb b kb | b b b b | b - -2',
                    when='full kit, 16 bars', tempos=(60, 70, 80, 90, 100, 110),
                    marks=[dict(bar=0, text='mp'), dict(bar=2, where='above', text='RIM CLICK'),
                           dict(bar=8, text='f'), dict(bar=12, text='p'), dict(bar=15, where='above', text='GONE')],
                    note='Late-night house: a rim click where the clap would be, a real snare only in the middle, '
                         'and a fade at the end in place of a crash.',
                    change='Leave out the last bar and simply stop. Does anyone notice?'),
                 ex('S29', 'Glitter Again', 3,
                    f'{HO} / b sb b sb | {HO} / b sb b sb | {HO} / b sb b sb | tb8 t8 tb8 t8 fb8 f8 fb8 f8 | '
                    f'{HO} / b sb b sb | {HO} / b sb b sb | {HO} / b sb b sb | tb8 t8 tb8 t8 fb8 f8 fb8 f8 | '
                    'c8 r8 r8*6 / b sb b sb | r8*8 / b sb b sb | r8*8 / b sb b sb | tb8 t8 tb8 t8 fb8 f8 fb8 f8 | '
                    f'tb t8 t8 tb t8 t8 | fb f8 f8 fb f8 f8 | {DOWN} | {END}',
                    when='full kit, 16 bars', tempos=(60, 70, 80, 90, 100, 110),
                    marks=[dict(bar=0, where='above', text='THE SEQUEL'), dict(bar=12, where='above', text='TOMS'),
                           dict(hairpin='<', **{'from': (12, 0.3), 'to': (14, 3.6)})],
                    note='It’s Glitterball again, except that every fourth bar the toms answer back. '
                         'The bass drum stays on every beat throughout, even under the toms.',
                    change='Play Glitterball and then this without stopping, and you have a set.'),
                 ex('S30', 'The Drop', 3,
                    'b b b b | b b b b | b sb b sb | b sb b sb | '
                    'sb8 s8 sb8 s8 sb8 s8 sb8 s8 | >sb8 >sb8 >sb8 >sb8 >sb8 >sb8 >sb8 >sb8 | - - - - | '
                    f'c8 h8 -8 h8 -8 h8 -8 h8 / b sb b sb | {HO} / b sb b sb | {HO} / b sb b sb | {DOWN} | {END}',
                    when='full kit, 12 bars', tempos=(60, 70, 80, 90, 100, 110),
                    marks=[dict(bar=0, text='p'), dict(hairpin='<', **{'from': (2, 0.3), 'to': (5, 3.6)}),
                           dict(bar=6, where='above', text='HOLD YOUR BREATH'), dict(bar=7, text='ff')],
                    note='Six bars of getting louder, one bar of nothing, then everything at once. Why is the silent '
                         'bar so hard? Because your hands want to fill it, so count it out loud.',
                    change='Stretch the silence to two bars and see who flinches.'),
                 ex('S31', 'Saturday Ride', 3,
                    'c8 r8 -8 r8 -8 r8 -8 r8 / b sb b sb | ' f'{RO} / b sb b sb | {RO} / b sb b sb | {RO} / b sb b8 b8 sb | '
                    'c8 r8 -8 r8 -8 r8 -8 r8 / b sb b sb | ' f'{RO} / b sb b sb | {RO} / b sb b sb | {DOWN} | '
                    'c8 r8 -8 r8 -8 r8 -8 r8 / b sb b sb | ' f'{RO} / b sb b sb | {RO} / b sb b sb | {RO} / b sb b8 b8 sb | '
                    'c8 r8 -8 r8 -8 r8 -8 r8 / b sb b sb | ' f'{RO} / b sb b sb | >sb8 s8 s8 >sb8 s8 s8 >sb8 s8 | {END}',
                    when='full kit, 16 bars', tempos=(60, 70, 80, 90, 100, 110),
                    marks=[dict(bar=0, where='above', text='RIDE ON THE &'), dict(bar=0, text='f')],
                    note='The ride plays between the beats, with a crash every four bars – shinier than the hi-hat, '
                         'with the same steps underneath.',
                    change='Play on the bell of the ride instead and you’re in a different club.'),
             ]),
        dict(tag='Show off 7', title='Soul.',
             intro='Motor City’s cousins, where the snare plays every beat like a tambourine with a grudge. '
                   'Keep it even and the rest follows.',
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
                    note='The snare plays all four beats and the floor tom joins it on 2 and 4, so the backbeat lands '
                         'twice as wide. Every part arrives on time, like cars off a Detroit assembly line.',
                    change='Drop the floor tom for a bar and feel the floor fall away, then bring it back.'),
                 ex('S33', 'Early Shift', 3,
                    'h8*8 / sb s8 b8 sb s8 b8 | h8*8 / sb s8 b8 sb s8 b8 | h8*8 / sb s8 b8 sb s8 b8 | '
                    '>s8 s8 s8 >s8 s8 s8 >s8 s8 | '
                    'c r r r / sb s8 b8 sb s8 b8 | r r r r / sb s8 b8 sb s8 b8 | r r r r / sb s8 b8 sb s8 b8 | '
                    'r r r r / sb s8 b8 sb s8 s8 | '
                    f'h8*8 / sb s8 b8 sb s8 b8 | h8*8 / sb s8 b8 sb s8 b8 | s8 s8 t8 t8 f8 f8 f8 f8 | {END}',
                    when='full kit, 12 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, text='mf'), dict(bar=3, where='above', text='3 + 3 + 2'),
                           dict(bar=4, where='above', text='RIDE')],
                    note='The snare plays every beat while the bass drum sneaks in on the & of 2 and 4. '
                         'Why do people nod? Mostly because of those little kicks.',
                    change='Move the sneaky kicks to the & of 1 and 3, and the nod changes.'),
                 ex('S34', 'Stomp Box', 3,
                    'b sf8 b8 b sf | b sf8 b8 b sf | '
                    'h h h h / b sf8 b8 b sf | h h h h / b sf8 b8 b sf | h h h h / b sf8 b8 b sf | '
                    'h h h h / b sf8 b8 b8 b8 sf | '
                    'c h h h / b sf8 b8 b sf | h h h h / b sf8 b8 b sf | h h h h / b sf8 b8 b sf | '
                    f'>sf - >sf - | sf8 sf8 sf8 sf8 f8 f8 f8 f8 | {END}',
                    when='full kit, 12 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, text='f'), dict(bar=0, where='above', text='SNARE + FLOOR TOM'),
                           dict(bar=9, where='above', text='STOP')],
                    note='Snare and floor tom strike together on 2 and 4 as one fat hit. The hi-hat stays in quarter '
                         'notes, which leaves your hands room to land heavily.',
                    change='Play it at 60, heavier, and then heavier still.'),
                 ex('S35', 'Church Shoes', 3,
                    '- h - h / b s b8 b8 s | - h - h / b s b8 b8 s | - h - h / b s b8 b8 s | - h - h / b s b8 b8 >s | '
                    'h8*8 / b s b8 b8 s | h8*8 / b s b8 b8 s | h8*8 / b s b8 b8 s | s8 s8 t8 t8 f8 f8 >s | '
                    'c8 r8 r8*6 / b s b8 b8 s | r8*8 / b s b8 b8 s | r8*8 / b s b8 b8 s | r8*8 / b s b8 b8 s8 s8 | '
                    f'- h - h / b s b8 b8 s | - h - h / b s b8 b8 s | s8 s8 s8 s8 >sf >sf | {END}',
                    when='full kit, 16 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, text='mf'), dict(bar=0, where='above', text='HI-HAT = TAMBOURINE'),
                           dict(bar=8, text='f'), dict(bar=12, text='p')],
                    note='The hi-hat plays only on 2 and 4, like a tambourine in the back row of a gospel choir. '
                         'Then the whole room stands up, and later sits down again.',
                    change='Clap on 2 and 4 in place of the hi-hat – yes, with sticks in your hands.'),
                 ex('S36', 'Northern Floor', 3,
                    '>sb >sb >sb >sb | sb8 s8 sb8 s8 sb8 s8 sb8 s8 | '
                    'h8*8 / sb sb sb sb | h8*8 / sb sb sb sb | h8*8 / sb sb sb sb | h8*8 / sb sb sb8 s8 s8 s8 | '
                    f'c8 r8 r8*6 / sb sb sb sb | r8*8 / sb sb sb sb | r8*8 / sb sb sb sb | {DOWN} | '
                    f'>sb >sb >sb >sb | {END}',
                    when='full kit, 12 bars', tempos=(60, 70, 80, 90, 100, 110),
                    marks=[dict(bar=0, text='f'), dict(bar=2, where='above', text='EVERYTHING ON EVERY BEAT'),
                           dict(bar=6, where='above', text='RIDE')],
                    note='Bass drum and snare together on all four beats, fast and flat out, like the soul records '
                         'northern England danced to all night. Keep every beat even.',
                    change='Push it up to 110 and keep every hit the same size at that speed.'),
                 ex('S37', 'Backbeat Choir', 3,
                    'h h h h / b s b s | h h h h / b s b s | h c h c / b s b s | h c h c / b s b s | '
                    'h8 h8 c h8 h8 c / b s b8 b8 s | h8 h8 c h8 h8 c / b s b8 b8 s | '
                    f'>s >s >s8 >s8 >s8 >s8 | {END}',
                    when='full kit, 8 bars', tempos=(60, 70, 80, 90, 100),
                    marks=[dict(bar=0, text='mf'), dict(bar=2, text='f'), dict(bar=2, where='above', text='CRASH ON THE BACKBEAT')],
                    note='From bar 3, every snare on 2 and 4 gets a crash on top of it. '
                         'It’s loud and happy, and over in eight bars.',
                    change='Try it at a whisper; a crash can be quiet too, if you ask it nicely.'),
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
                    note='A night out in 24 bars: the dance floor, a detour to Detroit, back to the floor, then the '
                         'lights come up. The fills are the doors, and the tempo never moves.',
                    change='Play it straight through twice, and on the second time round pretend nobody is tired.'),
             ]),
    ]
