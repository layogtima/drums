"""Every edition of the book, newest last.

Before a new printing, add an entry here and rebuild: the number goes on the back cover and the
colophon, with the moment the file was made, so anyone holding a copy can tell which one it is.
The app lists them all, with what changed: keep that to a line, the changes that matter.
"""

import datetime

EDITIONS = [
    dict(number=1, date='2026-12-14', what='The first printing.'),
    dict(number=2, date='2026-12-15', what='New dedication. Warmer words. Watercolour, and the painted kit.'),
]

CURRENT = EDITIONS[-1]
MADE = datetime.datetime.now().astimezone()

ORDINALS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth']


def long_date(iso):
    d = datetime.date.fromisoformat(iso)
    return f'{d.day} {d:%B %Y}'


def name(e=CURRENT):
    n = e['number']
    return f'{ORDINALS[n - 1]} edition' if n <= len(ORDINALS) else f'Edition {n}'


def made():
    """When this file was made, to the minute: two printings of one edition can still be told apart."""
    return f'{MADE.day} {MADE:%B %Y}, {MADE:%H:%M} {MADE:%Z}'.strip()


def stamp():
    """The short line for the back cover."""
    return f'Edition {CURRENT["number"]} · {MADE:%d.%m.%Y %H:%M}'
