// Hit things. On time. The practice room: the booklet's pages, a metronome, the kit,
// and an ear. This file wires them together and draws the views: four of them, one at a
// time, on a phone; the book, the page and the kit side by side on a wide screen. The
// visualizer is a fifth thing that takes the whole screen from any of them.

import './style.css';
import { Audio, LETTER_VOICE, type Voice } from './audio';
import { Transport } from './clock';
import { BOOK, EXERCISES, PART_NAMES, clickOnly, exerciseById, type Exercise, type PartId } from './data';
import { ENDLESS_ID, Endless, loadEndless, type Phrase } from './endless';
import { Kit, voiceColor } from './kit';
import { ALL_KITS, KITS, KIT_ORDER, MACHINES_URL, MACHINE_LIST, kitDef, kitRow, localBank, machineBank, machineId, shuffled, variantCounts, type Bank, type KitId, type SampleMap } from './kits';
import { Ear } from './listen';
import { band, type Onset } from './onset';
import { Pacer } from './pace';
import { CORAL, PLUM, WHITE, YELLOW, mix } from './palette';
import { Room } from './room';
import { CLEAN, Scorer, grade, sayEven, sayHit, sayLean, summarize, verdict, type PassStats } from './score';
import { Sheet } from './sheet';
import { isCleared, load, sameDay, save, streak, type LogEntry, type Saved } from './store';
import { buildTimeline, type Timeline } from './timeline';
import { type Lights, Viz } from './viz';
import { Deep } from './viz3d';

type View = Saved['view'];

/** An element that is always on the page. One that is missing is a mistake in the markup, and says which. */
const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`No element with the id "${id}"`);
  return el as T;
};
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const saved = load();
const audio = new Audio();
const room = new Room();
const kit = new Kit(audio);
kit.labels = saved.labels;
/** The flat visualizer, until the deep one has been opened and found to work. */
let lights: Lights = new Viz();
let deep: boolean | null = null;
/** For tests: stop the frame loop driving the visualizer, so a script can step it frame by frame. */
let frozen = false;
const ear = new Ear();
const scorer = new Scorer();

let ex: Exercise = exerciseById(saved.last) ?? clickOnly();
/** Endless mode's writer while it is the thing on the stand, and the pass on the page. */
let run: Endless | null = null;
let shownPass = 0;
let tl: Timeline = buildTimeline(ex);
const transport = new Transport(audio, tl);
transport.opts = { click: saved.click, sub: saved.sub, demo: saved.demo, countIn: saved.countIn };
transport.listener = scorer;

const pacer = new Pacer();
const listenBtn = $('listen');
const canvas = $<HTMLCanvasElement>('stage');
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
room.mount($<HTMLCanvasElement>('paper'));
let sheet: Sheet | null = null;
let view: View = saved.view;
/** A screen wide enough for the book, the page and the kit at once. */
const wideMq = matchMedia('(min-width: 1100px) and (min-height: 560px)');
let wide = wideMq.matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** The visualizer has the screen. */
let viz = false;

// ── one run of the transport, from play to stop ──────────────────────────────

interface Session {
  startedAt: number;
  bpm: number;
  /** Passes that were judged. */
  passes: PassStats[];
  /** Clean passes in a row. */
  streak: number;
  /** Passes spoiled by a tempo change. */
  skip: Set<number>;
  /** Pass → the heard time after which it can be summed up. */
  closing: Map<number, number>;
  /** Hits on the on-screen kit or over MIDI. */
  kitHits: number;
  /** What the microphone heard before the first pass, for measuring latency. */
  countHits: Onset[];
  /** Offsets of hits in improvised bars, against the nearest eighth note. */
  freeMs: number[];
  calibrated: boolean;
}

let session: Session | null = null;
/** The dots on the timing strip: where in the loop, and how far off. */
let strip: { x: number; ms: number | null }[] = [];
/** The pass before, drawn faint underneath so the strip is never bare. */
let stripBefore: typeof strip = [];
let last: PassStats | null = null;
/** How loud the click is at the microphone, when it can hear it at all. */
let clickPeak = 0;
let wakeLock: WakeLockSentinel | null = null;
/** Controls hidden: only the kit, or only the visualiser. They come back near the edges of the screen. */
let clean = false;
let cleanSides: { book: boolean; page: boolean; kit: boolean } | null = null;
let peekTimer = 0;
let cleanTold = false;

const micLatency = (): number => saved.micLatency ?? audio.outputLatency + 0.03;
const judging = (): boolean => ear.active || (session?.kitHits ?? 0) > 0;
/** Saved as the desk really is: the fold that hiding the controls makes is temporary, and is not written down. */
const persist = (): void => save(cleanSides ? { ...saved, bookOpen: cleanSides.book, pageOpen: cleanSides.page, kitOpen: cleanSides.kit } : saved);

// ── choosing what to play ────────────────────────────────────────────────────

function defaultBpm(e: Exercise): number {
  return saved.bpm[e.id] ?? (e.level < 3 ? 80 : 60);
}

/** Counts every choice, so a slow one (Endless, loading its bars) can tell it has been overtaken. */
let picked = 0;

function select(next: Exercise, go: View | null = 'sheet'): void {
  picked++;
  stop();
  run = null;
  transport.next = null;
  ex = next;
  tl = buildTimeline(ex);
  transport.timeline = tl;
  transport.setBpm(defaultBpm(ex));
  saved.last = ex.id;
  last = null;
  strip = [];
  stripBefore = [];
  persist();
  renderSheet();
  renderKitOverlay();
  renderDots(tl.bars[0].len, -1);
  renderTempo();
  say('');
  if (go) show(go);
  else if (wide) renderBookProgress(true);
}

/** Endless: four bars at a time, written as you play. The bars load the first time it is picked. */
async function selectEndless(go: View | null = 'sheet'): Promise<void> {
  const mine = ++picked;
  try {
    await loadEndless();
  } catch {
    if (mine === picked) toast('Endless mode didn’t load. Are you offline?');
    return;
  }
  // Something else was chosen while the bars were loading: that stands.
  if (mine !== picked) return;
  const fresh = newRun();
  select(fresh.phrase(0).ex, null);
  run = fresh;
  transport.next = (pass) => (run ? run.phrase(pass).tl : null);
  turnPhrase(0);
  if (go) show(go);
}

function newRun(): Endless {
  const r = new Endless();
  // With the demo on, it stops teaching and shows off.
  r.show = () => transport.opts.demo;
  return r;
}

/** The demo went on or off: rewrite whatever has not been scheduled yet, so it follows at once. */
function rewriteEndless(): void {
  if (!run) return;
  if (!transport.playing) {
    run = newRun();
    transport.timeline = run.phrase(0).tl;
    turnPhrase(0);
    return;
  }
  // Anything up to a fifth of a second ahead may already be on its way to the speakers.
  const soonest = Math.floor(transport.beatAt(audio.now + 0.3) / tl.beats) + 1;
  run.forget(Math.max(soonest, shownPass + 1));
  turnPhrase(shownPass);
}

/** The phrase for a pass, from whichever writer is running, or the plain loop. */
function phraseTl(pass: number): Timeline {
  return run ? run.phrase(pass).tl : tl;
}

/** Endless: put a pass's phrase on the page, with the next one waiting underneath. */
function turnPhrase(pass: number): void {
  if (!run) return;
  const p = run.phrase(pass);
  shownPass = pass;
  ex = p.ex;
  tl = p.tl;
  renderPhrase(p, run.phrase(pass + 1));
}

function neighbour(step: number): Exercise | null {
  const i = EXERCISES.findIndex((e) => e.id === ex.id);
  return i < 0 ? null : (EXERCISES[i + step] ?? null);
}

// ── transport ────────────────────────────────────────────────────────────────

function play(): void {
  if (transport.playing) return;
  scorer.reset();
  scorer.reach = Math.min(0.12, Math.max(0.05, 0.45 * tl.minGap * transport.spb));
  session = {
    startedAt: performance.now(),
    bpm: transport.bpm,
    passes: [],
    streak: 0,
    skip: new Set(),
    closing: new Map(),
    kitHits: 0,
    countHits: [],
    freeMs: [],
    calibrated: false,
  };
  strip = [];
  stripBefore = [];
  sheet?.clearMarks();
  transport.start();
  if (!transport.playing) {
    session = null;
    toast('This browser won’t play sound, I’m afraid.');
    return;
  }
  navigator.wakeLock
    ?.request('screen')
    .then((l) => {
      wakeLock = l;
    })
    .catch(() => {});
  syncPlay();
}

function stop(): void {
  if (!transport.playing) return;
  transport.stop();
  wakeLock?.release().catch(() => {});
  wakeLock = null;
  const s = session;
  session = null;
  sheet?.setPosition(null, false);
  if (run) {
    // Next time starts a new story, and the page shows its first phrase.
    run = newRun();
    transport.timeline = run.phrase(0).tl;
    turnPhrase(0);
  }
  renderDots(tl.bars[0].len, -1);
  syncPlay();
  if (!s) return;
  const seconds = Math.round((performance.now() - s.startedAt) / 1000);
  if (seconds < 12 && !s.passes.length) return;
  const judged = s.passes.filter((p) => p.hit > 0);
  const n = judged.reduce((a, p) => a + p.hit, 0);
  const entry: LogEntry = {
    at: Date.now(),
    id: ex.id,
    title: ex.title,
    bpm: s.bpm,
    seconds,
    passes: s.passes.length,
    clean: s.passes.filter((p) => p.clean).length,
    mean: n ? Math.round(judged.reduce((a, p) => a + p.mean * p.hit, 0) / n) : null,
    spread: n ? Math.round(judged.reduce((a, p) => a + p.spread * p.hit, 0) / n) : null,
  };
  saved.log.push(entry);
  persist();
  if (view === 'log') renderLog();
}

