// The desk: on a wide screen the book, the page and the kit sit side by side, and any of them can be
// folded away. Folding slides: the book out to the left, the kit (painting and all) out to the right,
// the page fades, and the metronome settles into its new place.

import { $ } from './dom';

/**
 * The desk's columns, from what is open: always three tracks (book, page, kit), a folded one at
 * zero, so that folding and unfolding can slide. The metronome sits under the kit, or under the
 * page when the kit is away.
 */
export function deskTracks(noBook: boolean, noPage: boolean, noKit: boolean): { cols: string; areas: string } {
  const book = noBook ? '0px' : 'clamp(300px, 24vw, 360px)';
  const page = noPage ? '0px' : 'minmax(0, 1fr)';
  const kitCol = noKit ? '0px' : noPage ? 'minmax(0, 1fr)' : 'minmax(380px, 34vw)';
  const under = noKit ? `'book dock kit'` : `'book main dock'`;
  return { cols: `${book} ${page} ${kitCol}`, areas: `'bar bar bar' 'book main kit' ${under}` };
}

/** How long a fold takes, in ms. */
export const FOLD_MS = 460;

/** Slow out, quick through the middle, slow in: 0 at 0, 1 at 1. */
export const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const trackPx = (): number[] =>
  getComputedStyle(document.body)
    .gridTemplateColumns.split(' ')
    .map((v) => parseFloat(v) || 0);

/** What the desk needs from the rest of the app. */
export interface DeskHost {
  /** Reduced motion: folds snap. */
  calm(): boolean;
  /** A fold is under way: the kit's painting should follow its column, and the stage be drawn again. */
  moving(): void;
  /** A fold has finished. `noKit` is whether the kit ended up folded away. */
  settled(noKit: boolean): void;
}

export class Desk {
  private fold: { t0: number; from: number[]; to: number[]; end: () => void } | null = null;

  constructor(private readonly host: DeskHost) {}

  /** A fold is sliding right now. */
  get folding(): boolean {
    return this.fold !== null;
  }

  /**
   * Fold the columns to match what is open. With `animate` (a switch was pressed) they slide;
   * reduced motion, a phone-shaped screen, or anything else just snaps.
   */
  apply(wide: boolean, noBook: boolean, noPage: boolean, noKit: boolean, animate: boolean): void {
    const body = document.body;
    const st = body.style;
    this.fold?.end();
    if (!wide) {
      body.classList.toggle('nobook', noBook);
      body.classList.toggle('nokit', noKit);
      body.classList.toggle('nopage', noPage);
      st.gridTemplateColumns = st.gridTemplateRows = st.gridTemplateAreas = '';
      return;
    }
    const was = { book: body.classList.contains('nobook'), kit: body.classList.contains('nokit'), page: body.classList.contains('nopage') };
    const moves = { book: was.book !== noBook, kit: was.kit !== noKit, page: was.page !== noPage };
    const { cols, areas } = deskTracks(noBook, noPage, noKit);
    st.gridTemplateRows = 'auto minmax(0, 1fr) auto';
    const snap = (): void => {
      body.classList.toggle('nobook', noBook);
      body.classList.toggle('nokit', noKit);
      body.classList.toggle('nopage', noPage);
      st.gridTemplateAreas = areas;
      st.gridTemplateColumns = cols;
    };
    if (!animate || this.host.calm() || !(moves.book || moves.kit || moves.page) || st.gridTemplateColumns === '') {
      snap();
      return;
    }
    const from = trackPx();
    // Columns coming back show now, so they can slide in; columns going stay until they have gone.
    if (!noBook) body.classList.remove('nobook');
    if (!noKit) body.classList.remove('nokit');
    if (!noPage) body.classList.remove('nopage');
    st.gridTemplateAreas = areas;
    st.gridTemplateColumns = cols;
    const to = trackPx();
    st.gridTemplateColumns = from.map((v) => `${v}px`).join(' ');
    body.classList.add('folding');

    // A moving column keeps its open width and is pinned to its outer edge, so it slides rather than squashes.
    const pinned: HTMLElement[] = [];
    const pin = (el: HTMLElement, w: number, side: string): void => {
      el.style.width = `${w}px`;
      el.style.justifySelf = side;
      pinned.push(el);
    };
    if (moves.book) pin($('book'), Math.max(from[0], to[0]), 'unsafe end');
    if (moves.kit) pin($('kit'), Math.max(from[2], to[2]), 'start');
    const faders: Animation[] = [];
    if (moves.page) {
      for (const el of [$('sheet'), $('log')]) {
        pin(el, Math.max(from[1], to[1]), 'start');
        faders.push(
          el.animate(
            noPage ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }],
            // Going, the page is gone early. Coming back, it waits until the kit has mostly moved aside.
            noPage
              ? { duration: FOLD_MS * 0.35, easing: 'ease-in', fill: 'both' }
              : { duration: FOLD_MS * 0.4 + 140, delay: FOLD_MS * 0.65, easing: 'ease-out', fill: 'both' },
          ),
        );
      }
    }
    // The metronome changes column when the kit comes or goes: it fades into its new place.
    if (moves.kit || moves.page) {
      $('dock').animate(
        [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 360, delay: FOLD_MS * 0.45, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' },
      );
    }

    this.fold = {
      t0: performance.now(),
      from,
      to,
      end: () => {
        this.fold = null;
        for (const el of pinned) el.style.width = el.style.justifySelf = '';
        for (const a of faders) {
          if (noPage) a.cancel();
          else
            a.finished.then(
              () => a.cancel(),
              () => {},
            );
        }
        body.classList.remove('folding');
        snap();
        this.host.settled(noKit);
      },
    };
  }

  /** One step of a fold, from the frame loop: the tracks move, and the kit's painting follows its column. */
  step(): void {
    const f = this.fold;
    if (!f) return;
    const t = Math.min(1, (performance.now() - f.t0) / FOLD_MS);
    const e = ease(t);
    document.body.style.gridTemplateColumns = f.from.map((a, i) => `${a + (f.to[i] - a) * e}px`).join(' ');
    if (t >= 1) {
      f.end();
      return;
    }
    this.host.moving();
  }
}
