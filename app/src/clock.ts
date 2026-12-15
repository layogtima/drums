// The transport. A lookahead scheduler on the audio clock (the pattern the drum set page
// used for its sequencer): every few milliseconds it schedules whatever falls in the
// next fifth of a second, so timing is the sound card's and not the page's.
//
// Position is counted in beats. Beat 0 is the top of the first pass; the count-in
// sits before it, on negative beats.

import { LETTER_VOICE, type Audio } from './audio';
import type { LoopClick, LoopNote, Timeline } from './timeline';

export interface TransportOptions {
  click: boolean;
  /** Also click the "and" between beats. */
  sub: boolean;
  /** Play the written notes on the kit. */
  demo: boolean;
  countIn: boolean;
}

/** Something for the screen to show when its moment is heard. */
export type Cue =
  | { time: number; kind: 'count'; n: number; of: number }
  | { time: number; kind: 'beat'; click: LoopClick; pass: number }
  | { time: number; kind: 'note'; note: LoopNote; pass: number }
  | { time: number; kind: 'pass'; pass: number };

export interface Listener {
  /** A note is due. `key` indexes the timeline's onsets. */
  expect(time: number, key: number, pass: number): void;
  /** A pass runs between these times. */
  span(pass: number, from: number, to: number): void;
  /** An improvised bar: anything goes between these times. */
  allow(from: number, to: number): void;
}

const LOOKAHEAD = 0.2;
const TICK_MS = 25;
const LEAD = 0.12;

export class Transport {
  bpm = 80;
  playing = false;
  opts: TransportOptions = { click: true, sub: false, demo: false, countIn: true };
  cues: Cue[] = [];
  /** When each count-in click was scheduled, for measuring how late the microphone hears them. */
  countClicks: number[] = [];
  listener: Listener | null = null;
  /**
   * Asked as each pass is about to be scheduled: a different timeline for that pass, or
   * nothing to repeat the one before. Endless mode writes its phrases here. Every
   * timeline it returns must be as many beats long as the first.
   */
  next: ((pass: number) => Timeline | null) | null = null;

  private t0 = 0;
  private sched = 0;
  private timer = 0;

  constructor(
    private readonly audio: Audio,
    public timeline: Timeline,
  ) {}

  get spb(): number {
    return 60 / this.bpm;
  }

  timeOf(beat: number): number {
    return this.t0 + beat * this.spb;
  }

  beatAt(time: number): number {
    return (time - this.t0) / this.spb;
  }

  start(): void {
    if (this.playing) return;
    this.audio.unlock();
    if (!this.audio.ctx) return;
    this.playing = true;
    this.cues = [];
    this.countClicks = [];
    const lead = this.opts.countIn ? this.timeline.countIn : 0;
    this.t0 = this.audio.now + LEAD + lead * this.spb;
    this.sched = -lead;
    this.pump();
    this.timer = window.setInterval(() => this.pump(), TICK_MS);
  }

  stop(): void {
    if (!this.playing) return;
    this.playing = false;
    window.clearInterval(this.timer);
    this.cues = [];
  }

  /** Change tempo without losing the place. */
  setBpm(bpm: number): void {
    const next = Math.min(240, Math.max(30, Math.round(bpm)));
    if (this.playing) {
      const now = this.audio.now;
      const pos = this.beatAt(now);
      this.bpm = next;
      this.t0 = now - pos * this.spb;
    } else this.bpm = next;
  }

  private pump(): void {
    let tl = this.timeline;
    const now = this.audio.now;
    // Back from the background: skip what was missed instead of playing it all at once.
    if (this.timeOf(this.sched) < now - 0.1) this.sched = this.beatAt(now);
    const from = this.sched;
    const to = this.beatAt(now + LOOKAHEAD);
    if (to <= from) return;
    const within = (b: number): boolean => b >= from - 1e-9 && b < to - 1e-9;

    if (from < 0) {
      for (let k = -tl.countIn; k < 0; k++) {
        if (!within(k)) continue;
        const time = this.timeOf(k);
        this.audio.click(time, 'count');
        this.countClicks.push(time);
        this.cues.push({ time, kind: 'count', n: k + tl.countIn, of: tl.countIn });
      }
    }

    const L = tl.beats;
    for (let pass = Math.max(0, Math.floor(from / L)); pass * L < to; pass++) {
      const base = pass * L;
      if (within(base)) {
        const swap = this.next?.(pass);
        if (swap) this.timeline = tl = swap;
        this.cues.push({ time: this.timeOf(base), kind: 'pass', pass });
        this.listener?.span(pass, this.timeOf(base), this.timeOf(base + L));
        for (const bar of tl.bars) {
          if (bar.free) this.listener?.allow(this.timeOf(base + bar.start), this.timeOf(base + bar.start + bar.len));
        }
      }
      for (const click of tl.clicks) {
        const b = base + click.beat;
        if (!within(b)) continue;
        const time = this.timeOf(b);
        if (click.sub) {
          if (this.opts.click && this.opts.sub) this.audio.click(time, 'sub');
          continue;
        }
        if (this.opts.click) this.audio.click(time, click.inBar === 0 ? 'bar' : 'beat');
        this.cues.push({ time, kind: 'beat', click, pass });
      }
      for (const note of tl.notes) {
        const b = base + note.beat;
        if (!within(b)) continue;
        const time = this.timeOf(b);
        if (this.opts.demo) {
          for (const letter of note.notes) {
            const soft = letter === 'h' || letter === 'r' || letter === 'p';
            // No drummer hits twice the same: a little give in how hard, none in when.
            const vel = (note.accent ? 1 : soft ? 0.62 : 0.78) + (Math.random() - 0.5) * 0.1;
            this.audio.play(LETTER_VOICE[letter], Math.min(1, vel), time);
          }
        }
        this.cues.push({ time, kind: 'note', note, pass });
      }
      tl.onsets.forEach((onset, key) => {
        const b = base + onset.beat;
        if (within(b)) this.listener?.expect(this.timeOf(b), key, pass);
      });
    }
    this.sched = to;
  }

  /** Cues whose moment has come, in order. `heard` is the audio clock less the output latency. */
  due(heard: number): Cue[] {
    if (!this.cues.length) return [];
    this.cues.sort((a, b) => a.time - b.time);
    let n = 0;
    while (n < this.cues.length && this.cues[n].time <= heard) n++;
    return this.cues.splice(0, n);
  }
}
