// What the app remembers, in the browser's own storage: where you were, which tempos
// you have cleared, the notes you wrote yourself, and the log.

export interface LogEntry {
  /** When it ended, ms since 1970. */
  at: number;
  id: string;
  title: string;
  bpm: number;
  seconds: number;
  /** Passes that were listened to, and how many of them were clean. */
  passes: number;
  clean: number;
  /** Average offset and scatter over those passes, in ms. Null when nothing was listening. */
  mean: number | null;
  spread: number | null;
}

export interface Saved {
  last: string;
  view: 'book' | 'sheet' | 'kit' | 'log';
  bpm: Record<string, number>;
  /** Tempos played clean three times running, per exercise. */
  cleared: Record<string, number[]>;
  notes: Record<string, string>;
  log: LogEntry[];
  click: boolean;
  sub: boolean;
  demo: boolean;
  countIn: boolean;
  /** Seconds between a click being scheduled and the microphone hearing a hit played on it. */
  micLatency: number | null;
  part: string;
  /** Which kit is sounding: see kitDef() in kits.ts. */
  kit: string;
  /** For the drum machines: which variant of each sound, per kit. */
  variants: Record<string, Record<string, number>>;
  /** How many hits each kit has had: the most played ones sit in the row under the kit. */
  kitUse: Record<string, number>;
  /** The visualizer's colours: the neon it was modelled on, or the booklet's four. */
  neon: boolean;
  /** The kit's names and key letters showing. */
  labels: boolean;
  /** On a desk: whether the book (left) and the kit (right) columns are open. Both shut is focus mode. */
  bookOpen: boolean;
  pageOpen: boolean;
  kitOpen: boolean;
}

const KEY = 'hitthings.v1';

const DEFAULTS: Saved = {
  last: 'D11',
  view: 'book',
  bpm: {},
  cleared: {},
  notes: {},
  log: [],
  click: true,
  sub: false,
  demo: false,
  countIn: true,
  micLatency: null,
  part: 'all',
  kit: 'wood',
  variants: {},
  kitUse: {},
  neon: true,
  labels: true,
  bookOpen: true,
  pageOpen: true,
  kitOpen: true,
};

export function load(storage: Pick<Storage, 'getItem'> | null = safeStorage()): Saved {
  try {
    const raw = storage?.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Saved>) };
  } catch {
    /* unreadable: start fresh */
  }
  return structuredClone(DEFAULTS);
}

export function save(state: Saved, storage: Pick<Storage, 'setItem'> | null = safeStorage()): void {
  try {
    storage?.setItem(KEY, JSON.stringify({ ...state, log: state.log.slice(-400) }));
  } catch {
    /* full or blocked: carry on without saving */
  }
}

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Whether a tempo counts as cleared: it, or anything faster, has been. */
export function isCleared(state: Saved, id: string, bpm: number): boolean {
  return (state.cleared[id] ?? []).some((b) => b >= bpm);
}

const DAY = 86_400_000;
const dayOf = (ms: number): number => {
  const d = new Date(ms);
  return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / DAY);
};

/** Days in a row with at least one entry, counting back from today (or yesterday, if today is still empty). */
export function streak(log: LogEntry[], now = Date.now()): number {
  const days = new Set(log.map((e) => dayOf(e.at)));
  let day = dayOf(now);
  if (!days.has(day)) day--;
  let n = 0;
  while (days.has(day)) {
    n++;
    day--;
  }
  return n;
}

export function sameDay(a: number, b: number): boolean {
  return dayOf(a) === dayOf(b);
}