let bpmTimer = 0;
function setBpm(bpm: number): void {
  const before = transport.bpm;
  transport.setBpm(bpm);
  if (transport.bpm === before) return;
  saved.bpm[ex.id] = transport.bpm;
  // A held − or + changes the tempo nine times a second: it is written down once it settles.
  clearTimeout(bpmTimer);
  bpmTimer = window.setTimeout(persist, 300);
  if (session) {
    // The pass in progress straddles two tempos: it does not count.
    const pass = Math.floor(transport.beatAt(audio.now) / tl.beats);
    session.skip.add(pass);
    session.streak = 0;
    session.bpm = transport.bpm;
    scorer.reset();
  }
  renderTempo();
}

// ── hits ─────────────────────────────────────────────────────────────────────

/** A hit at `time` on the audio clock, with latency already taken out. */
function onHit(time: number): void {
  if (!session || !transport.playing) return;
  const res = scorer.hit(time);
  const beat = transport.beatAt(time);
  const x = (((beat % tl.beats) + tl.beats) % tl.beats) / tl.beats;
  if (res.kind === 'note') {
    // In endless mode an early hit can belong to the phrase that has not reached the page yet.
    if (!run || res.pass === shownPass) sheet?.mark(res.key, grade(res.ms));
    const ptl = phraseTl(res.pass);
    strip.push({ x: ptl.onsets[res.key].beat / ptl.beats, ms: res.ms });
    say(sayHit(res.ms));
  } else if (res.kind === 'free' && beat >= -0.25) {
    // Nothing written here, so the nearest eighth note is the mark.
    const ms = (beat - Math.round(beat * 2) / 2) * transport.spb * 1000;
    session.freeMs.push(ms);
    strip.push({ x, ms });
    say(sayHit(ms));
  }
  drawStrip();
}

function onMic(o: Onset): void {
  const b = band(o);
  const color = b === 'low' ? CORAL : b === 'mid' ? YELLOW : WHITE;
  const f = kit.visible ? kit.floor() : null;
  const loudness = 0.35 + Math.min(1, o.peak * 2.5) * 0.65;
  // The visualizer and the painted kit cannot tell a tom from a snare by ear, only low from middle from high.
  const voice: Voice = b === 'low' ? 'kick' : b === 'mid' ? 'snare' : 'hatC';
  const lat = micLatency();
  // With the click on a speaker, the microphone hears it too. A sound that lands on a
  // click and is no louder than one is the click.
  let isClick = false;
  if (transport.playing && clickPeak > 0 && transport.opts.click) {
    const beat = transport.beatAt(o.time - lat);
    const grid = transport.opts.sub ? 2 : 1;
    const off = Math.abs(beat - Math.round(beat * grid) / grid) * transport.spb;
    isClick = off < 0.025 && o.peak < clickPeak * 1.8;
  }
  if (viz) lights.hit(voice, loudness);
  // Your real kit, heard: the painted one answers it. Not while the demo is playing it already.
  else if (kit.visible && !isClick && !(transport.playing && transport.opts.demo)) kit.show(voice, loudness);
  else room.ripple(f ? (f.x0 + f.x1) / 2 : innerWidth / 2, (f?.y ?? innerHeight * 0.68) - 60, color, loudness, T);
  if (!session || !transport.playing) return;
  if (o.time < transport.timeOf(0) + 0.3) session.countHits.push(o);
  if (isClick) return;
  if (o.time - lat < transport.timeOf(0) - scorer.reach) return;
  onHit(o.time - lat);
}

/**
 * During the count-in nobody is playing, so anything the microphone hears just after
 * each click is the click itself. If that happens every time, and by the same amount,
 * the gap is the round trip from speaker to microphone, and the level is how loud the
 * click sounds from here.
 */
function calibrate(): void {
  const s = session;
  if (!s || s.calibrated || !ear.active) return;
  s.calibrated = true;
  const delays: number[] = [];
  const peaks: number[] = [];
  for (const c of transport.countClicks) {
    const o = s.countHits.find((h) => h.time > c + 0.004 && h.time < c + 0.35);
    if (o) {
      delays.push(o.time - c);
      peaks.push(o.peak);
    }
  }
  if (delays.length < Math.max(3, transport.countClicks.length - 1)) {
    clickPeak = 0;
    return;
  }
  delays.sort((a, b) => a - b);
  peaks.sort((a, b) => a - b);
  if (delays[delays.length - 1] - delays[0] > 0.012) return;
  saved.micLatency = delays[delays.length >> 1];
  clickPeak = peaks[peaks.length >> 1];
  persist();
  say('I heard the click – we’re in step now.');
}

function closePass(pass: number): void {
  const s = session;
  if (!s) return;
  let stats = scorer.close(pass);
  const free = s.freeMs;
  s.freeMs = [];
  if (s.skip.has(pass) || !judging()) return;
  if (!stats.expected) {
    if (!free.length) return;
    // An improvised pass: judged against the grid, never against the page.
    stats = { ...summarize(pass, free.map((ms) => ({ key: 0, pass, ms })), 0, 0), clean: false };
    last = stats;
    const lean = stats.mean < -CLEAN.mean ? 'Ahead of the beat.' : stats.mean > CLEAN.mean ? 'Behind the beat.' : 'On the beat.';
    say(lean);
    renderFeedback(lean, true);
    return;
  }
  s.passes.push(stats);
  last = stats;
  run?.result(stats.clean);
  s.streak = stats.clean ? s.streak + 1 : 0;
  const line = verdict(stats);
  say(stats.clean ? `${line} ${s.streak} of 3.` : line);
  renderFeedback(line);
  if (s.streak >= 3) {
    s.streak = 0;
    const list = (saved.cleared[ex.id] ??= []);
    if (!list.includes(transport.bpm)) list.push(transport.bpm);
    persist();
    renderTempo();
    renderBookRow(ex.id);
    room.ripple(innerWidth / 2, innerHeight / 2, YELLOW, 1, T);
    toast(`Three clean passes at ${transport.bpm}! That tempo is circled. Ready for ${transport.bpm + 5}?`);
  }
}

// ── frame ────────────────────────────────────────────────────────────────────

let T = performance.now() / 1000;
let dpr = 1;
let dirty = true;

let drawnAt = 0;

function frame(ms: number): void {
  const now = ms / 1000;
  const dt = Math.min(0.05, now - T);
  T = now;
  stepFold();

  if (transport.playing && session) {
    const heard = audio.now - audio.outputLatency;
    for (const cue of transport.due(heard)) {
      if (cue.kind === 'count') {
        renderDots(cue.of, cue.n);
        say(String(cue.n + 1));
        if (viz) lights.beat(false);
        else pulseDot(cue.n, PLUM);
      } else if (cue.kind === 'beat') {
        const bar = tl.bars[cue.click.bar];
        renderDots(bar.len, cue.click.inBar);
        $('cover')?.setAttribute('data-col', String(cue.click.inBar % 4));
        if (viz) lights.beat(cue.click.inBar === 0);
        else pulseDot(cue.click.inBar, cue.click.inBar === 0 ? CORAL : mix(PLUM, WHITE, 0.25));
      } else if (cue.kind === 'note') {
        const bar = tl.bars[cue.note.bar];
        sheet?.flash(cue.note.bar, cue.note.beat - bar.start, T);
        if (transport.opts.demo) {
          for (const letter of cue.note.notes) kit.show(LETTER_VOICE[letter], cue.note.accent ? 1 : 0.75);
        } else if (viz) {
          // In the visualizer the written notes move the picture even when nothing is sounding them.
          for (const letter of cue.note.notes) lights.hit(LETTER_VOICE[letter], cue.note.accent ? 1 : 0.75);
        }
      } else if (cue.kind === 'pass') {
        if (run && cue.pass !== shownPass) turnPhrase(cue.pass);
        if (cue.pass === 0) {
          calibrate();
          if ($('say').textContent?.length === 1) say('');
        } else {
          // Late notes, and the microphone's own delay, get a moment before the pass is summed up.
          session.closing.set(cue.pass - 1, cue.time + scorer.reach + (ear.active ? micLatency() + 0.08 : 0.05));
        }
        stripBefore = strip;
        strip = [];
        drawStrip();
      }
    }
    const lag = ear.active ? micLatency() + 0.05 : 0;
    if (judging()) {
      for (const j of scorer.missed(heard - lag)) {
        if (!run || j.pass === shownPass) sheet?.mark(j.key, 'miss');
        const ptl = phraseTl(j.pass);
        strip.push({ x: ptl.onsets[j.key].beat / ptl.beats, ms: null });
        drawStrip();
      }
    }
    for (const [pass, at] of session.closing) {
      if (heard >= at) {
        session.closing.delete(pass);
        closePass(pass);
      }
    }
    const beat = transport.beatAt(heard);
    sheet?.setPosition(beat >= 0 ? beat % tl.beats : null, view === 'sheet');
  }
  sheet?.tick(T);

  if (ear.active) listenBtn.style.setProperty('--lv', String(Math.min(1, ear.level * 6)));

  kit.still = calm.matches;
  room.still = calm.matches;
  const kitMoving = kit.step(T, dt);
  // The kit stands on a floor that is a live scope. Where there is no kit, there is no floor.
  const floor = kit.visible ? kit.floor() : null;
  placeKitFoot(floor);
  const out = audio.scope();
  const mic = ear.active ? ear.scope() : null;
  lights.still = calm.matches;
  lights.level = Math.max(out?.peak ?? 0, mic?.peak ?? 0);
  if (viz && !frozen) {
    lights.hear(audio.spectrum(), ear.active ? ear.spectrum() : null);
    lights.step(dt);
  }
  const loud = (out?.peak ?? 0) > 0.002 || (mic?.peak ?? 0) > 0.004;
  // Something happening is drawn every frame. Nothing happening still drifts and breathes,
  // but twenty times a second is plenty for that, and kinder to a phone's battery.
  // The visualizer never stops turning, unless it has been asked to hold still.
  const busy = dirty || kitMoving || room.active || loud || transport.playing || (viz && (!calm.matches || lights.energy > 0.01));
  // Slow frames while things move: draw the stage a little less sharp (see pace.ts).
  if (!viz && pacer.frame(dt, busy, Math.min(window.devicePixelRatio || 1, 2))) layout();
  if (busy || (!calm.matches && now - drawnAt > 0.05)) {
    dirty = false;
    drawnAt = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (viz) {
      if (!frozen) lights.draw(ctx, innerWidth, innerHeight, dpr);
    } else {
      room.draw(ctx, innerWidth, innerHeight, T, floor, out, mic);
      if (kit.visible) kit.draw(ctx, dpr);
    }
  }
  requestAnimationFrame(frame);
}

