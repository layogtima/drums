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
  /** The visualiser's colours: the neon it was modelled on, or the booklet's four. */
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

const VIEWS: readonly string[] = ['book', 'sheet', 'kit', 'log'];

/** A plain object: `{}`, but not null and not a list. */
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** The entries of a record that pass a test; anything else in it is dropped. */
function keep<T>(v: unknown, ok: (x: unknown) => x is T): Record<string, T> {
  const out: Record<string, T> = {};
  if (isRecord(v)) for (const [k, x] of Object.entries(v)) if (ok(x)) out[k] = x;
  return out;
}

function logEntry(v: unknown): LogEntry | null {
  if (
    !isRecord(v) ||
    !isNumber(v.at) ||
    typeof v.id !== 'string' ||
    typeof v.title !== 'string' ||
    !isNumber(v.bpm) ||
    !isNumber(v.seconds)
  )
    return null;
  return {
    at: v.at,
    id: v.id,
    title: v.title,
    bpm: v.bpm,
    seconds: v.seconds,
    passes: isNumber(v.passes) ? v.passes : 0,
    clean: isNumber(v.clean) ? v.clean : 0,
    mean: isNumber(v.mean) ? v.mean : null,
    spread: isNumber(v.spread) ? v.spread : null,
  };
}

/**
 * What was saved, read back with suspicion: storage can hold an older shape, half a write, or anything
 * a person typed into the developer tools. Each field is taken only if it is the kind of thing it should
 * be; anything else falls back to its default. What comes out is always a fresh, complete `Saved`.
 */
export function load(storage: Pick<Storage, 'getItem'> | null = safeStorage()): Saved {
  const out = structuredClone(DEFAULTS);
  let got: unknown = null;
  try {
    const raw = storage?.getItem(KEY);
    if (raw) got = JSON.parse(raw);
  } catch {
    /* unreadable: start fresh */
  }
  if (!isRecord(got)) return out;

  const text = (k: 'last' | 'part' | 'kit'): void => {
    const v = got[k];
    if (typeof v === 'string' && v) out[k] = v;
  };
  const flag = (k: 'click' | 'sub' | 'demo' | 'countIn' | 'neon' | 'labels' | 'bookOpen' | 'pageOpen' | 'kitOpen'): void => {
    const v = got[k];
    if (typeof v === 'boolean') out[k] = v;
  };
  text('last');
  text('part');
  text('kit');
  for (const k of ['click', 'sub', 'demo', 'countIn', 'neon', 'labels', 'bookOpen', 'pageOpen', 'kitOpen'] as const) flag(k);
  if (typeof got.view === 'string' && VIEWS.includes(got.view)) out.view = got.view as Saved['view'];
  if (isNumber(got.micLatency)) out.micLatency = got.micLatency;
  out.bpm = keep(got.bpm, isNumber);
  out.notes = keep(got.notes, (x): x is string => typeof x === 'string');
  out.kitUse = keep(got.kitUse, isNumber);
  out.cleared = keep(got.cleared, (x): x is number[] => Array.isArray(x) && x.every(isNumber));
  out.variants = Object.fromEntries(Object.entries(keep(got.variants, isRecord)).map(([k, v]) => [k, keep(v, isNumber)]));
  if (Array.isArray(got.log)) out.log = got.log.map(logEntry).filter((e): e is LogEntry => e !== null);
  // The page and the kit are never both folded away.
  if (!out.pageOpen && !out.kitOpen) out.pageOpen = true;
  return out;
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
