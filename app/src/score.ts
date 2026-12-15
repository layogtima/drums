// Listening, judged. Notes are expected at known times; hits arrive from the microphone
// or the on-screen kit. Each hit takes the nearest unclaimed note within reach, and what
// is left over either way (a note nobody played, a hit nobody asked for) is counted.
//
// All times are seconds on one clock. The caller removes latency before calling `hit`.

export interface Judged {
  /** Index into the loop's onsets. */
  key: number;
  pass: number;
  /** Milliseconds from the note: negative is early. Null means it was never played. */
  ms: number | null;
}

export type HitResult =
  | { kind: 'note'; key: number; pass: number; ms: number }
  /** A second hit right beside a note already played: limbs landing apart. */
  | { kind: 'flam'; key: number; pass: number; ms: number }
  | { kind: 'extra' }
  /** In a bar that is yours to improvise, or outside the passage. */
  | { kind: 'free' };

export interface PassStats {
  pass: number;
  expected: number;
  hit: number;
  missed: number;
  extras: number;
  flams: number;
  /** Average offset in ms (negative: ahead of the click), over the notes that were played. */
  mean: number;
  /** How far the hits scatter around that average, in ms (standard deviation). */
  spread: number;
  clean: boolean;
  /** Whether anything at all was heard. */
  heard: boolean;
  judged: Judged[];
}

/** What counts as clean. Loose enough for a phone microphone, tight enough to mean something. */
export const CLEAN = { hitShare: 0.9, mean: 30, spread: 35, tight: 25 };

interface Slot {
  time: number;
  key: number;
  pass: number;
  ms: number | null;
}

export class Scorer {
  private slots: Slot[] = [];
  private free: { from: number; to: number }[] = [];
  private extras = new Map<number, number>();
  private flams = new Map<number, number>();
  private bounds: { pass: number; from: number; to: number }[] = [];

  /** `reach`: how far from a note a hit may land and still be that note, in seconds. */
  constructor(public reach = 0.12) {}

  reset(): void {
    this.slots = [];
    this.free = [];
    this.bounds = [];
    this.extras.clear();
    this.flams.clear();
    this.reported.clear();
  }

  /** A note is due at `time`. */
  expect(time: number, key: number, pass: number): void {
    this.slots.push({ time, key, pass, ms: null });
  }

  /** Anything goes between these times. */
  allow(from: number, to: number): void {
    this.free.push({ from, to });
  }

  /** A pass runs between these times; hits outside every pass are ignored. */
  span(pass: number, from: number, to: number): void {
    this.bounds.push({ pass, from, to });
  }

  hit(time: number): HitResult {
    let best: Slot | null = null;
    let near: Slot | null = null;
    for (const s of this.slots) {
      const d = Math.abs(s.time - time);
      if (d > this.reach) continue;
      if (s.ms === null) {
        if (!best || d < Math.abs(best.time - time)) best = s;
      } else if (!near || d < Math.abs(near.time - time)) near = s;
    }
    if (best) {
      best.ms = (time - best.time) * 1000;
      return { kind: 'note', key: best.key, pass: best.pass, ms: best.ms };
    }
    if (near) {
      this.flams.set(near.pass, (this.flams.get(near.pass) ?? 0) + 1);
      return { kind: 'flam', key: near.key, pass: near.pass, ms: (time - near.time) * 1000 };
    }
    if (this.free.some((f) => time >= f.from && time < f.to)) return { kind: 'free' };
    const pass = this.bounds.find((b) => time >= b.from && time < b.to);
    if (!pass) return { kind: 'free' };
    this.extras.set(pass.pass, (this.extras.get(pass.pass) ?? 0) + 1);
    return { kind: 'extra' };
  }

  /** Notes whose moment has passed with nobody playing them. Each is reported once. */
  private reported = new Set<Slot>();
  missed(now: number): Judged[] {
    const out: Judged[] = [];
    for (const s of this.slots) {
      if (s.ms === null && now > s.time + this.reach && !this.reported.has(s)) {
        this.reported.add(s);
        out.push({ key: s.key, pass: s.pass, ms: null });
      }
    }
    return out;
  }