/** A small wave from one of the dock's beat dots. */
function pulseDot(i: number, color: string): void {
  const dot = $('dots').children[i] as HTMLElement | undefined;
  if (!dot) return;
  const r = dot.getBoundingClientRect();
  room.ripple(r.left + r.width / 2, r.top + r.height / 2, color, i === 0 ? 0.3 : 0.18, T, r.width / 2, r.height / 2);
}

/** The sound choice sits under the painting like a caption, on the floor the kit stands on. */
let footAt = '';
let footH = 64;
const FOOT_GAP = 14;
const FOOT_MIN = 460;
/** The box the kit was last laid out in, left to right. */
let kitBox = { x0: 0, x1: 0 };

function layKit(x0: number, y0: number, x1: number, y1: number): void {
  kitBox = { x0, x1 };
  kit.layout(x0, y0, x1, y1);
}
function placeKitFoot(f: ReturnType<Kit['floor']>): void {
  const at = f ? `${Math.round(f.x0)},${Math.round(f.x1)},${Math.round(f.y)}` : '';
  if (at === footAt) return;
  footAt = at;
  const el = document.getElementById('kitfoot');
  if (!el || !f) return;
  // As wide as the floor, but never so narrow that the row of kits stacks up under a small kit, nor wider than the kit's own box.
  const w = Math.min(kitBox.x1 - kitBox.x0, Math.max(f.x1 - f.x0, FOOT_MIN));
  const left = Math.min(Math.max((f.x0 + f.x1 - w) / 2, kitBox.x0), Math.max(kitBox.x0, kitBox.x1 - w));
  el.style.left = `${Math.round(left)}px`;
  el.style.width = `${Math.round(w)}px`;
  el.style.top = `${Math.round(f.y + FOOT_GAP)}px`;
  // The kit leaves room for its caption. If the caption has wrapped or unwrapped, the kit makes room again.
  const h = el.offsetHeight;
  if (h > 0 && Math.abs(h - footH) > 1) {
    footH = h;
    if (!fold) layout();
  }
}

/** How far up from the metronome the kit's own box ends: a margin, and the caption that hangs under the kit. */
function kitBottom(m: number): number {
  const dockTop = $('dock').getBoundingClientRect().top;
  return (dockTop > 0 ? dockTop : innerHeight) - m - footH - FOOT_GAP;
}

/** On a desk the kit has the right-hand column to itself, above the metronome (unless it is folded away). */
function placeDeskKit(): void {
  const m = Math.min(18, Math.max(6, Math.min(innerWidth, innerHeight) * 0.025));
  const r = $('kit').getBoundingClientRect();
  if (r.width > 0) layKit(r.left + m, r.top + 84, r.right - m, kitBottom(m));
}

function layout(): void {
  // Past two pixels to the point nobody can see the difference, and every frame pays for it.
  dpr = Math.min(window.devicePixelRatio || 1, 2) * pacer.share;
  // Setting a canvas's size clears it and reallocates it, even to the size it already has.
  const cw = Math.round(innerWidth * dpr);
  const ch = Math.round(innerHeight * dpr);
  if (canvas.width !== cw) canvas.width = cw;
  if (canvas.height !== ch) canvas.height = ch;
  sheet?.remeasure();
  const cs = getComputedStyle($('safe'));
  const m = Math.min(18, Math.max(6, Math.min(innerWidth, innerHeight) * 0.025));
  const dockTop = $('dock').getBoundingClientRect().top;
  const bottom = (dockTop > 0 ? dockTop : innerHeight) - m;
  if (clean && !viz) {
    // Controls hidden: the kit has the whole screen.
    layKit((parseFloat(cs.paddingLeft) || 0) + m, (parseFloat(cs.paddingTop) || 0) + m, innerWidth - (parseFloat(cs.paddingRight) || 0) - m, innerHeight - (parseFloat(cs.paddingBottom) || 0) - m);
  } else if (wide) {
    placeDeskKit();
  } else {
    const top = (parseFloat(cs.paddingTop) || 0) + 52;
    layKit((parseFloat(cs.paddingLeft) || 0) + m, top, innerWidth - (parseFloat(cs.paddingRight) || 0) - m, kitBottom(m));
  }
  lights.place(0, (parseFloat(cs.paddingTop) || 0) + 40, innerWidth, bottom);
  fitParts();
  dirty = true;
}

// ── views ────────────────────────────────────────────────────────────────────

function show(next: View): void {
  // On a wide screen the book and the kit are always there; only the middle changes.
  if (wide && (next === 'book' || next === 'kit')) next = 'sheet';
  if (clean && !viz && !wide && next !== 'kit') setClean(false, false);
  view = next;
  saved.view = next;
  persist();
  document.body.dataset.view = next;
  document.body.classList.toggle('wide', wide);
  const noBook = wide && !saved.bookOpen;
  const noKit = wide && !saved.kitOpen;
  const noPage = wide && !saved.pageOpen;
  applyFold(noBook, noPage, noKit, foldNext);
  foldNext = false;
  // A kit that is sliding away stays drawn until it has gone.
  kit.visible = !viz && (wide ? !document.body.classList.contains('nokit') : next === 'kit');
  // With the kit folded away the keyboard still plays it, as in the visualiser.
  kit.keys = viz || noKit;
  for (const b of document.querySelectorAll<HTMLElement>('#nav button')) b.setAttribute('aria-current', String(b.dataset.go === next));
  renderDeskbar();
  if (next === 'log') renderLog();
  if (next === 'book' || wide) renderBookProgress();
  layout();
  if (next === 'sheet') drawStrip();
}

/**
 * The visualizer takes the whole screen. The kit is still there to be played, by keys,
 * MIDI, the demo or the microphone, and by touching the picture; it is just not drawn.
 */
/**
 * On a desk: fold the book, the page or the kit away, or bring it back. Page alone is focus
 * mode; kit alone is a practice pad. The page and the kit are never both away: hiding one
 * when the other is already hidden brings the other back.
 */
function setSides(book: boolean, page: boolean, kitOpen: boolean, wasHiding?: 'page' | 'kit'): void {
  if (!page && !kitOpen) {
    if (wasHiding === 'page') kitOpen = true;
    else page = true;
  }
  saved.bookOpen = book;
  saved.pageOpen = page;
  saved.kitOpen = kitOpen;
  foldNext = true;
  show(view);
}

/**
 * The desk's columns, from what is open: always three tracks (book, page, kit), a folded one at
 * zero, so that folding and unfolding can slide. The metronome sits under the kit, or under the
 * page when the kit is away.
 */
function deskTracks(noBook: boolean, noPage: boolean, noKit: boolean): { cols: string; areas: string } {
  const book = noBook ? '0px' : 'clamp(300px, 24vw, 360px)';
  const page = noPage ? '0px' : 'minmax(0, 1fr)';
  const kitCol = noKit ? '0px' : noPage ? 'minmax(0, 1fr)' : 'minmax(380px, 34vw)';
  const under = noKit ? `'book dock kit'` : `'book main dock'`;
  return { cols: `${book} ${page} ${kitCol}`, areas: `'bar bar bar' 'book main kit' ${under}` };
}

const FOLD_MS = 460;
let foldNext = false;
let fold: { t0: number; from: number[]; to: number[]; end: () => void } | null = null;

const trackPx = (): number[] => getComputedStyle(document.body).gridTemplateColumns.split(' ').map((v) => parseFloat(v) || 0);
const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Fold the desk's columns to match what is open. From a switch, the columns slide: the book
 * slides out to the left, the kit (painting and all) out to the right, the page fades, and the
 * metronome settles into its new place. Reduced motion, or anything else, just snaps.
 */
