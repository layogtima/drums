import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ABYSS, CORAL, DEEP, PLUM, PURPLE, YELLOW, clamp, glow, mix, rgb } from '../src/palette';

describe('the palette', () => {
  it('is the booklet’s four colours', () => {
    expect([PURPLE, PLUM, CORAL, YELLOW].map((c) => c.toLowerCase())).toEqual(['#421454', '#802c62', '#ff5b42', '#ffd749']);
  });

  it('is the same in the drawing code, the app’s styles and the book’s styles', () => {
    const css = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8').toLowerCase();
    const app = css('../src/style.css');
    const book = css('../../src/style.css');
    for (const [name, value] of [
      ['purple', PURPLE],
      ['plum', PLUM],
      ['coral', CORAL],
      ['yellow', YELLOW],
    ] as const) {
      expect(app, name).toContain(`--${name}: ${value.toLowerCase()};`);
      expect(book, name).toContain(value.toLowerCase());
    }
    expect(app).toContain(`--bg: ${DEEP.toLowerCase()};`);
    expect(app).toContain(`--abyss: ${ABYSS.toLowerCase()};`);
  });

  it('reads a hex colour, and reads back what mix() writes', () => {
    expect(rgb('#FF5B42')).toEqual([255, 91, 66]);
    expect(rgb('rgb(12,34,56)')).toEqual([12, 34, 56]);
    expect(rgb('rgba(12,34,56,0.5)')).toEqual([12, 34, 56]);
    expect(rgb(mix(CORAL, YELLOW, 0.5))).toEqual([255, 153, 70]);
  });

  it('mixes from one colour to the other, and no further', () => {
    expect(mix(PURPLE, YELLOW, 0)).toBe('rgb(66,20,84)');
    expect(mix(PURPLE, YELLOW, 1)).toBe('rgb(255,215,73)');
    expect(mix(PURPLE, YELLOW, -3)).toBe(mix(PURPLE, YELLOW, 0));
    expect(mix(PURPLE, YELLOW, 7)).toBe(mix(PURPLE, YELLOW, 1));
    expect(mix(PURPLE, YELLOW, 0, 0.4)).toBe('rgba(66,20,84,0.4)');
  });

  it('keeps numbers and light within bounds', () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(clamp(0.3, 0, 1)).toBe(0.3);
    expect(glow([1, 2, 3], 4)).toBe('rgba(1,2,3,1)');
    expect(glow([1, 2, 3], -1)).toBe('rgba(1,2,3,0)');
  });
});
