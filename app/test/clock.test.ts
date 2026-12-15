import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Audio } from '../src/audio';
import { Transport, type Cue } from '../src/clock';
import { exerciseById } from '../src/data';
import { buildTimeline } from '../src/timeline';

/** A sound card that only keeps a diary: a clock the test moves by hand, and a list of what was asked of it. */
function fakeAudio() {
  const clicks: { time: number; kind: string }[] = [];
  const plays: { voice: string; time: number }[] = [];
  const audio = {
    now: 10,
    ctx: {},
    unlock: () => {},
    click: (time: number, kind: string) => void clicks.push({ time, kind }),
    play: (voice: string, _vel: number, time: number) => void plays.push({ voice, time }),
  };
  return { audio, clicks, plays };
}

describe('the transport', () => {
  let tick: () => void = () => {};
  beforeEach(() => {
    vi.stubGlobal('window', { setInterval: (fn: () => void) => ((tick = fn), 1), clearInterval: () => {} });
  });
  afterEach(() => vi.unstubAllGlobals());

  const beat = buildTimeline(exerciseById('D11')!);

  /** Let the clock run, a scheduler tick at a time, and collect every cue as it falls due. */
  function run(t: Transport, audio: { now: number }, seconds: number): Cue[] {
    const cues: Cue[] = [];
    const end = audio.now + seconds;
    while (audio.now < end) {
      audio.now += 0.025;
      tick();
      cues.push(...t.due(audio.now));
    }
    return cues;
  }

  it('keeps the tempo between 30 and 240, in whole beats a minute', () => {
    const { audio } = fakeAudio();
    const t = new Transport(audio as unknown as Audio, beat);
    t.setBpm(12);
    expect(t.bpm).toBe(30);
    t.setBpm(999);
    expect(t.bpm).toBe(240);
    t.setBpm(92.6);
    expect(t.bpm).toBe(93);
  });

  it('counts in, then plays the loop: each pass, beat and note exactly once, evenly spaced', () => {
    const { audio, clicks } = fakeAudio();
    const t = new Transport(audio as unknown as Audio, beat);
    t.setBpm(120);
    t.start();
    const passLen = beat.beats * t.spb;
    const cues = run(t, audio, beat.countIn * t.spb + 2 * passLen + 0.3);
    t.stop();

    const counts = cues.filter((c) => c.kind === 'count');
    expect(counts.map((c) => (c.kind === 'count' ? c.n : -1))).toEqual([...Array(beat.countIn).keys()]);

    const passes = cues.filter((c) => c.kind === 'pass').map((c) => (c.kind === 'pass' ? c.pass : -1));
    expect(passes).toEqual([0, 1, 2]);

    const perPass = beat.clicks.filter((c) => !c.sub).length;
    const beats = cues.filter((c) => c.kind === 'beat' && c.pass < 2);
    expect(beats.length).toBe(perPass * 2);
    const times = beats.map((c) => c.time);
    for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBeCloseTo(t.spb, 6);

    const notes = cues.filter((c) => c.kind === 'note' && c.pass < 2);
    expect(notes.length).toBe(beat.notes.length * 2);

    // Nothing is ever scheduled twice.
    const stamps = clicks.map((c) => c.time.toFixed(4));
    expect(new Set(stamps).size).toBe(stamps.length);
    // The first beat of the loop lands exactly a count-in after the first count.
    expect(times[0] - counts[0].time).toBeCloseTo(beat.countIn * t.spb, 6);
  });

  it('starts straight in when the count-in is off', () => {
    const { audio } = fakeAudio();
    const t = new Transport(audio as unknown as Audio, beat);
    t.opts.countIn = false;
    t.start();
    const cues = run(t, audio, 1);
    expect(cues.some((c) => c.kind === 'count')).toBe(false);
    expect(cues[0].kind === 'pass' || cues[0].kind === 'beat' || cues[0].kind === 'note').toBe(true);
    expect(t.beatAt(audio.now)).toBeGreaterThan(0);
  });

  it('is silent with the click off, and plays the written notes with the demo on', () => {
    const { audio, clicks, plays } = fakeAudio();
    const t = new Transport(audio as unknown as Audio, beat);
    t.opts = { click: false, sub: false, demo: true, countIn: false };
    t.start();
    run(t, audio, beat.beats * t.spb);
    expect(clicks.length).toBe(0);
    expect(plays.length).toBeGreaterThanOrEqual(beat.notes.length);
  });

  it('tells its listener about every written note, once a pass', () => {
    const { audio } = fakeAudio();
    const t = new Transport(audio as unknown as Audio, beat);
    t.opts.countIn = false;
    const seen: string[] = [];
    const spans: number[] = [];
    t.listener = { expect: (_time, key, pass) => void seen.push(`${pass}:${key}`), span: (pass) => void spans.push(pass), allow: () => {} };
    t.start();
    run(t, audio, 2 * beat.beats * t.spb - 0.3);
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.filter((s) => s.startsWith('0:')).length).toBe(beat.onsets.length);
    expect(spans.slice(0, 2)).toEqual([0, 1]);
  });

  it('changes tempo without losing its place', () => {
    const { audio } = fakeAudio();
    const t = new Transport(audio as unknown as Audio, beat);
    t.opts.countIn = false;
    t.start();
    run(t, audio, 1.3);
    const at = t.beatAt(audio.now);
    t.setBpm(140);
    expect(t.beatAt(audio.now)).toBeCloseTo(at, 9);
    expect(t.bpm).toBe(140);
  });

  it('back from the background, it carries on from now instead of playing what was missed', () => {
    const { audio, clicks } = fakeAudio();
    const t = new Transport(audio as unknown as Audio, beat);
    t.opts.countIn = false;
    t.start();
    run(t, audio, 0.5);
    const before = clicks.length;
    audio.now += 30;
    tick();
    // One tick schedules a fifth of a second of music, however long the tab was away.
    expect(clicks.length - before).toBeLessThanOrEqual(2);
    expect(clicks.slice(before).every((c) => c.time >= audio.now - 0.1)).toBe(true);
  });

  it('takes a new phrase at the top of a pass when asked to (Endless)', () => {
    const { audio } = fakeAudio();
    const other = buildTimeline(exerciseById('D12')!);
    const t = new Transport(audio as unknown as Audio, beat);
    t.opts.countIn = false;
    const asked: number[] = [];
    t.next = (pass) => (asked.push(pass), pass === 1 ? other : null);
    t.start();
    run(t, audio, beat.beats * t.spb + 0.4);
    expect(asked.slice(0, 2)).toEqual([0, 1]);
    expect(t.timeline).toBe(other);
  });

  it('hands out cues in order, and only once', () => {
    const { audio } = fakeAudio();
    const t = new Transport(audio as unknown as Audio, beat);
    t.opts.countIn = false;
    t.start();
    audio.now += 0.19;
    tick();
    const first = t.due(audio.now + 5);
    expect(first.length).toBeGreaterThan(0);
    expect([...first].sort((a, b) => a.time - b.time)).toEqual(first);
    expect(t.due(audio.now + 5)).toEqual([]);
  });

  it('stopping drops what was waiting', () => {
    const { audio } = fakeAudio();
    const t = new Transport(audio as unknown as Audio, beat);
    t.start();
    t.stop();
    expect(t.playing).toBe(false);
    expect(t.due(1e9)).toEqual([]);
  });
});
