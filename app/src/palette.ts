// The booklet's four colours, plus white. Everything on screen is one of these, a mix of two,
// or purple sunk toward black.

export const PURPLE = '#421454';
export const PLUM = '#802C62';
export const CORAL = '#FF5B42';
export const YELLOW = '#FFD749';
export const WHITE = '#FFFFFF';
/** Purple taken most of the way to black: deep water, for light to show against. */
export const ABYSS = '#150619';
export const DEEP = '#2B0D38';

export type RGB = [number, number, number];

/** Reads `#rrggbb`, or the `rgb(r,g,b)` that `mix` returns, so mixes can be mixed again. */
export function rgb(color: string): RGB {
  if (color[0] !== '#') {
    const m = color.match(/[\d.]+/g) ?? ['0', '0', '0'];
    return [Number(m[0]), Number(m[1]), Number(m[2])];
  }
  const n = parseInt(color.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** `a` moved toward `b` by `t`, as a CSS colour. */
export function mix(a: string, b: string, t: number, alpha = 1): string {
  const x = rgb(a);
  const y = rgb(b);
  const k = Math.min(1, Math.max(0, t));
  const c = [0, 1, 2].map((i) => Math.round(x[i] + (y[i] - x[i]) * k));
  return alpha >= 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** A colour as light: its channels with an alpha, ready for additive drawing. */
export function glow(c: RGB, alpha: number): string {
  return `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, alpha))})`;
}
