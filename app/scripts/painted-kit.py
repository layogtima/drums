#!/usr/bin/env python3
"""The painted kit: pull the watercolour out of its SVG and save it as one transparent WebP
(for the app) and PNG (for the book).

The SVG (exported from Canva) holds no shapes, only two pictures: the painting itself and a
black-and-white cut-out of it. Here the cut-out becomes the painting's transparency. The app
cuts the result into layers itself (see PAINT in src/kit.ts).

Usage: python3 scripts/painted-kit.py path/to/kit.svg   (needs ffmpeg)
"""
import base64
import pathlib
import re
import subprocess
import sys
import tempfile

OUT = pathlib.Path(__file__).resolve().parent.parent / 'src' / 'assets' / 'kit-painted.webp'
PRINT = pathlib.Path(__file__).resolve().parent.parent.parent / 'src' / 'assets' / 'kit-painted.png'


def main(svg_path: str) -> None:
    svg = pathlib.Path(svg_path).read_text()
    pngs = re.findall(r'<image[^>]*xlink:href="data:image/png;base64,([^"]+)"', svg)
    if len(pngs) != 2:
        sys.exit(f'expected two pictures in the SVG (cut-out, painting), found {len(pngs)}')
    with tempfile.TemporaryDirectory() as tmp:
        mask, paint = pathlib.Path(tmp, 'mask.png'), pathlib.Path(tmp, 'paint.png')
        mask.write_bytes(base64.b64decode(pngs[0]))
        paint.write_bytes(base64.b64decode(pngs[1]))
        OUT.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(paint), '-i', str(mask),
                        '-filter_complex', '[1]format=gray[a];[0][a]alphamerge,format=rgba',
                        '-c:v', 'libwebp', '-lossless', '0', '-quality', '90', '-alpha_quality', '100',
                        str(OUT)], check=True)
        # The book prints it, so it gets a lossless copy too.
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(paint), '-i', str(mask),
                        '-filter_complex', '[1]format=gray[a];[0][a]alphamerge,format=rgba', str(PRINT)], check=True)
    print(f'wrote {OUT} ({OUT.stat().st_size // 1024} KB) and {PRINT} ({PRINT.stat().st_size // 1024} KB)')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
