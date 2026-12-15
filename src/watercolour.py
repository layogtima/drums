"""Watercolour for the page, drawn as vectors so it prints sharp at any size.

A drop is a wobbly round of pigment with a paler bloom inside it and a darker rim where the
paint pooled as it dried, which is what makes a circle read as watercolour. A wash is a few
large, faint drops bled across a full-colour page. Each is seeded, so the book comes out the
same every time it is built.
"""

import math
import random


def _rgb(hex_colour):
    h = hex_colour.lstrip('#')
    return [int(h[i:i + 2], 16) for i in (0, 2, 4)]


def _hex(rgb):
    return '#' + ''.join(f'{max(0, min(255, round(c))):02x}' for c in rgb)


def shade(colour, f):
    """Darker, as pigment is where it pools."""
    return _hex([c * f for c in _rgb(colour)])


def tint(colour, f):
    """Paler, as pigment is where the water pushed it away."""
    return _hex([c + (255 - c) * f for c in _rgb(colour)])


def blob(cx, cy, r, rnd, wobble=0.045, n=60):
    """A closed, smooth, slightly irregular round: a few low ripples on the radius."""
    ripples = [(k, rnd.uniform(0.35, 1) * wobble / k ** 0.5, rnd.uniform(0, 2 * math.pi)) for k in range(3, 10)]
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        rr = r * (1 + sum(a * math.sin(k * t + p) for k, a, p in ripples))
        pts.append((cx + rr * math.cos(t), cy + rr * math.sin(t)))
    mids = [((pts[i][0] + pts[(i + 1) % n][0]) / 2, (pts[i][1] + pts[(i + 1) % n][1]) / 2) for i in range(n)]
    d = [f'M{mids[-1][0]:.2f} {mids[-1][1]:.2f}']
    d += [f'Q{pts[i][0]:.2f} {pts[i][1]:.2f} {mids[i][0]:.2f} {mids[i][1]:.2f}' for i in range(n)]
    return ''.join(d) + 'Z'


def drop(cx, cy, r, colour, seed):
    """One drop of paint, as SVG elements: three glazes laid slightly apart, a paler middle where
    the water pushed the pigment out, and a darker rim where it pooled as it dried. No gradients
    or ids, so any number of drops can share a page."""
    rnd = random.Random(seed)
    out = []
    last = ''
    for k in range(3):
        jx, jy = rnd.uniform(-0.03, 0.03) * r, rnd.uniform(-0.03, 0.03) * r
        last = blob(cx + jx, cy + jy, r * (1 - 0.02 * k), rnd, wobble=0.028)
        out.append(f'<path d="{last}" fill="{colour}" fill-opacity="0.6"/>')
    hx, hy = rnd.uniform(-0.16, 0.12) * r, rnd.uniform(-0.18, 0.08) * r
    pale = tint(colour, 0.5)
    for f in (0.8, 0.6, 0.4):
        out.append(f'<path d="{blob(cx + hx * (1 - f), cy + hy * (1 - f), r * f, rnd, wobble=0.07)}" '
                   f'fill="{pale}" fill-opacity="0.09"/>')
    out.append(f'<path d="{last}" fill="none" stroke="{shade(colour, 0.74)}" stroke-opacity="0.34" '
               f'stroke-width="{r * 0.035:.2f}"/>')
    return ''.join(out)


def wash(w, h, strokes, seed):
    """Faint, large drops bled across a page w x h (mm): strokes are (x, y, r, colour, opacity), in mm."""
    rnd = random.Random(seed)
    out = [f'<svg class="wash" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" preserveAspectRatio="none">']
    for x, y, r, colour, opacity in strokes:
        out.append(f'<path d="{blob(x, y, r, rnd, wobble=0.12)}" fill="{colour}" fill-opacity="{opacity}"/>')
        # A second, smaller pass of the same colour: washes are laid in layers.
        out.append(f'<path d="{blob(x + rnd.uniform(-0.2, 0.2) * r, y + rnd.uniform(-0.2, 0.2) * r, r * 0.62, rnd, wobble=0.16)}" '
                   f'fill="{colour}" fill-opacity="{opacity * 0.8:.3f}"/>')
    return ''.join(out) + '</svg>'