function applyFold(noBook: boolean, noPage: boolean, noKit: boolean, animate: boolean): void {
  const body = document.body;
  const st = body.style;
  fold?.end();
  if (!wide) {
    for (const [c, on] of [['nobook', noBook], ['nokit', noKit], ['nopage', noPage]] as const) body.classList.toggle(c, on);
    st.gridTemplateColumns = st.gridTemplateRows = st.gridTemplateAreas = '';
    return;
  }
  const was = { book: body.classList.contains('nobook'), kit: body.classList.contains('nokit'), page: body.classList.contains('nopage') };
  const moves = { book: was.book !== noBook, kit: was.kit !== noKit, page: was.page !== noPage };
  const { cols, areas } = deskTracks(noBook, noPage, noKit);
  st.gridTemplateRows = 'auto minmax(0, 1fr) auto';
  const snap = () => {
    body.classList.toggle('nobook', noBook);
    body.classList.toggle('nokit', noKit);
    body.classList.toggle('nopage', noPage);
    st.gridTemplateAreas = areas;
    st.gridTemplateColumns = cols;
  };
  if (!animate || calm.matches || !(moves.book || moves.kit || moves.page) || st.gridTemplateColumns === '') {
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
  const pin = (el: HTMLElement, w: number, side: string) => {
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
      faders.push(el.animate(noPage ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], noPage ? { duration: FOLD_MS * 0.35, easing: 'ease-in', fill: 'both' } : { duration: FOLD_MS * 0.4 + 140, delay: FOLD_MS * 0.65, easing: 'ease-out', fill: 'both' }));
    }
  }
  // The metronome changes column when the kit comes or goes: it fades into its new place.
  if (moves.kit || moves.page) {
    $('dock').animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: FOLD_MS * 0.45, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' });
  }

  fold = {
    t0: performance.now(),
    from,
    to,
    end: () => {
      fold = null;
      for (const el of pinned) el.style.width = el.style.justifySelf = '';
      for (const a of faders) {
        if (noPage) a.cancel();
        else a.finished.then(() => a.cancel(), () => {});
      }
      body.classList.remove('folding');
      snap();
      kit.visible = !viz && !noKit;
      layout();
    },
  };
}

/** One step of a fold, from the frame loop: the tracks move, and the kit's painting follows its column. */
function stepFold(): void {
  if (!fold) return;
  const t = Math.min(1, (performance.now() - fold.t0) / FOLD_MS);
  const e = ease(t);
  const f = fold;
  document.body.style.gridTemplateColumns = f.from.map((a, i) => `${a + (f.to[i] - a) * e}px`).join(' ');
  if (t >= 1) {
    f.end();
    return;
  }
  placeDeskKit();
  dirty = true;
}

/** The desk bar: a panel switch at each edge, filled while that column shows. */
function renderDeskbar(): void {
  const bar = $('deskbar');
  bar.hidden = !wide || viz;
  for (const b of bar.querySelectorAll<HTMLElement>('[data-side]')) {
    const side = b.dataset.side as 'book' | 'kit';
    const on = side === 'book' ? saved.bookOpen : saved.kitOpen;
    b.setAttribute('aria-pressed', String(on));
    if (side === 'book') b.title = `${on ? 'Hide' : 'Show'} the book  [`;
    if (side === 'kit') b.title = `${on ? 'Hide' : 'Show'} the kit  ]`;
  }
  renderWiden();
}

/** The kit's own switch, top right of the kit: let it fill the desk, or put the page back. */
function renderWiden(): void {
  const b = document.getElementById('widen');
  if (!b) return;
  const big = !saved.pageOpen;
  b.classList.toggle('on', big);
  b.setAttribute('aria-label', big ? 'Put the page back' : 'Just the kit');
  b.title = big ? 'Put the page back' : 'Just the kit';
  b.innerHTML = big ? ICON.narrow : ICON.wide;
}

/** Book state before the kit took the whole desk, so narrowing it again puts things back as they were. */
let bookBeforeWide = true;

function deskSide(side: string): void {
  if (clean && !viz) {
    setClean(false);
    return;
  }
  const { bookOpen: b, pageOpen: p, kitOpen: k } = saved;
  if (side === 'book') setSides(!b, p, k);
  else if (side === 'kit') setSides(b, p, !k, 'kit');
  else if (side === 'log') {
    // The log takes the page's place; pressed again, the page comes back.
    saved.pageOpen = true;
    show(view === 'log' ? 'sheet' : 'log');
  } else if (side === 'page') {
    // Page always brings the page back, in the middle.
    saved.pageOpen = true;
    show('sheet');
  } else if (side === 'wide') {
    if (p) {
      bookBeforeWide = b;
      setSides(false, false, true);
    } else setSides(bookBeforeWide, true, true);
  }
}

const ICON = {
  wide: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 1.5h5v5M14.5 1.5 9 7M6.5 14.5h-5v-5M1.5 14.5 7 9"/></svg>',
  narrow: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M14.5 6.5h-5v-5M9.5 6.5 15 1M1.5 9.5h5v5M6.5 9.5 1 15"/></svg>',
  full: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 5.5v-4h4M10.5 1.5h4v4M14.5 10.5v4h-4M5.5 14.5h-4v-4"/></svg>',
  fit: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 1.5v4h-4M14.5 5.5h-4v-4M10.5 14.5v-4h4M1.5 10.5h4v4"/></svg>',
  viz: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="2.4"/><circle cx="8" cy="8" r="5.2" stroke-dasharray="1.6 1.6"/><path d="M8 .8v1.4M8 13.8v1.4M.8 8h1.4M13.8 8h1.4"/></svg>',
  midi: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><circle cx="4.6" cy="8" r=".7"/><circle cx="11.4" cy="8" r=".7"/><circle cx="5.6" cy="5.2" r=".7"/><circle cx="10.4" cy="5.2" r=".7"/><circle cx="8" cy="4.2" r=".7"/><path d="M7 12.2h2"/></svg>',
  labels: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.8 8.6V2.4a.6.6 0 0 1 .6-.6h6.2l5.6 5.6a.9.9 0 0 1 0 1.3l-4.9 4.9a.9.9 0 0 1-1.3 0z"/><circle cx="5" cy="5" r="1.1"/></svg>',
  eye: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M1 8s2.6-4.6 7-4.6S15 8 15 8s-2.6 4.6-7 4.6S1 8 1 8z"/><circle cx="8" cy="8" r="2.1"/></svg>',
  eyeOff: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M1 8s2.6-4.6 7-4.6S15 8 15 8s-2.6 4.6-7 4.6S1 8 1 8z"/><circle cx="8" cy="8" r="2.1"/><path d="M2.2 13.8 13.8 2.2"/></svg>',
  shuffle: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 4.5h3c3 0 4 7 7 7h3M12.5 9.5l2 2-2 2M1.5 11.5h3c1.2 0 2-1 2.7-2.3M9 6.5c.7-1.2 1.5-2 2.5-2h3M12.5 2.5l2 2-2 2"/></svg>',
};

// ── full screen ───────────────────────────────────────────────────────────
// Where the browser can (not iPhone Safari: there, Add to Home Screen does the same).

type Webkit = { webkitFullscreenElement?: Element; webkitFullscreenEnabled?: boolean; webkitExitFullscreen?: () => void };
type WebkitEl = { webkitRequestFullscreen?: () => void };

function isFull(): boolean {
  return !!(document.fullscreenElement ?? (document as unknown as Webkit).webkitFullscreenElement);
}

// A sheet (About, the drum machines) closes the way it opened: it plays its exit, then the dialog shuts.
// Esc and a tap on the dimmed room outside the sheet close it the same way.
function closeSheet(id: string): void {
  const d = $(id) as HTMLDialogElement;
  if (!d.open || d.classList.contains('closing')) return;
  d.classList.add('closing');
  const done = () => {
    d.classList.remove('closing');
    d.close();
  };
  d.addEventListener('animationend', done, { once: true });
  setTimeout(() => d.open && d.classList.contains('closing') && done(), 400);
}

for (const id of ['aboutbox']) {
  const d = $(id) as HTMLDialogElement;
  d.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeSheet(id);
  });
  d.addEventListener('click', (e) => {
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeSheet(id);
  });
}

function toggleFull(): void {
  const d = document as unknown as Webkit;
  const el = document.documentElement;
  if (isFull()) {
    if (document.exitFullscreen) void document.exitFullscreen().catch(() => {});
    else d.webkitExitFullscreen?.();
  } else if (el.requestFullscreen) {
    void el.requestFullscreen({ navigationUI: 'hide' }).catch(() => toast('This browser won’t go full screen.'));
  } else (el as unknown as WebkitEl).webkitRequestFullscreen?.();
}

function renderFull(): void {
  const can = document.fullscreenEnabled || !!(document as unknown as Webkit).webkitFullscreenEnabled;
  const on = isFull();
  for (const b of document.querySelectorAll<HTMLButtonElement>('.full')) {
    b.hidden = !can;
    if (b.classList.contains('icon')) {
      b.innerHTML = on ? ICON.fit : ICON.full;
      b.title = on ? 'Leave full screen' : 'Full screen';
    } else b.textContent = on ? 'Fit' : 'Full';
    b.setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen');
  }
}

document.addEventListener('fullscreenchange', renderFull);
document.addEventListener('webkitfullscreenchange', renderFull);
renderFull();

function setViz(on: boolean): void {
  if (on === viz) return;
  if (!on && clean) setClean(false, false);
  viz = on;
  // The deep one is made the first time it is wanted: it is a lot to build for nothing.
  if (on && deep === null) {
    const made = Deep.make($<HTMLCanvasElement>('deep'));
    deep = !!made;
    if (made) {
      lights = made;
      // The graphics card can take its picture back at any time (a sleeping laptop, a busy phone):
      // the flat visualiser carries on from there.
      made.onLost = () => {
        deep = false;
        lights = new Viz();
        lights.neon = saved.neon;
        document.body.classList.remove('deep');
        $('vizlook').hidden = true;
        dirty = true;
      };
    }
    document.body.classList.toggle('deep', deep);
  }
  lights.neon = saved.neon;
  renderLook();
  renderHide();
  $('vizlook').hidden = !deep;
  document.body.classList.toggle('viz', on);
  const keys = matchMedia('(hover: hover) and (pointer: fine)').matches;
  $('vizhint').textContent = keys ? 'Play the keys, or press play. Esc to leave.' : 'Touch it. The middle is the bass drum.';
  show(view);
}

/** Where hiding the controls means anything: the visualiser, or the kit when it is what you are looking at. */
const kitInView = (): boolean => viz || (wide ? saved.kitOpen : view === 'kit');

/**
 * Hide the controls, or bring them back. On a desk the kit gets the whole screen while they are
 * hidden, and the columns come back as they were.
 */
