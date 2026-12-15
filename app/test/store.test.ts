import { describe, expect, it } from 'vitest';
import { load, save } from '../src/store';

const holding = (value: unknown): Pick<Storage, 'getItem'> => ({
  getItem: () => (typeof value === 'string' ? value : JSON.stringify(value)),
});

describe('what was saved, read back with suspicion', () => {
  it('starts fresh from nothing, from rubbish, and from something that is not an object', () => {
    const fresh = load(null);
    for (const raw of ['', 'not json {', 'null', '[1,2]', '"a string"', '42']) expect(load(holding(raw)), raw).toEqual(fresh);
  });

  it('never hands out the same nested objects twice', () => {
    const a = load(null);
    const b = load(holding({}));
    a.kitUse.wood = 5;
    a.notes.D11 = 'mine';
    a.log.push({ at: 1, id: 'D11', title: 'The beat', bpm: 80, seconds: 30, passes: 0, clean: 0, mean: null, spread: null });
    expect(b.kitUse).toEqual({});
    expect(b.notes).toEqual({});
    expect(b.log).toEqual([]);
    expect(load(null).kitUse).toEqual({});
  });

  it('fills in fields an older copy never had', () => {
    const s = load(holding({ last: 'W3', bpm: { W3: 90 } }));
    expect(s.last).toBe('W3');
    expect(s.bpm.W3).toBe(90);
    expect(s.kitUse).toEqual({});
    expect(s.variants).toEqual({});
    expect(s.labels).toBe(true);
    expect(s.kit).toBe('wood');
  });

  it('drops a field of the wrong kind and keeps the rest', () => {
    const s = load(
      holding({
        last: 7,
        view: 'cellar',
        kit: '',
        click: 'yes',
        demo: true,
        micLatency: 'fast',
        kitUse: null,
        notes: ['a list'],
        bpm: { D11: 96, W1: 'quick', W2: null },
        cleared: { D11: [60, 70], W1: 'all of them', W2: [60, 'x'] },
        variants: { '909': { bd: 2, sd: 'x' }, '808': 3 },
        log: 'yesterday',
      }),
    );
    expect(s.last).toBe('D11');
    expect(s.view).toBe('book');
    expect(s.kit).toBe('wood');
    expect(s.click).toBe(true);
    expect(s.demo).toBe(true);
    expect(s.micLatency).toBeNull();
    expect(s.kitUse).toEqual({});
    expect(s.notes).toEqual({});
    expect(s.bpm).toEqual({ D11: 96 });
    expect(s.cleared).toEqual({ D11: [60, 70] });
    expect(s.variants).toEqual({ '909': { bd: 2 } });
    expect(s.log).toEqual([]);
  });

  it('keeps the good lines of a log and mends the small gaps', () => {
    const s = load(
      holding({
        log: [
          { at: 10, id: 'D11', title: 'The beat', bpm: 80, seconds: 45, passes: 3, clean: 2, mean: -12, spread: 18 },
          { at: 20, id: 'W1', title: 'Single strokes', bpm: 60, seconds: 30 },
          { id: 'W2', title: 'No time on it', bpm: 60, seconds: 30 },
          null,
          'a line of text',
        ],
      }),
    );
    expect(s.log.map((e) => e.id)).toEqual(['D11', 'W1']);
    expect(s.log[1]).toMatchObject({ passes: 0, clean: 0, mean: null, spread: null });
  });

  it('never comes back with both the page and the kit folded away', () => {
    const s = load(holding({ pageOpen: false, kitOpen: false, bookOpen: false }));
    expect(s.pageOpen || s.kitOpen).toBe(true);
    expect(s.bookOpen).toBe(false);
  });

  it('survives storage that throws', () => {
    const angry = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
    };
    expect(load(angry).last).toBe('D11');
    expect(() => save(load(null), angry)).not.toThrow();
  });
});
