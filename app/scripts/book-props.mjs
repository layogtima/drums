// Props for the book: single instruments cut cleanly out of the painted kit.
//
// The painting already has a transparent background, so each outline only has to be
// right where an instrument touches another one; everywhere else the painting's own
// edge is the outline. Outlines are in the painting's pixels (1084 x 742).
//
//   node scripts/book-props.mjs        (after scripts/painted-kit.py; writes src/assets/props/)

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const KIT = resolve(ROOT, 'src/assets/kit-painted.png');
const OUT = resolve(ROOT, 'src/assets/props');

// A drum seen from above and in front: its top head, its shell, its bottom hoop.
const drum = (cx, top, bottom, rx, ry) => [
  { ell: [cx, top, rx, ry, 0] },
  { rect: [cx - rx, top, cx + rx, bottom] },
  { ell: [cx, bottom, rx, ry, 0] },
];

const PIECES = {
  snare: { add: drum(318, 304, 386, 113, 36) },
  tom1: { add: drum(483, 157, 250, 84, 43) },
  tom2: { add: drum(665, 176, 272, 92, 45), cut: [{ ell: [831, 329, 124, 46, 0] }] },
  toms: { add: [...drum(483, 157, 250, 84, 43), ...drum(665, 176, 272, 92, 45)], cut: [{ ell: [831, 329, 124, 46, 0] }] },
  floor: {
    add: [
      ...drum(831, 329, 552, 124, 45),
      // its legs: two bent at the foot, two behind
      { poly: [737, 550, 750, 550, 749, 650, 725, 690, 722, 708, 708, 708, 710, 688, 738, 645] },
      { poly: [934, 520, 950, 520, 950, 650, 975, 688, 983, 716, 962, 716, 962, 690, 937, 652] },
      { rect: [832, 588, 905, 650] },
    ],
  },
  kick: {
    add: [
      { ell: [547, 500, 152, 154, 0] },
      // the pedal, in front of the head and below it
      {
        poly: [
          440, 724, 448, 704, 468, 684, 484, 636, 516, 604, 536, 604, 552, 644, 578, 638, 580, 662, 532, 682, 500, 708, 496, 734, 452, 740,
        ],
      },
    ],
  },
  hihat: {
    add: [
      { ell: [121, 225, 123, 33, 0] },
      { rect: [112, 76, 145, 200] },
      // the stand, fading away under the cymbals
      { rect: [111, 250, 135, 320], fade: [272, 320] },
    ],
  },
  crash: {
    add: [
      {
        poly: [
          136, 18, 150, 4, 250, 1, 330, 10, 390, 50, 403, 80, 400, 100, 370, 116, 330, 120, 280, 110, 240, 100, 200, 84, 160, 62, 138, 42,
        ],
      },
    ],
  },
  ride: {
    add: [
      {
        poly: [
          730, 100, 745, 82, 780, 65, 858, 46, 860, 24, 884, 24, 886, 42, 960, 38, 1005, 36, 1017, 48, 1005, 68, 960, 95, 900, 115, 860,
          127, 800, 126, 760, 118, 735, 110,
        ],
      },
    ],
  },
};

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage();
  const src = `data:image/png;base64,${readFileSync(KIT).toString('base64')}`;
  const out = await page.evaluate(
    async ({ src, pieces }) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const W = img.naturalWidth;
      const H = img.naturalHeight;
      const shape = (ctx, p) => {
        ctx.beginPath();
        if (p.ell) ctx.ellipse(p.ell[0], p.ell[1], p.ell[2], p.ell[3], (p.ell[4] * Math.PI) / 180, 0, Math.PI * 2);
        else if (p.rect) ctx.rect(p.rect[0], p.rect[1], p.rect[2] - p.rect[0], p.rect[3] - p.rect[1]);
        else {
          ctx.moveTo(p.poly[0], p.poly[1]);
          for (let i = 2; i < p.poly.length; i += 2) ctx.lineTo(p.poly[i], p.poly[i + 1]);
          ctx.closePath();
        }
      };
      const result = {};
      for (const [name, piece] of Object.entries(pieces)) {
        const mask = new OffscreenCanvas(W, H);
        const m = mask.getContext('2d');
        for (const p of piece.add) {
          if (p.fade) {
            const g = m.createLinearGradient(0, p.fade[0], 0, p.fade[1]);
            g.addColorStop(0, '#fff');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            m.fillStyle = g;
          } else m.fillStyle = '#fff';
          shape(m, p);
          m.fill();
        }
        m.globalCompositeOperation = 'destination-out';
        for (const p of piece.cut ?? []) {
          shape(m, p);
          m.fill();
        }
        const c = new OffscreenCanvas(W, H);
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        ctx.globalCompositeOperation = 'destination-in';
        // A touch of softness on the cut, so it reads as paint and not as scissors.
        ctx.filter = 'blur(0.7px)';
        ctx.drawImage(mask, 0, 0);
        ctx.filter = 'none';
        // Trim to what is left.
        const data = ctx.getImageData(0, 0, W, H).data;
        let x0 = W,
          y0 = H,
          x1 = 0,
          y1 = 0;
        for (let y = 0; y < H; y++)
          for (let x = 0; x < W; x++)
            if (data[(y * W + x) * 4 + 3] > 8) {
              if (x < x0) x0 = x;
              if (x > x1) x1 = x;
              if (y < y0) y0 = y;
              if (y > y1) y1 = y;
            }
        const pad = 2;
        x0 = Math.max(0, x0 - pad);
        y0 = Math.max(0, y0 - pad);
        x1 = Math.min(W - 1, x1 + pad);
        y1 = Math.min(H - 1, y1 + pad);
        const t = new OffscreenCanvas(x1 - x0 + 1, y1 - y0 + 1);
        t.getContext('2d').drawImage(c, -x0, -y0);
        const blob = await t.convertToBlob({ type: 'image/png' });
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let bin = '';
        for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        result[name] = { png: btoa(bin), w: t.width, h: t.height };
      }
      return result;
    },
    { src, pieces: PIECES },
  );
  mkdirSync(OUT, { recursive: true });
  for (const [name, { png, w, h }] of Object.entries(out)) {
    writeFileSync(resolve(OUT, `${name}.png`), Buffer.from(png, 'base64'));
    console.log(`wrote src/assets/props/${name}.png  ${w} x ${h}`);
  }
} finally {
  await browser.close();
}