function setClean(on: boolean, redraw = true): void {
  if (on === clean || (on && !kitInView())) return;
  clean = on;
  if (on && wide && !viz) {
    cleanSides = { book: saved.bookOpen, page: saved.pageOpen, kit: saved.kitOpen };
    saved.bookOpen = false;
    saved.pageOpen = false;
    saved.kitOpen = true;
  } else if (!on && cleanSides) {
    saved.bookOpen = cleanSides.book;
    saved.pageOpen = cleanSides.page;
    saved.kitOpen = cleanSides.kit;
    cleanSides = null;
  }
  document.body.classList.toggle('clean', on);
  document.body.classList.remove('peek');
  renderHide();
  if (on && !cleanTold) {
    cleanTold = true;
    toast(matchMedia('(hover: hover) and (pointer: fine)').matches ? 'Controls hidden. Move to the edge of the screen to find them, or press C.' : 'Controls hidden. The eye in the corner brings them back.');
  }
  if (redraw) show(view);
}

function renderHide(): void {
  for (const b of document.querySelectorAll<HTMLElement>('button.hide')) {
    b.innerHTML = clean ? ICON.eye : ICON.eyeOff;
    b.setAttribute('aria-label', clean ? 'Show the controls' : 'Hide the controls');
    b.title = clean ? 'Show the controls (C)' : 'Hide the controls (C)';
  }
}

/** The visualiser's colour switch shows the colours it is using. */
function renderLook(): void {
  const b = $('vizlook');
  const dots = saved.neon ? ['#ff3d5a', '#3d7bff', '#34e08a'] : [CORAL, YELLOW, PLUM];
  b.innerHTML = `<svg class="ico swatch" viewBox="0 0 16 16" aria-hidden="true">${dots.map((c, i) => `<circle cx="${3.6 + i * 4.4}" cy="8" r="2.6" fill="${c}" stroke="none"/>`).join('')}</svg>`;
  b.dataset.look = saved.neon ? 'neon' : 'ours';
  b.setAttribute('aria-label', `Colours: ${saved.neon ? 'neon' : 'the book’s'}. Change them`);
  b.title = saved.neon ? 'Neon colours (switch to the book’s)' : 'The book’s colours (switch to neon)';
}

/** With the controls hidden, a pointer near any edge of the screen shows them for a moment. */
function peek(e: PointerEvent): void {
  if (!clean || e.pointerType === 'touch') return;
  const z = 64;
  const near = e.clientX < z || e.clientY < z || e.clientX > innerWidth - z || e.clientY > innerHeight - z;
  const over = (e.target as Element | null)?.closest?.('#vizbar, #dock, #nav, #deskbar, .kitbar, .sounds, #unclean');
  if (!near && !over) return;
  document.body.classList.add('peek');
  clearTimeout(peekTimer);
  peekTimer = window.setTimeout(() => document.body.classList.remove('peek'), 1800);
}

const dotsHtml = (level: number): string => `<span class="lv l${level}" aria-label="level ${level} of 3"><i></i><i></i><i></i></span>`;

function pips(e: Exercise): string {
  return `<span class="pips">${e.tempos.map((t) => `<i class="${isCleared(saved, e.id, t) ? 'on' : ''}"></i>`).join('')}</span>`;
}

function renderBook(): void {
  const cover = [
    [CORAL, CORAL, CORAL, CORAL],
    [PLUM, YELLOW, PLUM, YELLOW],
    [CORAL, PLUM, CORAL, PLUM],
  ];
  const parts: [string, string][] = [['all', 'All'], ...(Object.entries(PART_NAMES) as [PartId, string][])];
  $('book').innerHTML = `
    <header class="hero">
      <div class="cover" id="cover" aria-hidden="true">${cover
        .flat()
        .map((c) => `<i style="--c:${c}"></i>`)
        .join('')}</div>
      <p class="kicker">A drum kit practice room</p>
      <h1>Hit things.<br>On time.</h1>
    </header>
    <div class="chips" id="parts">${parts
      .map(([id, name]) => `<button data-part="${id}" aria-pressed="${saved.part === id}">${name}</button>`)
      .join('')}</div>
    <button class="row solo" data-id="M"><span class="id">00</span><span class="ttl">Just the click</span><span class="when">a metronome, and nothing else</span></button>
    <button class="row solo" data-id="E"><span class="id">∞</span><span class="ttl">Endless</span><span class="when">four new bars at a time, for as long as you play</span></button>
    <button class="row solo" id="openlog"><span class="id">✓</span><span class="ttl">Your log</span><span class="when">what you’ve played, and how it went</span></button>
    ${BOOK.sections
      .map(
        (sec) => `
      <section class="sec${sec.part === 'show' ? ' quiet' : ''}" data-part="${sec.part}">
        ${
          // The show-off chapters are a set list, not lessons: a small label each. Everything else is its heading alone.
          sec.part === 'show' ? `<p class="tag">${sec.title}</p>` : `<h2>${sec.title}</h2>`
        }
        <p class="intro">${sec.intro}</p>
        ${sec.items
          .map((it) =>
            it.kind === 'html'
              ? `<div class="extra">${it.html}</div>`
              : `<button class="row" data-id="${it.id}"><span class="id">${it.id}</span><span class="ttl">${it.title}</span>${dotsHtml(it.level)}${pips(it)}</button>`,
          )
          .join('')}
      </section>`,
      )
      .join('')}
    <section class="paper">
      <h2>On paper.</h2>
      <p class="intro">Everything here also comes as a 24-page booklet, ready to print and staple. You’re free to print it, change it and give it away – the more copies out in the world, the better.</p>
      <p class="dl"><a href="./hit-things-on-time-A4.pdf" download>A4</a><a href="./hit-things-on-time-Letter.pdf" download>US Letter</a></p>
      <p class="ed">This is the <b>${BOOK.edition.name.toLowerCase()}</b>.</p>
      <details class="editions">
        <summary>What changed</summary>
        <ol reversed>${BOOK.edition.history.map((e) => `<li><b>${e.name}</b>, ${e.date}. ${e.what}</li>`).join('')}</ol>
      </details>
    </section>
    <p class="colophon"><button id="about" class="link">About</button></p>`;
  filterBook();
}

function filterBook(): void {
  for (const sec of document.querySelectorAll<HTMLElement>('#book .sec')) sec.hidden = saved.part !== 'all' && sec.dataset.part !== saved.part;
  for (const b of document.querySelectorAll<HTMLElement>('#parts button')) b.setAttribute('aria-pressed', String(b.dataset.part === saved.part));
  fitParts();
}

/** Where the parts don't fit on one line, they scroll sideways: fade the edge, and keep the chosen one in view. */
function fitParts(): void {
  const parts = document.getElementById('parts');
  if (!parts) return;
  parts.classList.toggle('more', parts.scrollWidth > parts.clientWidth + 1);
  const on = parts.querySelector<HTMLElement>('[aria-pressed="true"]');
  if (on && parts.classList.contains('more')) parts.scrollLeft = Math.max(0, on.offsetLeft + on.offsetWidth / 2 - parts.clientWidth / 2);
}

function renderBookRow(id: string): void {
  const e = exerciseById(id);
  const row = document.querySelector(`#book .row[data-id="${id}"] .pips`);
  if (e && row) row.outerHTML = pips(e);
}

function renderBookProgress(reveal = false): void {
  for (const e of EXERCISES) renderBookRow(e.id);
  let here: HTMLElement | null = null;
  for (const row of document.querySelectorAll<HTMLElement>('#book .row')) {
    const on = row.dataset.id === ex.id;
    row.classList.toggle('here', on);
    if (on) here = row;
  }
  // On a desk with the book open, moving to another page brings its line into view and marks it.
  if (!reveal || !here || !wide || document.body.classList.contains('nobook')) return;
  const sec = here.closest<HTMLElement>('.sec');
  if (sec?.hidden) {
    // Filtered out: show its part of the book instead.
    saved.part = (sec.dataset.part as PartId) ?? 'all';
    persist();
    filterBook();
  }
  const box = $('book').getBoundingClientRect();
  const r = here.getBoundingClientRect();
  if (r.top < box.top + 24 || r.bottom > box.bottom - 24) here.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
  here.classList.remove('arrive');
  void here.offsetWidth;
  here.classList.add('arrive');
}

function renderSheet(): void {
  const host = $('sheet');
  const prev = neighbour(-1);
  const next = neighbour(1);
  const solo = ex.id === 'M';
  const endless = ex.id === ENDLESS_ID;
  host.innerHTML = `
    <header class="exhead">
      <button class="nudge" id="prev" aria-label="Previous exercise" ${prev ? '' : 'disabled'}>‹</button>
      <div class="what">
        <p class="tag"><span class="id">${solo ? 'The click' : endless ? 'Endless' : ex.id}</span>${solo || endless ? '' : dotsHtml(ex.level)}${ex.when ? `<span class="when">${ex.when}</span>` : ''}</p>
        <h2 id="chapter">${endless ? '' : ex.title}</h2>
      </div>
      <button class="nudge" id="next" aria-label="Next exercise" ${next ? '' : 'disabled'}>›</button>
    </header>
    ${ex.hist ? `<p class="hist">${ex.hist}</p>` : ''}
    ${ex.note ? `<p class="note">${ex.note}</p>` : ''}
    ${endless ? '<p class="note" id="chapterline" aria-live="polite"></p>' : ''}
    ${solo ? `<div class="chips" id="beats">${[2, 3, 4, 5, 6, 7].map((n) => `<button data-beats="${n}" aria-pressed="${tl.bars[0].len === n}">${n}</button>`).join('')}<span class="when">beats in a bar</span></div>` : ''}
    <div class="systems" id="systems"></div>
    ${ex.twist ? `<p class="twist"><b>Twist</b> ${ex.twist}</p>` : ''}
    <div class="chips tempos" id="tempos"></div>
    <section class="fb" id="fb" hidden>
      <p class="tag">What I heard</p>
      <p class="verdict" id="verdict"></p>
      <p class="stats" id="stats"></p>
      <canvas id="strip" height="84" aria-hidden="true"></canvas>
      <p class="key"><i class="ok"></i>on time<i class="off"></i>early or late<i class="miss"></i>missed</p>
      <div class="fbrow">
        <span class="streak" id="streak" aria-label="clean passes in a row"><i></i><i></i><i></i></span>
        <span class="when" id="streaksay"></span>
      </div>
      <button class="link" id="zero" hidden>Sure you were on time? Tap, and I’ll count that as on time from now on.</button>
    </section>
    <label class="notes"><span class="tag">Notes to self</span>
      <textarea id="notes" rows="3" placeholder="What did your teacher say? What went wrong, and what will you try tomorrow?">${esc(saved.notes[ex.id] ?? '')}</textarea>
    </label>`;
  sheet = new Sheet($('systems'));
  sheet.load(ex, tl);
  renderTempo();
}

