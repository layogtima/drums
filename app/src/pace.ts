// How sharp the stage is drawn, as a share of the screen's own pixel density.
//
// It starts at full and steps down by itself if frames come slowly while things move, then climbs
// back when they are quick again. The painting and the lines are soft, so a step down is hard to
// see; a stutter is not.
//
// A slow screen is not a slow device. A display that refreshes thirty times a second (a phone
// saving its battery, a laptop on a slow cable) is slow whatever is drawn on it, so every step
// down is a trial: if fewer pixels bought no time, the pacer goes back to full sharpness and
// leaves it alone from then on.

export const SHARP = [1, 0.85, 0.7, 0.55];

/** Frames slower than this, while things move, count as slow. */
const SLOW = 1 / 40;
/** Frames quicker than this count as quick. */
const QUICK = 1 / 55;
/** How long a step down is given to show it helped, in seconds, and by how much it has to. */
const TRIAL = 1;
const HELPED = 0.85;

export class Pacer {
  /** Which entry of SHARP is in use. */
  step = 0;
  /** Stepping down made no difference: the sharpness stays at full from here on. */
  off = false;
  private slowFor = 0;
  private quickFor = 0;
  /** A running average of the time between frames while things move. */
  private avg = 1 / 60;
  /** After a step down: the average it has to beat, and how long it has been given to. */
  private trial: { before: number; t: number } | null = null;

  /** The share of the screen's pixel density to draw at. */
  get share(): number {
    return SHARP[this.step];
  }

  /**
   * One frame, `dt` seconds after the last. `busy` is whether anything was moving (idle frames are
   * paced on purpose, and say nothing). `density` is the screen's pixels per point, already capped.
   * Returns true when the sharpness changed and the stage needs laying out again.
   */
  frame(dt: number, busy: boolean, density: number): boolean {
    if (this.off || !busy || dt <= 0) return false;
    this.avg += (dt - this.avg) * 0.08;
    if (this.trial) {
      this.trial.t += dt;
      if (this.trial.t < TRIAL) return false;
      const helped = this.avg < this.trial.before * HELPED;
      this.trial = null;
      this.slowFor = this.quickFor = 0;
      if (helped) return false;
      this.off = true;
      this.step = 0;
      return true;
    }
    if (dt > SLOW) {
      this.slowFor += dt;
      this.quickFor = 0;
    } else if (dt < QUICK) {
      this.quickFor += dt;
      this.slowFor = Math.max(0, this.slowFor - dt * 0.5);
    }
    // Never below about one pixel to the point: past that it shows.
    if (this.slowFor > 0.6 && this.step < SHARP.length - 1 && density * SHARP[this.step + 1] >= 0.9) {
      this.trial = { before: this.avg, t: 0 };
      this.step++;
      this.slowFor = 0;
      return true;
    }
    if (this.quickFor > 6 && this.step > 0) {
      this.step--;
      this.quickFor = 0;
      return true;
    }
    return false;
  }
}
