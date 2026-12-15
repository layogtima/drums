"""Props for the book: single pieces of the painted kit, cut out with soft edges like a watercolour
vignette, so a page can carry the drum it is about.

Run after app/scripts/painted-kit.py has written src/assets/kit-painted.png:
    python3 src/props.py      (needs ffmpeg)
"""

import pathlib
import subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent
KIT = ROOT / 'src' / 'assets' / 'kit-painted.png'
OUT = ROOT / 'src' / 'assets' / 'props'

# name: (x, y, w, h) in the painting (1084 x 742), and how far in the fade starts (0-1).
CROPS = {
    'snare': (190, 225, 265, 245, 0.62),
    'pedals': (60, 520, 580, 222, 0.6),
    'hihat': (0, 120, 250, 190, 0.62),
    'crash': (110, 0, 330, 160, 0.66),
    'ride': (705, 10, 360, 170, 0.66),
    'toms': (390, 90, 390, 260, 0.62),
    'floor': (690, 240, 300, 380, 0.62),
    'kick': (370, 300, 360, 442, 0.6),
}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (x, y, w, h, keep) in CROPS.items():
        fade = 1 - keep
        # Fully kept inside `keep`, fading to nothing at the crop's edge, round like a vignette.
        alpha = f"alpha(X,Y)*clip((1-hypot((X-W/2)/(W/2),(Y-H/2)/(H/2)))/{fade:.2f},0,1)"
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(KIT), '-vf',
                        f"crop={w}:{h}:{x}:{y},format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='{alpha}'",
                        '-frames:v', '1', str(OUT / f'{name}.png')], check=True)
        print('wrote', (OUT / f'{name}.png').relative_to(ROOT))


if __name__ == '__main__':
    main()
