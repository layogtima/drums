// Hearing a hit. A drum stroke is a sudden jump in loudness, so this follows the signal
// with two envelopes, one quick and one slow, and calls it a hit when the quick one
// leaps clear of the slow one. It runs sample by sample inside an audio worklet, and
// here on its own so it can be tested on made-up sounds.
//
// The three bands follow nodewaves' tracer: a kick's jump is mostly down low, a snare's
// in the middle, cymbals' up top.

export interface Onset {
  /** Seconds on the audio clock, at the sample the jump was noticed. */
  time: number;
  /** Loudest sample in the 30 ms after it, 0..1. */
  peak: number;
  /** Shares of the energy in that window: below about 150 Hz, between, and above about 5 kHz. */
  low: number;
  mid: number;
  high: number;
}

export interface OnsetOptions {
  /** How many times louder than its surroundings a hit must be. */
  ratio?: number;
  /** Nothing quieter than this counts, 0..1. */
  floor?: number;
  /** Seconds after a hit before the next can be heard. */
  hold?: number;
}

const WINDOW = 0.03;

export class OnsetDetector {
  private readonly ratio: number;
  private readonly floor: number;
  private readonly hold: number;
  private readonly win: number;
  // one-pole coefficients
  private readonly dc: number;
  private readonly rel: number;
  private readonly slowK: number;
  private readonly lowK: number;
  private readonly highK: number;

  private x1 = 0;
  private hp = 0;
  private fast = 0;
  private slow = 0;
  private lp = 0;
  private hlp = 0;
  private since = 1e9;
  /** Samples left in the window after a hit, and what it has gathered so far. */
  private left = 0;
  private at = 0;
  private peak = 0;
  private eLow = 0;
  private eHigh = 0;
  private eAll = 0;
  /** A running level for meters, 0..1. */
  level = 0;

  constructor(
    private readonly sampleRate: number,
    opts: OnsetOptions = {},
  ) {
    this.ratio = opts.ratio ?? 3.2;
    this.floor = opts.floor ?? 0.012;
    this.hold = Math.round((opts.hold ?? 0.055) * sampleRate);
    this.win = Math.round(WINDOW * sampleRate);
    const k = (hz: number): number => 1 - Math.exp((-2 * Math.PI * hz) / sampleRate);
    this.dc = Math.exp((-2 * Math.PI * 30) / sampleRate);
    this.rel = Math.exp(-1 / (0.008 * sampleRate));
    this.slowK = 1 - Math.exp(-1 / (0.12 * sampleRate));
    this.lowK = k(150);
    this.highK = k(5000);
  }

  /** Feed a block that starts at `frame0` (samples since the clock began). */
  process(block: Float32Array, frame0: number, emit: (o: Onset) => void): void {
    for (let i = 0; i < block.length; i++) {
      const x = block[i];
      // Remove DC and rumble, then rectify.
      this.hp = this.dc * (this.hp + x - this.x1);
      this.x1 = x;
      const a = Math.abs(this.hp);
      // Quick envelope: up at once, down over a few milliseconds.
      this.fast = a > this.fast ? a : this.fast * this.rel;
      this.since++;

      if (this.left > 0) {
        this.lp += this.lowK * (this.hp - this.lp);
        this.hlp += this.highK * (this.hp - this.hlp);
        const high = this.hp - this.hlp;
        this.eLow += this.lp * this.lp;
        this.eHigh += high * high;
        this.eAll += this.hp * this.hp;
        if (a > this.peak) this.peak = a;
        if (--this.left === 0) {
          const all = this.eAll || 1;
          const low = Math.min(1, this.eLow / all);
          const high2 = Math.min(1 - low, this.eHigh / all);
          emit({ time: this.at / this.sampleRate, peak: this.peak, low, mid: 1 - low - high2, high: high2 });
        }
      } else if (this.since > this.hold && this.fast > this.floor && this.fast > this.slow * this.ratio) {
        this.since = 0;
        this.left = this.win;
        this.at = frame0 + i;
        this.peak = a;
        this.eLow = this.eHigh = this.eAll = 0;
        this.lp = this.hlp = 0;
      }
      // Slow envelope: what "its surroundings" sound like.
      this.slow += this.slowK * (this.fast - this.slow);
    }
    this.level = this.slow;
  }
}

/** Which part of the kit a hit sounds most like. A hint, not a verdict. */
export function band(o: Pick<Onset, 'low' | 'mid' | 'high'>): 'low' | 'mid' | 'high' {
  if (o.low >= 0.45) return 'low';
  if (o.high >= 0.35 && o.high > o.low) return 'high';
  return 'mid';
}
