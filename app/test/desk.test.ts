import { describe, expect, it } from 'vitest';
import { deskTracks, ease } from '../src/desk';

describe('the desk’s columns', () => {
  it('always has three tracks, a folded one at zero', () => {
    for (const noBook of [false, true]) {
      for (const noPage of [false, true]) {
        for (const noKit of [false, true]) {
          const { cols } = deskTracks(noBook, noPage, noKit);
          // Split on the spaces between tracks, not the ones inside minmax() and clamp().
          const tracks = cols.split(/ (?![^(]*\))/);
          expect(tracks.length, cols).toBe(3);
          expect(tracks[0] === '0px').toBe(noBook);
          expect(tracks[1] === '0px').toBe(noPage);
          expect(tracks[2] === '0px').toBe(noKit);
        }
      }
    }
  });

  it('gives the kit the page’s room when the page is away', () => {
    expect(deskTracks(false, true, false).cols.endsWith('minmax(0, 1fr)')).toBe(true);
    expect(deskTracks(false, false, false).cols.endsWith('minmax(380px, 34vw)')).toBe(true);
  });

  it('puts the metronome under the kit, or under the page when the kit is away', () => {
    expect(deskTracks(false, false, false).areas).toContain(`'book main dock'`);
    expect(deskTracks(false, false, true).areas).toContain(`'book dock kit'`);
    expect(deskTracks(true, true, false).areas).toContain(`'book main dock'`);
  });
});

describe('the slide', () => {
  it('starts at nothing, ends at everything, and is halfway at half time', () => {
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    expect(ease(0.5)).toBeCloseTo(0.5, 10);
  });

  it('only ever moves forward', () => {
    let before = 0;
    for (let i = 1; i <= 100; i++) {
      const now = ease(i / 100);
      expect(now).toBeGreaterThanOrEqual(before);
      before = now;
    }
  });

  it('is gentle at both ends', () => {
    expect(ease(0.1)).toBeLessThan(0.05);
    expect(ease(0.9)).toBeGreaterThan(0.95);
  });
});
