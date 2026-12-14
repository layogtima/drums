"""A small QR code encoder: byte mode, versions 1 to 10, standard library only.

Follows the QR code standard (ISO/IEC 18004) the way Project Nayuki's reference encoder
lays it out. Used for the one address the booklet prints, so it keeps to what that needs.
`svg()` draws the code as squares, the way content.dots() draws circles.
"""

# Error-correction codewords per block, and number of blocks, by level then version (index 0 unused).
ECC_PER_BLOCK = {
    'L': (-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18),
    'M': (-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26),
    'Q': (-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24),
    'H': (-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28),
}
BLOCKS = {
    'L': (-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4),
    'M': (-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5),
    'Q': (-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8),
    'H': (-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8),
}
FORMAT_LEVEL = {'L': 1, 'M': 0, 'Q': 3, 'H': 2}


def _raw_modules(ver):
    n = (16 * ver + 128) * ver + 64
    if ver >= 2:
        a = ver // 7 + 2
        n -= (25 * a - 10) * a - 55
        if ver >= 7:
            n -= 36
    return n


def _data_codewords(ver, lvl):
    return _raw_modules(ver) // 8 - ECC_PER_BLOCK[lvl][ver] * BLOCKS[lvl][ver]


def _mul(x, y):
    z = 0
    for i in range(7, -1, -1):
        z = (z << 1) ^ ((z >> 7) * 0x11D)
        z ^= ((y >> i) & 1) * x
    return z


def _divisor(degree):
    out = [0] * (degree - 1) + [1]
    root = 1
    for _ in range(degree):
        for j in range(degree):
            out[j] = _mul(out[j], root)
            if j + 1 < degree:
                out[j] ^= out[j + 1]
        root = _mul(root, 0x02)
    return out


def _remainder(data, div):
    out = [0] * len(div)
    for b in data:
        factor = b ^ out.pop(0)
        out.append(0)
        for i, c in enumerate(div):
            out[i] ^= _mul(c, factor)
    return out


def _bits(val, n):
    return [(val >> i) & 1 for i in range(n - 1, -1, -1)]


def _align_positions(ver, size):
    if ver == 1:
        return []
    a = ver // 7 + 2
    step = (ver * 4 + a * 2 + 1) // (a * 2 - 2) * 2
    out = [6]
    pos = size - 7
    for _ in range(a - 1):
        out.insert(1, pos)
        pos -= step
    return out