function renderPhrase(p: Phrase, next: Phrase): void {
  const h = document.getElementById('chapter');
  if (h) h.textContent = p.chapter;
  const line = document.getElementById('chapterline');
  if (line) line.textContent = p.line;
  const host = document.getElementById('systems');
  if (!host || !sheet) return;
  // The page holds this phrase and, dimmed underneath, the one coming next.
  sheet.load({ ...p.ex, parts: [p.ex.parts[0], next.ex.parts[0]] }, p.tl);
  const lines = host.querySelectorAll<HTMLElement>('.sys');
  const ahead = p.ex.parts[0].systems.length;
  for (let i = ahead; i < lines.length; i++) lines[i].classList.add('ahead');
  if (lines[ahead]) {
    const cap = document.createElement('p');
    cap.className = 'upnext';
    cap.textContent = `Next: ${next.chapter}`;
    lines[ahead].before(cap);
  }
}

function renderTempo(): void {
  const bpm = transport.bpm;
  $('bpm').querySelector('b')!.textContent = String(bpm);
  const host = document.getElementById('tempos');
  if (!host) return;
  host.innerHTML =
    ex.tempos
      .map((t) => `<button data-bpm="${t}" class="${isCleared(saved, ex.id, t) ? 'cleared' : ''}" aria-pressed="${t === bpm}">${t}</button>`)
      .join('') + `<span class="when">${ex.id === 'M' ? 'tap the number below in time to set it by ear' : 'three clean passes and a tempo is circled'}</span>`;
}

function renderFeedback(line: string, free = false): void {
  const fb = document.getElementById('fb');
  if (!fb || !last) return;
  fb.hidden = false;
  $('verdict').textContent = line;
  $('verdict').className = `verdict${last.clean ? ' clean' : ''}`;
  const bits = [];
  if (free) bits.push(`${last.hit} hits, your own bar`);
  else bits.push(`${last.hit} of ${last.expected} notes`);
  if (last.hit) bits.push(sayLean(last.mean));
  if (last.hit > 1) bits.push(sayEven(last.spread));
  if (last.flams) bits.push(`${last.flams} not quite together`);
  if (last.extras) bits.push(`${last.extras} extra`);
  $('stats').textContent = bits.join(' · ');
  const n = session?.streak ?? 0;
  [...$('streak').children].forEach((el, i) => el.classList.toggle('on', i < n));
  $('streaksay').textContent = free ? '' : n > 0 ? `${n} clean in a row – three and the tempo is circled.` : 'Play three clean passes in a row and this tempo is circled.';
  $('zero').hidden = !(ear.active && last.hit >= 4 && Math.abs(last.mean) > 15 && last.spread < 40);
  drawStrip();
}