  /** Sum up a pass and forget it. */
  close(pass: number): PassStats {
    const mine = this.slots.filter((s) => s.pass === pass);
    this.slots = this.slots.filter((s) => s.pass !== pass);
    for (const s of mine) this.reported.delete(s);
    this.bounds = this.bounds.filter((b) => b.pass !== pass);
    const extras = this.extras.get(pass) ?? 0;
    const flams = this.flams.get(pass) ?? 0;
    this.extras.delete(pass);
    this.flams.delete(pass);
    return summarize(
      pass,
      mine.map((s) => ({ key: s.key, pass, ms: s.ms })),
      extras,
      flams,
    );
  }
}

export function summarize(pass: number, judged: Judged[], extras: number, flams: number): PassStats {
  const played = judged.filter((j) => j.ms !== null).map((j) => j.ms as number);
  const n = played.length;
  const mean = n ? played.reduce((a, b) => a + b, 0) / n : 0;
  const spread = n > 1 ? Math.sqrt(played.reduce((a, b) => a + (b - mean) ** 2, 0) / n) : 0;
  const expected = judged.length;
  const clean =
    expected > 0 &&
    n / expected >= CLEAN.hitShare &&
    Math.abs(mean) <= CLEAN.mean &&
    spread <= CLEAN.spread &&
    extras <= Math.max(1, Math.round(expected * 0.1));
  return { pass, expected, hit: n, missed: expected - n, extras, flams, mean, spread, clean, heard: n + extras + flams > 0, judged };
}

/** One line about a pass, in the booklet's voice. Words only: nobody practises in milliseconds. */
export function verdict(s: PassStats): string {
  if (!s.expected) return s.heard ? 'This bar is all yours – I’ll just listen.' : '';
  if (!s.heard) return 'I didn’t hear a thing. Is the microphone on? Try playing a little louder.';
  const off = Math.abs(s.mean);
  if (s.clean) return off <= 12 && s.spread <= 18 ? 'Clean, and right in the middle of every beat!' : 'Clean. Every note where it belongs.';
  if (s.hit / s.expected < 0.5) return `${s.missed} of ${s.expected} notes went missing.`;
  if (s.mean < -CLEAN.mean)
    return off > 60 ? 'Rushing – you’re ahead of the click. Let it come to you.' : 'Rushing a little. Let the click lead the way.';
  if (s.mean > CLEAN.mean)
    return off > 60 ? 'Dragging – the click keeps arriving first. Catch it up.' : 'Dragging a little. Lean forward into the beat.';
  if (s.spread > CLEAN.spread) return 'Uneven: some notes came early, some late. Try it a touch slower.';
  if (s.missed > s.expected * (1 - CLEAN.hitShare))
    return s.missed === 1 ? 'One note slipped by without being played.' : `${s.missed} notes slipped by without being played.`;
  if (s.extras > 1) return `${s.extras} notes that aren’t on the page.`;
  return 'Close – very nearly there.';
}

/** One hit against its note, in words. */
export function sayHit(ms: number): string {
  const off = Math.abs(ms);
  if (off <= CLEAN.tight) return 'On it.';
  const side = ms < 0 ? 'early' : 'late';
  if (off <= 50) return `A touch ${side}.`;
  if (off <= 90) return ms < 0 ? 'Early.' : 'Late.';
  return `Way ${side}.`;
}

/** Where a pass sat against the click on average, in words. */
export function sayLean(mean: number): string {
  const off = Math.abs(mean);
  if (off <= 12) return 'on the click';
  const side = mean < 0 ? 'early' : 'late';
  if (off <= CLEAN.mean) return `a hair ${side}`;
  if (off <= 60) return `a little ${side}`;
  return `${side}`;
}

/** How even a pass was, hit to hit, in words. */
export function sayEven(spread: number): string {
  if (spread <= 18) return 'very even';
  if (spread <= CLEAN.spread) return 'even';
  if (spread <= 55) return 'uneven';
  return 'all over the place';
}

/** How one hit reads against its note. */
export function grade(ms: number | null): 'ok' | 'early' | 'late' | 'miss' {
  if (ms === null) return 'miss';
  if (Math.abs(ms) <= CLEAN.tight) return 'ok';
  return ms < 0 ? 'early' : 'late';
}