class QR:
    def __init__(self, text, level='M'):
        data = text.encode('utf-8')
        for ver in range(1, 11):
            cap = _data_codewords(ver, level) * 8
            if 4 + (8 if ver < 10 else 16) + 8 * len(data) <= cap:
                break
        else:
            raise ValueError('too long for versions 1 to 10')
        self.ver, self.level = ver, level
        self.size = n = ver * 4 + 17
        self.m = [[False] * n for _ in range(n)]
        self.fn = [[False] * n for _ in range(n)]

        # Bits: byte mode, count, the bytes, terminator, then pad to a whole codeword and fill.
        bits = _bits(0b0100, 4) + _bits(len(data), 8 if ver < 10 else 16)
        for b in data:
            bits += _bits(b, 8)
        bits += [0] * min(4, cap - len(bits))
        bits += [0] * (-len(bits) % 8)
        pad = 0xEC
        while len(bits) < cap:
            bits += _bits(pad, 8)
            pad ^= 0xEC ^ 0x11
        words = [int(''.join(map(str, bits[i:i + 8])), 2) for i in range(0, len(bits), 8)]

        self._functions()
        self._place(self._interleave(words))
        best = None
        for mask in range(8):
            self._mask(mask)
            self._format(mask)
            score = self._penalty()
            if best is None or score < best[0]:
                best = (score, mask)
            self._mask(mask)  # masking twice undoes it
        self._mask(best[1])
        self._format(best[1])
        self.mask = best[1]

    # ── function patterns ──────────────────────────────────────────────────
    def _set(self, x, y, dark):
        self.m[y][x] = dark
        self.fn[y][x] = True

    def _functions(self):
        n = self.size
        for i in range(n):
            self._set(6, i, i % 2 == 0)
            self._set(i, 6, i % 2 == 0)
        for cx, cy in ((3, 3), (n - 4, 3), (3, n - 4)):
            for dy in range(-4, 5):
                for dx in range(-4, 5):
                    x, y = cx + dx, cy + dy
                    if 0 <= x < n and 0 <= y < n:
                        d = max(abs(dx), abs(dy))
                        self._set(x, y, d not in (2, 4))
        pos = _align_positions(self.ver, n)
        last = len(pos) - 1
        for i, ay in enumerate(pos):
            for j, ax in enumerate(pos):
                if (i, j) in ((0, 0), (0, last), (last, 0)):
                    continue
                for dy in range(-2, 3):
                    for dx in range(-2, 3):
                        self._set(ax + dx, ay + dy, max(abs(dx), abs(dy)) != 1)
        self._format(0)  # reserve the format areas; the real bits come later
        if self.ver >= 7:
            rem = self.ver
            for _ in range(12):
                rem = (rem << 1) ^ ((rem >> 11) * 0x1F25)
            v = self.ver << 12 | rem
            for i in range(18):
                bit = (v >> i) & 1 == 1
                a, b = n - 11 + i % 3, i // 3
                self._set(a, b, bit)
                self._set(b, a, bit)

    def _format(self, mask):
        data = FORMAT_LEVEL[self.level] << 3 | mask
        rem = data
        for _ in range(10):
            rem = (rem << 1) ^ ((rem >> 9) * 0x537)
        v = (data << 10 | rem) ^ 0x5412
        bit = lambda i: (v >> i) & 1 == 1
        n = self.size
        for i in range(6):
            self._set(8, i, bit(i))
        self._set(8, 7, bit(6))
        self._set(8, 8, bit(7))
        self._set(7, 8, bit(8))
        for i in range(9, 15):
            self._set(14 - i, 8, bit(i))
        for i in range(8):
            self._set(n - 1 - i, 8, bit(i))
        for i in range(8, 15):
            self._set(8, n - 15 + i, bit(i))
        self._set(8, n - 8, True)

    # ── data ───────────────────────────────────────────────────────────────
    def _interleave(self, data):
        ver, lvl = self.ver, self.level
        nblocks, ecclen = BLOCKS[lvl][ver], ECC_PER_BLOCK[lvl][ver]
        raw = _raw_modules(ver) // 8
        nshort = nblocks - raw % nblocks
        shortlen = raw // nblocks
        div = _divisor(ecclen)
        blocks, k = [], 0
        for i in range(nblocks):
            take = shortlen - ecclen + (0 if i < nshort else 1)
            dat = data[k:k + take]
            k += take
            ecc = _remainder(dat, div)
            if i < nshort:
                dat = dat + [0]
            blocks.append(dat + ecc)
        out = []
        for i in range(len(blocks[0])):
            for j, b in enumerate(blocks):
                if i != shortlen - ecclen or j >= nshort:
                    out.append(b[i])
        return out

    def _place(self, words):
        n, i = self.size, 0
        right = n - 1
        while right >= 1:
            if right == 6:
                right = 5
            for vert in range(n):
                for j in range(2):
                    x = right - j
                    up = ((right + 1) & 2) == 0
                    y = n - 1 - vert if up else vert
                    if not self.fn[y][x] and i < len(words) * 8:
                        self.m[y][x] = (words[i >> 3] >> (7 - (i & 7))) & 1 == 1
                        i += 1
            right -= 2

    def _mask(self, mask):
        f = (
            lambda x, y: (x + y) % 2 == 0,
            lambda x, y: y % 2 == 0,
            lambda x, y: x % 3 == 0,
            lambda x, y: (x + y) % 3 == 0,
            lambda x, y: (x // 3 + y // 2) % 2 == 0,
            lambda x, y: x * y % 2 + x * y % 3 == 0,
            lambda x, y: (x * y % 2 + x * y % 3) % 2 == 0,
            lambda x, y: ((x + y) % 2 + x * y % 3) % 2 == 0,
        )[mask]
        for y in range(self.size):
            for x in range(self.size):
                if not self.fn[y][x] and f(x, y):
                    self.m[y][x] = not self.m[y][x]

    def _penalty(self):
        n, m = self.size, self.m
        score = 0
        lines = [m[y] for y in range(n)] + [[m[y][x] for y in range(n)] for x in range(n)]
        finder_a = [True, False, True, True, True, False, True, False, False, False, False]
        finder_b = finder_a[::-1]
        for line in lines:
            run, prev = 0, None
            for c in line:
                if c == prev:
                    run += 1
                else:
                    if run >= 5:
                        score += 3 + run - 5
                    run, prev = 1, c
            if run >= 5:
                score += 3 + run - 5
            padded = [False] * 4 + list(line) + [False] * 4
            for i in range(len(padded) - 10):
                w = padded[i:i + 11]
                if w == finder_a or w == finder_b:
                    score += 40
        for y in range(n - 1):
            for x in range(n - 1):
                c = m[y][x]
                if c == m[y][x + 1] == m[y + 1][x] == m[y + 1][x + 1]:
                    score += 3
        dark = sum(sum(r) for r in m)
        total = n * n
        k = (abs(dark * 20 - total * 10) + total - 1) // total - 1
        return score + k * 10


def svg(text, size_mm, dark='#421454', light='#FFFFFF', quiet=4, level='M'):
    """The code as an inline SVG, size_mm wide including its quiet zone."""
    q = QR(text, level)
    n = q.size + 2 * quiet
    rects = []
    for y in range(q.size):
        x = 0
        while x < q.size:
            if q.m[y][x]:
                start = x
                while x < q.size and q.m[y][x]:
                    x += 1
                rects.append(f'<rect x="{start + quiet}" y="{y + quiet}" width="{x - start}" height="1"/>')
            else:
                x += 1
    return (f'<svg class="qr" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n} {n}" '
            f'width="{size_mm}mm" height="{size_mm}mm" shape-rendering="crispEdges" role="img" '
            f'aria-label="QR code: {text}"><rect width="{n}" height="{n}" fill="{light}"/>'
            f'<g fill="{dark}">{"".join(rects)}</g></svg>')


if __name__ == '__main__':
    import sys
    q = QR(sys.argv[1] if len(sys.argv) > 1 else 'https://drums.layogtima.com')
    print(f'version {q.ver}, level {q.level}, mask {q.mask}, {q.size}x{q.size}')
    for row in q.m:
        print(''.join('██' if c else '  ' for c in row))