/** The last pass, hit by hit: left to right through the loop, above the line is early, below is late. */
function drawStrip(): void {
  const c = document.getElementById('strip') as HTMLCanvasElement | null;
  if (!c || !c.offsetParent) return;
  const w = c.clientWidth;
  const h = c.clientHeight;
  const r = Math.min(window.devicePixelRatio || 1, 2.5);
  if (c.width !== Math.round(w * r)) {
    c.width = Math.round(w * r);
    c.height = Math.round(h * r);
  }
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.setTransform(r, 0, 0, r, 0, 0);
  g.clearRect(0, 0, w, h);
  const mid = h / 2;
  const RANGE = 80; // ms from the centre line to the edge
  const band = (CLEAN.tight / RANGE) * (mid - 6);
  g.fillStyle = 'rgba(128,44,98,0.45)';
  g.fillRect(0, mid - band, w, band * 2);
  g.strokeStyle = 'rgba(255,255,255,0.5)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, mid);
  g.lineTo(w, mid);
  g.stroke();
  g.font = '700 9px "Avenir Next", system-ui, sans-serif';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.fillText('EARLY', 8, 9);
  g.fillText('LATE', 8, h - 8);
  const n = stripBefore.length;
  for (let i = 0; i < n + strip.length; i++) {
    // The pass before, faintly, under the one being played.
    const p = i < n ? stripBefore[i] : strip[i - n];
    g.globalAlpha = i < n ? 0.3 : 1;
    const x = 6 + p.x * (w - 12);
    if (p.ms === null) {
      g.strokeStyle = PLUM;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x - 4, mid - 4);
      g.lineTo(x + 4, mid + 4);
      g.moveTo(x - 4, mid + 4);
      g.lineTo(x + 4, mid - 4);
      g.stroke();
      continue;
    }
    const y = mid + (Math.max(-RANGE, Math.min(RANGE, p.ms)) / RANGE) * (mid - 6);
    g.fillStyle = Math.abs(p.ms) <= CLEAN.tight ? YELLOW : CORAL;
    g.beginPath();
    g.arc(x, y, 4, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
}

function renderKitOverlay(): void {
  const def = kitDef(saved.kit) ?? KITS.wood;
  const row = kitRow(saved.kitUse, saved.kit);
  const keys = matchMedia('(hover: hover) and (pointer: fine)').matches;
  $('kit').innerHTML = `
    <div class="kitbar">
      <button class="nowplaying" data-go="sheet"><span class="id">${ex.id === 'M' ? '00' : ex.id === ENDLESS_ID ? '∞' : ex.id}</span><span class="ttl">${ex.title}</span></button>
      <span class="acts">
        <button class="ib" id="viz" aria-label="Visualiser" title="Visualiser">${ICON.viz}</button>
        <button class="ib midi" id="midi" ${kit.midiState === 'none' ? 'hidden' : ''} data-state="${kit.midiState}" aria-label="MIDI kit" title="Play from a MIDI kit">${ICON.midi}</button>
        <button class="ib" id="labels" aria-pressed="${saved.labels}" aria-label="Names on the drums" title="${saved.labels ? 'Hide' : 'Show'} the names on the drums">${ICON.labels}</button>
        <button class="ib hide" aria-label="${clean ? 'Show' : 'Hide'} the controls" title="${clean ? 'Show' : 'Hide'} the controls (C)">${clean ? ICON.eye : ICON.eyeOff}</button>
        <button class="widen" id="widen"></button>
      </span>
    </div>
    <div class="kitfoot" id="kitfoot">
      <div class="sounds" id="kits" role="group" aria-label="Sound">
        ${row
          .map((id) => {
            const d = kitDef(id);
            return d ? `<button data-kit="${id}" aria-pressed="${id === saved.kit}" title="${d.blurb}">${d.short ?? d.name}</button>` : '';
          })
          .join('')}
        <button class="more" id="moremachines" aria-expanded="${drawerOpen}" aria-controls="drawer" title="Every kit and drum machine (I next, U back)">More</button>
        ${def.bank && Object.values(kitCounts).some((n) => n > 1) ? `<button class="shuffle" id="shuffle" aria-label="Other samples of the same machine" title="Other samples of the same machine">${ICON.shuffle}</button>` : ''}
      </div>
      <div class="drawer" id="drawer" ${drawerOpen ? '' : 'hidden'} role="group" aria-label="Every kit">${drawerList()}</div>
      <p class="hint">${keys ? 'Letters play the drums. Z opens the hi-hat. I and U change the kit.' : 'Tap a drum to play it. Hold the left pedal to open the hi-hat.'}</p>
    </div>`;
  footAt = '';
  renderWiden();
  const d = document.getElementById('drawer');
  if (d) {
    d.scrollTop = drawerScroll;
    d.addEventListener('scroll', () => (drawerScroll = d.scrollTop), { passive: true });
  }
}

/**
 * Every kit, under its maker, opened from More: it slides up over the foot of the painting and
 * stays open while you try them, so one tap loads a kit and plays it, and the next tap another.
 */
let drawerOpen = false;
let drawerScroll = 0;

function drawerList(): string {
  const makers = new Map<string, [KitId, string][]>([['Here', KIT_ORDER.map((id) => [id, KITS[id].name])]]);
  for (const [bank, maker, model] of MACHINE_LIST) {
    const id = machineId(bank);
    if (!id.startsWith('m:')) continue;
    if (!makers.has(maker)) makers.set(maker, []);
    makers.get(maker)!.push([id, model]);
  }
  return [...makers]
    .map(([maker, list]) => `<p><span class="mk">${maker}</span><span class="ms">${list.map(([id, model]) => `<button data-kit="${id}" aria-pressed="${id === saved.kit}">${model}</button>`).join('')}</span></p>`)
    .join('');
}

function setDrawer(open: boolean): void {
  drawerOpen = open;
  const d = document.getElementById('drawer');
  if (!d) return;
  d.hidden = !open;
  document.getElementById('moremachines')?.setAttribute('aria-expanded', String(open));
  if (open) {
    d.classList.add('rise');
    d.addEventListener('animationend', () => d.classList.remove('rise'), { once: true });
    // Start on the kit that is sounding.
    const here = d.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (here && !drawerScroll) d.scrollTop = Math.max(0, here.offsetTop - d.clientHeight / 2);
  }
}

/** I and U: the next kit, or the one before, through every kit there is. */
let kitSayTimer = 0;
function stepKit(by: number): void {
  const n = ALL_KITS.length;
  let at = Math.max(0, ALL_KITS.indexOf(saved.kit));
  let id = saved.kit;
  // Offline, the drum machines can't be fetched: step past them, to the kits that ship with the app.
  for (let i = 0; i < n; i++) {
    at = (at + by + n) % n;
    id = ALL_KITS[at];
    if (!machinesDown || !kitDef(id)?.bank) break;
  }
  if (id === saved.kit) return;
  void chooseKit(id, true).then(() => {
    if (saved.kit !== id) return;
    say(kitDef(id)?.name ?? '');
    clearTimeout(kitSayTimer);
    kitSayTimer = window.setTimeout(() => saved.kit === id && say(''), 1600);
  });
}

// ── the kit's sound ──────────────────────────────────────────────────────────

/** How many variants the current drum machine has of each sound. Empty for the kits that ship with the app. */
let kitCounts: Record<string, number> = {};
let machines: Promise<SampleMap> | null = null;
/** The kit that last loaded: where a failed one falls back to. */
let kitLive: KitId = 'wood';
/** A drum machine could not be fetched (offline, most likely). Cleared the next time one can. */
let machinesDown = false;

/** Strudel's map of drum machine samples: fetched once, the first time a machine is picked. */
function machineMap(): Promise<SampleMap> {
  machines ??= fetch(MACHINES_URL)
    .then((r) => (r.ok ? (r.json() as Promise<SampleMap>) : Promise.reject(new Error('no sample map'))))
    .catch((e: unknown) => {
      machines = null;
      throw e;
    });
  return machines;
}

async function chooseKit(id: KitId, announce = true): Promise<void> {
  const def = kitDef(id) ?? KITS.wood;
  id = def.id;
  saved.kit = id;
  persist();
  kitCounts = {};
  renderKitOverlay();
  try {
    let bank: Bank;
    if (def.bank) {
      if (announce) say(`Fetching the ${def.name} – one moment…`);
      const map = await machineMap();
      if (saved.kit !== id) return;
      kitCounts = variantCounts(map, def.bank);
      bank = machineBank(map, def.bank, saved.variants[id]);
      renderKitOverlay();
    } else bank = localBank(id === 'classic' ? 'classic' : 'wood', document.baseURI);
    await audio.useKit(def, bank);
    if (saved.kit !== id) return;
    kitLive = id;
    if (def.bank) machinesDown = false;
    if (!announce) return;
    say('');
    if (!transport.playing) audio.preview();
  } catch {
    if (saved.kit !== id) return;
    say('');
    toast(def.bank ? `Couldn’t fetch the ${def.name}. It needs the internet.` : `Couldn’t load ${def.name}.`);
    if (def.bank) machinesDown = true;
    // Back to what was playing; and if that was this one, to the kit that ships with the app.
    if (id !== 'wood') void chooseKit(kitLive !== id ? kitLive : 'wood', false);
  }
}

/** A drum machine has several of most sounds. Pick a fresh one of each. */
function shuffleKit(): void {
  const id = saved.kit;
  // Nothing to choose between until the machine's samples are known.
  if (!kitDef(id)?.bank || !Object.keys(kitCounts).length) return;
  saved.variants[id] = shuffled(kitCounts, saved.variants[id]);
  void chooseKit(id);
}

function renderLog(): void {
  const log = saved.log;
  const week = Date.now() - 7 * 86_400_000;
  const minutes = Math.ceil(log.filter((e) => e.at >= week).reduce((a, e) => a + e.seconds, 0) / 60);
  const cleared = Object.values(saved.cleared).reduce((a, l) => a + l.length, 0);
  const days: { at: number; entries: LogEntry[] }[] = [];
  for (const e of [...log].reverse()) {
    const day = days[days.length - 1];
    if (day && sameDay(day.at, e.at)) day.entries.push(e);
    else days.push({ at: e.at, entries: [e] });
  }
  const fmtDay = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  const dur = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  $('log').innerHTML = `
    <header class="exhead">
      <button class="nudge" id="logback" aria-label="Back to the page" title="Back to the page">‹</button>
      <div class="what"><p class="tag">Your log</p><h2>Receipts.</h2></div>
    </header>
    <div class="tally">
      <div><b>${streak(log)}</b><span>days running</span></div>
      <div><b>${minutes}</b><span>minutes this week</span></div>
      <div><b>${cleared}</b><span>tempos circled</span></div>
    </div>
    ${
      days.length
        ? days
            .map(
              (d) => `<section class="day"><p class="tag">${fmtDay.format(d.at)}</p>${d.entries
                .map(
                  (e) => `<button class="row" data-id="${e.id}">
                    <span class="id">${e.id === 'M' ? '00' : e.id === ENDLESS_ID ? '∞' : e.id}</span><span class="ttl">${esc(e.title)}</span>
                    <span class="when">${e.bpm} bpm · ${dur(e.seconds)}${e.passes ? ` · ${e.clean}/${e.passes} clean` : ''}${e.mean !== null ? ` · ${sayLean(e.mean)}` : ''}</span>
                  </button>`,
                )
                .join('')}</section>`,
            )
            .join('')
        : '<p class="empty">Nothing here yet. Play anything for more than a few seconds and it will be written down here.</p>'
    }
    <p class="colophon">This log stays on this device and goes nowhere else.</p>`;
}

// ── dock ─────────────────────────────────────────────────────────────────────

let dotCount = 0;
function renderDots(n: number, on: number): void {
  const host = $('dots');
  if (n !== dotCount) {
    dotCount = n;
    host.innerHTML = Array.from({ length: n }, () => '<i></i>').join('');
  }
  [...host.children].forEach((el, i) => el.classList.toggle('on', i === on));
}

function say(text: string): void {
  $('say').textContent = text;
}

let toastTimer = 0;
function toast(text: string): void {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('on'), 4200);
}

const ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
const ICON_STOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="1"/></svg>';

function syncPlay(): void {
  const b = $('play');
  b.innerHTML = transport.playing ? ICON_STOP : ICON_PLAY;
  b.setAttribute('aria-label', transport.playing ? 'Stop' : 'Play');
  document.body.classList.toggle('playing', transport.playing);
}

function syncToggles(): void {
  for (const b of document.querySelectorAll<HTMLElement>('#dock [data-opt]')) {
    const k = b.dataset.opt as keyof typeof transport.opts;
    b.setAttribute('aria-pressed', String(transport.opts[k]));
  }
  $('listen').setAttribute('aria-pressed', String(ear.active));
}

function setOpt(k: keyof typeof transport.opts, v: boolean): void {
  transport.opts[k] = v;
  saved[k] = v;
  persist();
  syncToggles();
  if (k === 'demo') rewriteEndless();
}

let listenStarting = false;
async function toggleListen(): Promise<void> {
  if (listenStarting) return;
  if (ear.active) {
    ear.stop();
    listenBtn.style.removeProperty('--lv');
    syncToggles();
    say('');
    return;
  }
  if (!window.isSecureContext || !Ear.supported) {
    toast('Browsers only lend out the microphone on a secure (https) address. Start the app with “pnpm phone”.');
    return;
  }
  listenStarting = true;
  try {
    await ear.start(audio);
  } catch {
    toast('I can’t reach a microphone. Check that this site is allowed to use it in the browser’s settings.');
    return;
  } finally {
    listenStarting = false;
  }
  // The demo through a speaker would be heard as you playing. Off, unless asked for again.
  if (transport.opts.demo) setOpt('demo', false);
  syncToggles();
  say('Listening…');
  if (saved.micLatency === null) toast('I’m listening. Leave the count-in on – I use those first clicks to get in step with you.');
}

// Tap the tempo in: the average gap between the last few taps.
let taps: number[] = [];
function tapTempo(): void {
  const now = performance.now();
  if (taps.length && now - taps[taps.length - 1] > 2000) taps = [];
  taps.push(now);
  if (taps.length > 5) taps.shift();
  if (taps.length < 2) {
    say('And again, in time…');
    return;
  }
  const gap = (taps[taps.length - 1] - taps[0]) / (taps.length - 1);
  setBpm(60000 / gap);
  say('');
}

// ── events ───────────────────────────────────────────────────────────────────

function hold(el: HTMLElement, fn: () => void): void {
  let timer = 0;
  let repeat = 0;
  const end = (): void => {
    clearTimeout(timer);
    clearInterval(repeat);
  };
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    fn();
    timer = window.setTimeout(() => {
      repeat = window.setInterval(fn, 110);
    }, 420);
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(type, end);
}

function bind(): void {
  $('play').addEventListener('click', () => (transport.playing ? stop() : play()));
  hold($('slower'), () => setBpm(Math.ceil(transport.bpm / 5) * 5 - 5));
  hold($('faster'), () => setBpm(Math.floor(transport.bpm / 5) * 5 + 5));
  $('bpm').addEventListener('click', tapTempo);
  $('listen').addEventListener('click', () => void toggleListen());
  for (const b of document.querySelectorAll<HTMLElement>('#dock [data-opt]')) {
    b.addEventListener('click', () => {
      const k = b.dataset.opt as keyof typeof transport.opts;
      setOpt(k, !transport.opts[k]);
    });
  }

  // Blurred after a click, so Space and the kit's keys go to the music, not the switch.
  $('deskbar').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-side]');
    if (!b) return;
    deskSide(b.dataset.side ?? '');
    b.blur();
  });

  // A click with a mouse or a finger does not leave the focus sitting on the button: Space and the
  // kit's letters go to the music next. A button pressed from the keyboard keeps its focus.
  document.addEventListener('click', (e) => {
    if (e.detail === 0) return;
    const b = (e.target as HTMLElement).closest<HTMLElement>('button, summary');
    if (b && b === document.activeElement && !b.closest('dialog')) b.blur();
  });

  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    // A tap anywhere but the list, its button or the drums closes the list of kits.
    if (drawerOpen && !t.closest('#drawer, #moremachines, #stage')) setDrawer(false);
    const go = t.closest<HTMLElement>('[data-go]');
    if (go) {
      show(go.dataset.go as View);
      return;
    }
    // The log: opened from the book, and left again by its ‹ (or by choosing anything to play).
    if (t.closest('#openlog')) {
      if (wide) deskSide('log');
      else show('log');
      return;
    }
    if (t.closest('#logback')) {
      show('sheet');
      return;
    }
    const row = t.closest<HTMLElement>('.row[data-id]');
    if (row) {
      if (row.dataset.id === ENDLESS_ID) {
        void selectEndless();
        if (wide) row.blur();
        return;
      }
      const next = row.dataset.id === 'M' ? clickOnly() : exerciseById(row.dataset.id ?? '');
      if (next) select(next);
      // On a desk the keyboard plays the kit next: it should not find a button still focused.
      if (wide) row.blur();
      return;
    }
    const part = t.closest<HTMLElement>('[data-part]');
    if (part && part.tagName === 'BUTTON') {
      saved.part = part.dataset.part ?? 'all';
      persist();
      filterBook();
      return;
    }
    const chip = t.closest<HTMLElement>('[data-bpm]');
    if (chip) {
      const bpm = Number(chip.dataset.bpm);
      if (bpm === transport.bpm && ex.id !== 'M') {
        // Tapping the tempo you are on circles it by hand, or rubs the circle out.
        const list = (saved.cleared[ex.id] ??= []);
        if (isCleared(saved, ex.id, bpm)) saved.cleared[ex.id] = list.filter((b) => b < bpm);
        else list.push(bpm);
        persist();
        renderTempo();
        renderBookRow(ex.id);
      } else setBpm(bpm);
      return;
    }
    const beats = t.closest<HTMLElement>('[data-beats]');
    if (beats) {
      select(clickOnly(Number(beats.dataset.beats)), null);
      return;
    }
    if (t.id === 'prev' || t.id === 'next') {
      const n = neighbour(t.id === 'prev' ? -1 : 1);
      if (n) select(n, null);
      $('sheet').scrollTo({ top: 0 });
      return;
    }
    if (t.id === 'zero' && last) {
      saved.micLatency = micLatency() + last.mean / 1000;
      persist();
      t.hidden = true;
      toast('Done. From now on, that’s what on time means.');
      return;
    }
    if (t.closest('button.hide, #unclean')) {
      setClean(!clean);
      return;
    }
    if (t.closest('#midi')) void kit.connectMidi();
    const vb = t.closest<HTMLElement>('#viz, #vizclose');
    if (vb) {
      setViz(vb.id === 'viz');
      return;
    }
    if (t.id === 'about') {
      ($('aboutbox') as HTMLDialogElement).showModal();
      return;
    }
    if (t.id === 'aboutclose') {
      closeSheet('aboutbox');
      return;
    }
    if (t.id === 'moremachines') {
      setDrawer(!drawerOpen);
      return;
    }

    if (t.closest('.full')) {
      toggleFull();
      return;
    }
    if (t.closest('#labels')) {
      saved.labels = !saved.labels;
      kit.labels = saved.labels;
      persist();
      renderKitOverlay();
      return;
    }
    if (t.closest('#vizlook')) {
      saved.neon = !saved.neon;
      persist();
      lights.neon = saved.neon;
      renderLook();
      return;
    }
    const widen = t.closest<HTMLElement>('#widen');
    if (widen) {
      deskSide('wide');
      widen.blur();
      return;
    }
    const pick = t.closest<HTMLElement>('[data-kit]');
    if (pick) {
      void chooseKit(pick.dataset.kit as KitId);
      return;
    }
    if (t.closest('#shuffle')) {
      shuffleKit();
      return;
    }
  });

  let noteTimer = 0;
  document.addEventListener('input', (e) => {
    const t = e.target as HTMLTextAreaElement;
    if (t.id !== 'notes') return;
    saved.notes[ex.id] = t.value;
    clearTimeout(noteTimer);
    noteTimer = window.setTimeout(persist, 400);
  });

  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLTextAreaElement || e.metaKey || e.ctrlKey || e.altKey) return;
    // An open sheet (About) has the keyboard to itself.
    if (document.querySelector('dialog[open]')) return;
    // Space, Enter and the arrows belong to a button, link or fold-out that has the focus.
    const own = e.target instanceof Element && !!e.target.closest('button, a[href], summary, input, select');
    if (own && (e.code === 'Space' || e.code === 'Enter' || e.code.startsWith('Arrow'))) return;
    if (e.code === 'Escape' && drawerOpen) setDrawer(false);
    else if ((e.code === 'KeyI' || e.code === 'KeyU') && !e.repeat) stepKit(e.code === 'KeyI' ? 1 : -1);
    else if (e.code === 'Escape' && clean) setClean(false);
    else if (e.code === 'Escape' && viz) setViz(false);
    else if (e.code === 'KeyC' && !e.repeat && (clean || kitInView())) setClean(!clean);
    else if (wide && !viz && e.code === 'BracketLeft') deskSide('book');
    else if (wide && !viz && e.code === 'BracketRight') deskSide('kit');
    else if (wide && !viz && e.code === 'Backslash') {
      // Focus: just the page; from there, everything back.
      const focus = saved.pageOpen && !saved.bookOpen && !saved.kitOpen;
      setSides(focus, true, focus);
    }
    else if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      if (!e.repeat) transport.playing ? stop() : play();
    } else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
      e.preventDefault();
      setBpm(transport.bpm + (e.code === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 5 : 1));
    }
  });

  window.addEventListener('pointerdown', () => audio.unlock(), { capture: true, once: true });
  window.addEventListener('pointermove', peek, { passive: true });
  // The part filter sticks to the top of the book; it only needs a backdrop once it has.
  $('book').addEventListener(
    'scroll',
    () => {
      const parts = document.getElementById('parts');
      if (parts) parts.classList.toggle('stuck', parts.getBoundingClientRect().top <= $('book').getBoundingClientRect().top + 1);
    },
    { passive: true },
  );
  // A window being dragged fires resize many times a frame: once a frame is enough.
  let resizing = 0;
  window.addEventListener('resize', () => {
    if (resizing) return;
    resizing = requestAnimationFrame(() => {
      resizing = 0;
      layout();
    });
  });
  wideMq.addEventListener('change', () => {
    // Controls hidden on one side of the line mean something else on the other: bring them back first.
    if (clean) setClean(false, false);
    wide = wideMq.matches;
    show(saved.view);
  });
  // A tap on the kit itself puts the sound picker away.
  canvas.addEventListener('pointerdown', (e) => {
    // In the visualizer the picture is the instrument: each layer plays its drum.
    if (viz) {
      audio.unlock();
      const v = lights.voiceAt(e.clientX, e.clientY);
      kit.play(v.voice, v.vel);
      return;
    }
  });
  // Leaving the tab, or the app: the music stops, and anything waiting to be saved is saved now.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    stop();
    persist();
  });
  window.addEventListener('pagehide', persist);

  kit.attach(canvas);
  let useTimer = 0;
  kit.onStrike = (x, y, rx, ry, voice, vel) => {
    // Count the hits on each kit: the most played sit in the row.
    saved.kitUse[saved.kit] = (saved.kitUse[saved.kit] ?? 0) + 1;
    clearTimeout(useTimer);
    useTimer = window.setTimeout(persist, 2000);
    // Drums send the strong lines. The hi-hat, played all the time, sends faint ones.
    const size = voice === 'kick' ? 1 : voice.startsWith('hat') ? 0.4 : voice === 'ride' || voice === 'rideBell' ? 0.55 : 0.85;
    if (viz) lights.hit(voice, vel);
    else if (kit.visible) room.ripple(x, y, voiceColor(voice), (0.35 + vel * 0.65) * size, T, rx, ry);
  };
  kit.onHit = () => {
    if (!session) return;
    session.kitHits++;
    onHit(audio.now - audio.outputLatency);
  };
  kit.onMidiState = () => {
    const b = document.getElementById('midi');
    if (b) b.dataset.state = kit.midiState;
  };
  ear.onOnset = onMic;
}

// ── go ───────────────────────────────────────────────────────────────────────

if (!kitDef(saved.kit)) saved.kit = 'wood';
transport.setBpm(defaultBpm(ex));
renderBook();
renderSheet();
renderKitOverlay();
renderDots(tl.bars[0].len, -1);
syncPlay();
syncToggles();
bind();
show(view);
void chooseKit(saved.kit, false);
requestAnimationFrame(frame);
// Endless was last on the stand: put it back (its bars load on demand).
if (saved.last === ENDLESS_ID) void selectEndless(null);

if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) {
  Object.assign(window, { __hit: { audio, transport, scorer, ear, kit, room, get lights() { return lights; }, set frozen(on: boolean) { frozen = on; }, saved, onMic, chooseKit, setViz, state: () => ({ ex, tl, session, last, strip, view, wide, viz, deep, kitCounts, run, shownPass }) } });
}
