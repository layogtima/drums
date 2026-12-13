// The drum set, drawn on a canvas and played by touch, keys or MIDI. Where everything
// stands and how it is played come from the stand-alone drum set page (../set). What it
// looks like does not: here the kit is only light in still water. Each piece is one thin
// pale ring, breathing slowly. Touch one and its own colour wakes, opens out from where
// it was touched, and leaves as a ring: the start of the wave the room then carries
// across the whole page (see room.ts). Then it settles back to pale. Nothing floats.

import type { Audio, Voice } from './audio';
import { CORAL, PLUM, WHITE, YELLOW, clamp, glow, lerp, mix, rgb, type RGB } from './palette';

type Kind = 'cym' | 'kick' | 'pedal' | 'drum' | 'hat' | 'hatpedal';

interface Strike {
  x: number;
  y: number;
  t: number;
  v: number;
}

interface Piece {
  id: string;
  kind: Kind;
  voice?: Voice;
  keys?: string[];
  cap?: string;
  bell?: boolean;
  x: number;
  y: number;
  rx: number;
  ry: number;
  r: number;
  d: number;
  w: number;
  h: number;
  tilt: number;
  gapC: number;
  gapO: number;
  hit: number;
  hitT: number;
  amp: number;
  strikes: Strike[];
  glow: number;
  open: number;
  flashOpen: number;
  /** The afterglow of a hit: slower to fade than the flash. */
  lum: number;
  /** Where this piece is in its breathing, so they do not all breathe together. */
  phase: number;
}

type Geo = Partial<Pick<Piece, 'x' | 'y' | 'rx' | 'd' | 'w' | 'h' | 'tilt'>>;
interface Layout {
  W: number;
  H: number;
  p: Record<string, Geo>;
}

// Draw order is back to front; hit-testing walks it in reverse.
const DEFS: Pick<Piece, 'id' | 'kind' | 'voice' | 'keys' | 'cap' | 'bell'>[] = [
  { id: 'ride', kind: 'cym', voice: 'ride', keys: ['KeyL', 'KeyO'], cap: 'L', bell: true },
  { id: 'crashR', kind: 'cym', voice: 'crashR', keys: ['KeyK', 'KeyI'], cap: 'K' },
  { id: 'crashL', kind: 'cym', voice: 'crashL', keys: ['KeyQ', 'KeyW'], cap: 'Q' },
  { id: 'kick', kind: 'kick', voice: 'kick', keys: ['KeyB', 'KeyV', 'KeyN'], cap: 'B' },
  { id: 'kickPedal', kind: 'pedal', voice: 'kick' },
  { id: 'tom1', kind: 'drum', voice: 'tom1', keys: ['KeyD'], cap: 'D' },
  { id: 'tom2', kind: 'drum', voice: 'tom2', keys: ['KeyF', 'KeyG'], cap: 'F' },
  { id: 'hat', kind: 'hat', voice: 'hatC', keys: ['KeyA'], cap: 'A' },
  { id: 'floor', kind: 'drum', voice: 'floor', keys: ['KeyJ', 'KeyH'], cap: 'J' },
  { id: 'snare', kind: 'drum', voice: 'snare', keys: ['KeyS'], cap: 'S' },
  { id: 'hatPedal', kind: 'hatpedal', keys: ['KeyZ', 'ShiftLeft'], cap: 'Z' },
];

const LAND: Layout = {
  W: 1000,
  H: 660,
  p: {
    crashL: { x: 250, y: 95, rx: 125, tilt: -0.1 },
    crashR: { x: 668, y: 92, rx: 126, tilt: 0.08 },
    ride: { x: 884, y: 168, rx: 108, tilt: 0.13 },
    hat: { x: 100, y: 258, rx: 96 },
    tom1: { x: 395, y: 238, rx: 82, d: 58 },
    tom2: { x: 585, y: 238, rx: 82, d: 58 },
    snare: { x: 262, y: 382, rx: 102, d: 46 },
    floor: { x: 735, y: 385, rx: 110, d: 92 },
    kick: { x: 490, y: 450, rx: 140 },
    kickPedal: { x: 490, y: 618, w: 72, h: 62 },
    hatPedal: { x: 100, y: 618, w: 66, h: 62 },
  },
};

const PORT: Layout = {
  W: 600,
  H: 1000,
  p: {
    crashL: { x: 160, y: 100, rx: 132, tilt: -0.1 },
    crashR: { x: 448, y: 82, rx: 124, tilt: 0.08 },
    ride: { x: 508, y: 452, rx: 88, tilt: 0.13 },
    hat: { x: 96, y: 300, rx: 92 },
    tom1: { x: 258, y: 288, rx: 76, d: 54 },
    tom2: { x: 418, y: 288, rx: 76, d: 54 },
    snare: { x: 168, y: 508, rx: 112, d: 48 },
    floor: { x: 440, y: 640, rx: 120, d: 98 },
    kick: { x: 258, y: 776, rx: 150 },
    kickPedal: { x: 258, y: 958, w: 76, h: 62 },
    hatPedal: { x: 70, y: 958, w: 66, h: 62 },
  },
};

const PERSP = 0.42; // drum heads seen from the throne: squashed circles
const CYM = 0.24; // cymbals: much flatter
const TAU = Math.PI * 2;

const VOICE_PIECE: Record<Voice, string> = {
  crashL: 'crashL',
  crashR: 'crashR',
  ride: 'ride',
  rideBell: 'ride',
  hatO: 'hat',
  hatC: 'hat',
  hatPedal: 'hatPedal',
  tom1: 'tom1',
  tom2: 'tom2',
  floor: 'floor',
  snare: 'snare',
  rim: 'snare',
  kick: 'kick',
};

// MIDI in: the General MIDI drum map, plus what Roland and Yamaha kits send.
const GM: Record<number, Voice> = {
  35: 'kick', 36: 'kick',
  37: 'rim', 38: 'snare', 40: 'snare',
  48: 'tom1', 50: 'tom1',
  45: 'tom2', 47: 'tom2',
  43: 'floor', 58: 'floor', 41: 'floor', 39: 'floor',
  42: 'hatC', 22: 'hatC', 44: 'hatPedal', 46: 'hatO', 26: 'hatO',
  49: 'crashL', 55: 'crashL', 57: 'crashR', 52: 'crashR',
  51: 'ride', 59: 'ride', 53: 'rideBell',
};
// Anything else (keyboards, pad grids) folds into one kit per octave.
const OCTAVE: Voice[] = ['kick', 'hatPedal', 'snare', 'hatC', 'tom1', 'tom2', 'hatO', 'floor', 'ride', 'crashL', 'rideBell', 'crashR'];

const INTRO = ['hat', 'crashL', 'snare', 'tom1', 'tom2', 'kick', 'floor', 'crashR', 'ride'];

// Each piece has its own light, shown only when it is struck: the palette's two bright
// colours, and mixes of the four.
const W: RGB = rgb(WHITE);
const TINT: Record<string, RGB> = {
  crashL: rgb(YELLOW),
  crashR: rgb(mix(YELLOW, WHITE, 0.45)),
  ride: rgb(mix(PLUM, WHITE, 0.5)),
  hat: rgb(mix(YELLOW, WHITE, 0.3)),
  hatPedal: rgb(mix(YELLOW, WHITE, 0.3)),
  snare: rgb(YELLOW),
  tom1: rgb(mix(CORAL, WHITE, 0.3)),
  tom2: rgb(mix(CORAL, YELLOW, 0.45)),
  floor: rgb(mix(mix(CORAL, PLUM, 0.45), WHITE, 0.25)),
  kick: rgb(CORAL),
  kickPedal: rgb(CORAL),
};
/** What everything is at rest: white with a little of the plum in it. */
const PALE: RGB = rgb(mix(PLUM, WHITE, 0.74));
const POOL: RGB = rgb(PLUM);
const BLOOM = 0.9; // seconds a touch stays lit on a skin
const RING = 1.1; // seconds a ring takes to leave its piece and join the room's wave

const blend = (a: RGB, b: RGB, t: number): RGB => {
  const k = clamp(t, 0, 1);
  return [Math.round(a[0] + (b[0] - a[0]) * k), Math.round(a[1] + (b[1] - a[1]) * k), Math.round(a[2] + (b[2] - a[2]) * k)];
};

/** The colour a voice glows in, for the room. */
export function voiceColor(voice: Voice): string {
  const [r, g, b] = TINT[VOICE_PIECE[voice]];
  return `rgb(${r},${g},${b})`;
}

export class Kit {
  visible = false;
  /** A hit by a person: touch, key or MIDI. Not the demo. */
  onHit: ((voice: Voice, vel: number) => void) | null = null;
  /** Anything struck, with where it is on screen. */
  onStrike: ((x: number, y: number, voice: Voice, vel: number) => void) | null = null;
  midiState: 'none' | 'off' | 'live' | 'denied' = 'none';
  onMidiState: (() => void) | null = null;

  private pieces: Piece[];
  private P: Record<string, Piece>;
  private L: { W: number; H: number } = { W: LAND.W, H: LAND.H };
  private base: Layout | null = null;
  private ky = 1;
  private view: { s: number; ox: number; oy: number } | null = null;
  private target: { s: number; ox: number; oy: number } | null = null;
  private T = 0;
  private hover: Piece | null = null;
  private everHit = false;
  private introAt = 0.6;
  private hatHeld = 0;
  private midiOpen = 0;
  private midi: MIDIAccess | null = null;
  private held = new Map<number, Piece>();
  private keysDown = new Set<string>();
  private keymap: Record<string, Piece> = {};
  private fine = matchMedia('(hover: hover) and (pointer: fine)');
  private ctx!: CanvasRenderingContext2D;
  /** How hard the kit is being played, eased: the floor under it glows with this. */
  private energy = 0;

  constructor(private readonly audio: Audio) {
    this.pieces = DEFS.map((d, i) => ({
      ...d,
      x: 0, y: 0, rx: 0, ry: 0, r: 0, d: 0, w: 0, h: 0, tilt: 0, gapC: 0, gapO: 0,
      hit: 0, hitT: -9, amp: 0, strikes: [], glow: 0, open: 0, flashOpen: 0,
      lum: 0, phase: i * 1.7,
    }));
    this.P = Object.fromEntries(this.pieces.map((p) => [p.id, p]));
    for (const p of this.pieces) for (const k of p.keys ?? []) this.keymap[k] = p;
    if ('requestMIDIAccess' in navigator) {
      this.midiState = 'off';
      // Already allowed once? Plug straight in, no prompt.
      navigator.permissions
        ?.query({ name: 'midi' as PermissionName })
        .then((s) => {
          if (s.state === 'granted') void this.connectMidi();
        })
        .catch(() => {});
    }
  }

  // ── layout ────────────────────────────────────────────────────────────────

  /** Fit the kit into a box, in CSS pixels. */
  layout(x0: number, y0: number, x1: number, y1: number): void {
    const portrait = y1 - y0 > (x1 - x0) * 1.05;
    const lay = portrait ? PORT : LAND;
    // Tall phones stretch the gaps (never the drums); the kick and pedals stay on the floor.
    let ky = 1;
    if (portrait) {
      const s0 = Math.min((x1 - x0) / lay.W, (y1 - y0) / lay.H, 1.9);
      ky = clamp((y1 - y0) / (lay.H * s0), 1, 1.32);
    }
    if (lay !== this.base || Math.abs(ky - this.ky) > 0.005) this.apply(lay, ky);
    const s = Math.min((x1 - x0) / this.L.W, (y1 - y0) / this.L.H, 1.9);
    this.target = { s, ox: x0 + (x1 - x0 - this.L.W * s) / 2, oy: y0 + (y1 - y0 - this.L.H * s) / 2 };
    if (!this.view) this.view = { ...this.target };
  }

  private apply(lay: Layout, ky: number): void {
    this.base = lay;
    this.ky = ky;
    this.L = { W: lay.W, H: lay.H * ky };
    const drop = (ky - 1) * lay.H;
    for (const p of this.pieces) {
      const g = lay.p[p.id];
      Object.assign(p, g);
      const planted = p.kind === 'kick' || p.kind === 'pedal' || p.kind === 'hatpedal';
      p.y = planted ? (g.y ?? 0) + drop : (g.y ?? 0) * ky;
      if (p.kind === 'drum') p.ry = p.rx * PERSP;
      if (p.kind === 'cym' || p.kind === 'hat') p.ry = p.rx * CYM;
      if (p.kind === 'hat') {
        p.gapC = p.rx * 0.07;
        p.gapO = p.rx * 0.27;
      }
      if (p.kind === 'kick') p.r = p.rx;
      p.tilt = g.tilt ?? 0;
    }
  }

  /** Where the floor is on screen, in CSS pixels: its height, and how far it runs. */
  floor(): { y: number; x0: number; x1: number } | null {
    const v = this.view;
    if (!v) return null;
    const pad = this.L.W * v.s * 0.04;
    return { y: v.oy + (this.L.H - 6) * v.s, x0: v.ox - pad, x1: v.ox + this.L.W * v.s + pad };
  }

  private screen(p: Piece): [number, number] {
    const v = this.view ?? { s: 1, ox: 0, oy: 0 };
    return [v.ox + p.x * v.s, v.oy + p.y * v.s];
  }

  private px(n: number): number {
    return n / (this.view?.s ?? 1);
  }

  // ── playing ───────────────────────────────────────────────────────────────

  private animate(p: Piece, vel: number, x?: number, y?: number): void {
    p.hit = Math.max(p.hit, vel);
    p.lum = Math.max(p.lum, vel);
    p.amp = vel;
    p.hitT = this.T;
    this.energy = Math.min(1.5, this.energy + vel * 0.35);
    if (p.kind === 'drum' || p.kind === 'kick') {
      p.strikes.push({ x: x ?? p.x, y: y ?? p.y, t: this.T, v: vel });
      if (p.strikes.length > 6) p.strikes.shift();
    }
  }

  /** Show a voice being struck, without making a sound: the demo's notes arrive this way. */
  show(voice: Voice, vel: number, x?: number, y?: number): void {
    if (voice === 'hatPedal') {
      this.P.hatPedal.hit = 1;
      const h = this.P.hat;
      h.hitT = this.T;
      h.amp = 0.35;
      h.lum = Math.max(h.lum, 0.5);
      this.onStrike?.(...this.screen(this.P.hatPedal), voice, vel);
      return;
    }
    const p = this.P[VOICE_PIECE[voice]];
    if (voice === 'kick') this.P.kickPedal.hit = 1;
    if (voice === 'hatO' && !this.hatHeld) p.flashOpen = 1;
    this.animate(p, vel, x, y);
    this.onStrike?.(...this.screen(p), voice, vel);
  }

  /** One path for touch, keys and MIDI: sound, motion, and telling whoever listens. */
  private hitVoice(voice: Voice, vel: number, x?: number, y?: number): void {
    this.everHit = true;
    this.audio.play(voice, vel);
    this.show(voice, vel, x, y);
    this.onHit?.(voice, vel);
  }

  private strike(p: Piece, vel: number, x?: number, y?: number, bell?: boolean): void {
    if (p.kind === 'hatpedal') {
      this.everHit = true;
      this.hatHold(+1);
      return;
    }
    if (p.kind === 'pedal') {
      this.hitVoice('kick', vel);
      return;
    }
    let voice = p.voice as Voice;
    if (p.kind === 'hat') voice = this.hatHeld > 0 ? 'hatO' : 'hatC';
    if (p.bell && bell) voice = 'rideBell';
    this.hitVoice(voice, vel, x, y);
  }

  private hatHold(d: number): void {
    const was = this.hatHeld > 0;
    this.hatHeld = Math.max(0, this.hatHeld + d);
    if (was && this.hatHeld === 0) this.hitVoice('hatPedal', 0.8); // foot comes down: chick
  }

  // ── input ─────────────────────────────────────────────────────────────────

  private hitTest(p: Piece, x: number, y: number, pad: number): { n: number; vel: number; bell?: boolean } | null {
    const dx = x - p.x;
    const dy = y - p.y;
    switch (p.kind) {
      case 'drum': {
        const n = Math.hypot(dx / (p.rx + pad), dy / (p.ry + pad));
        if (n <= 1) return { n, vel: 1 - 0.42 * n };
        if (Math.abs(dx) <= p.rx + pad && dy >= 0 && dy <= p.d + p.ry + pad) return { n: 1, vel: 0.62 };
        return null;
      }
      case 'kick': {
        const n = Math.hypot(dx, dy) / (p.r + pad);
        return n <= 1 ? { n, vel: 1 - 0.3 * n } : null;
      }
      case 'cym':
      case 'hat': {
        const hry = Math.max(p.ry * 2.3, p.rx * 0.5);
        const cy = p.kind === 'hat' ? dy - p.gapO * 0.4 : dy;
        const n = Math.hypot(dx / (p.rx + pad), cy / (hry + pad));
        if (n > 1) return null;
        return { n, vel: 0.95 - 0.25 * n, bell: Math.abs(dx) < p.rx * 0.2 && Math.abs(cy) < hry * 0.4 };
      }
      default:
        return Math.abs(dx) <= p.w * 0.6 + pad && Math.abs(dy) <= p.h * 0.6 + pad ? { n: 0, vel: 0.95 } : null;
    }
  }

  private pick(cx: number, cy: number): { p: Piece; x: number; y: number; vel: number; bell?: boolean } | null {
    const v = this.view;
    if (!v) return null;
    const x = (cx - v.ox) / v.s;
    const y = (cy - v.oy) / v.s;
    const pad = 6 / v.s;
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const r = this.hitTest(this.pieces[i], x, y, pad);
      if (r) return { p: this.pieces[i], x, y, ...r };
    }
    return null;
  }

  attach(canvas: HTMLCanvasElement): void {
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.visible) return;
      this.audio.unlock();
      const r = this.pick(e.clientX, e.clientY);
      if (!r) return;
      e.preventDefault();
      this.held.set(e.pointerId, r.p);
      this.strike(r.p, clamp(r.vel, 0.45, 1), r.x, r.y, r.bell);
    });
    const lift = (e: PointerEvent): void => {
      const p = this.held.get(e.pointerId);
      if (!p) return;
      this.held.delete(e.pointerId);
      if (p.kind === 'hatpedal') this.hatHold(-1);
    };
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || !this.visible) return;
      const r = this.pick(e.clientX, e.clientY);
      this.hover = r ? r.p : null;
      canvas.style.cursor = r ? 'pointer' : 'default';
    });
    canvas.addEventListener('pointerleave', () => {
      this.hover = null;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (!this.visible || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      const p = this.keymap[e.code];
      if (!p) return;
      e.preventDefault();
      if (e.repeat || this.keysDown.has(e.code)) return;
      this.keysDown.add(e.code);
      this.audio.unlock();
      this.strike(p, 0.88);
    });
    window.addEventListener('keyup', (e) => {
      if (!this.keysDown.delete(e.code)) return;
      if (this.keymap[e.code]?.kind === 'hatpedal') this.hatHold(-1);
    });
    window.addEventListener('blur', () => {
      this.keysDown.clear();
      this.held.clear();
      if (this.hatHeld) {
        this.hatHeld = 1;
        this.hatHold(-1);
      }
    });
  }

  async connectMidi(): Promise<void> {
    if (this.midi || !('requestMIDIAccess' in navigator)) return;
    try {
      this.midi = await navigator.requestMIDIAccess();
      this.midi.onstatechange = () => this.bindMidi();
      this.bindMidi();
    } catch {
      this.midiState = 'denied';
      this.onMidiState?.();
    }
  }

  private bindMidi(): void {
    let n = 0;
    for (const input of this.midi?.inputs.values() ?? []) {
      if (input.state === 'disconnected') continue;
      input.onmidimessage = (e) => this.onMidi(e);
      n++;
    }
    this.midiState = n > 0 ? 'live' : 'off';
    this.onMidiState?.();
  }

  private onMidi(e: MIDIMessageEvent): void {
    if (!e.data) return;
    const [st, d1, d2] = e.data;
    const type = st & 0xf0;
    const voice = GM[d1] ?? OCTAVE[d1 % 12];
    if (type === 0x90 && d2 > 0) {
      this.audio.unlock();
      this.hitVoice(voice, clamp(d2 / 127, 0.05, 1));
    } else if (type === 0xa0 && d2 > 0) {
      // Poly aftertouch: grabbing the cymbal's edge.
      const id = VOICE_PIECE[voice];
      if (id === 'crashL' || id === 'crashR' || id === 'ride') {
        this.audio.choke(id);
        this.P[id].amp = 0;
      }
    } else if (type === 0xb0 && d1 === 4) {
      // Hi-hat foot controller: 0 is open, 127 closed.
      this.midiOpen = 1 - d2 / 127;
    }
  }

  // ── frame ─────────────────────────────────────────────────────────────────

  /** Advance the motion. Returns whether anything is still moving. */
  step(now: number, dt: number): boolean {
    this.T = now;
    let active = false;
    if (this.view && this.target) {
      const k = 1 - Math.exp(-dt * 14);
      for (const key of ['s', 'ox', 'oy'] as const) {
        const d = this.target[key] - this.view[key];
        if (Math.abs(d) > 0.001) {
          this.view[key] += d * k;
          active = true;
        } else this.view[key] = this.target[key];
      }
    }
    // An invitation: colour passing slowly across the kit until someone plays it.
    if (this.visible && !this.everHit && now > this.introAt) {
      const a = now - this.introAt;
      INTRO.forEach((id, i) => {
        const t = a - i * 0.24;
        this.P[id].glow = t > 0 && t < 1.6 ? Math.sin((t / 1.6) * Math.PI) ** 2 : 0;
      });
      if (a > INTRO.length * 0.24 + 1.7) this.introAt = now + 7;
      active = true;
    } else for (const id of INTRO) this.P[id].glow = 0;

    if (this.energy > 0.01) {
      this.energy *= Math.exp(-dt * 1.0);
      active = true;
    } else this.energy = 0;
    for (const p of this.pieces) {
      if (p.hit > 0.004) {
        p.hit *= Math.exp(-dt * 6);
        active = true;
      } else p.hit = 0;
      if (p.lum > 0.01) {
        p.lum *= Math.exp(-dt * 1.3);
        active = true;
      } else p.lum = 0;
      if (p.strikes.length) active = true;
      if (now - p.hitT < 2.2 && p.amp > 0) active = true;
      if (p.kind === 'hat') {
        if (p.flashOpen > 0.01) p.flashOpen *= Math.exp(-dt * 6);
        else p.flashOpen = 0;
        const want = this.hatHeld > 0 ? 1 : p.flashOpen > 0.3 ? 1 : this.midiOpen;
        const d = want - p.open;
        if (Math.abs(d) > 0.002) {
          p.open += d * (1 - Math.exp(-dt * 22));
          active = true;
        } else p.open = want;
      }
    }
    return active;
  }

  draw(ctx: CanvasRenderingContext2D, dpr: number): void {
    const v = this.view;
    if (!v) return;
    this.ctx = ctx;
    ctx.save();
    ctx.setTransform(dpr * v.s, 0, 0, dpr * v.s, dpr * v.ox, dpr * v.oy);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    this.pool();
    const { kick, hat } = this.P;
    for (const p of this.pieces) {
      switch (p.kind) {
        case 'drum': this.drawDrum(p); break;
        case 'kick': this.drawKick(p); break;
        case 'cym': this.drawCym(p); break;
        case 'hat': this.drawHat(p); break;
        case 'pedal': this.pedal(p, this.hue(p, Math.max(this.wake(kick), p.hit)), Math.max(kick.hit, p.hit), 0); break;
        case 'hatpedal': this.pedal(p, this.hue(p, Math.max(this.wake(hat) * 0.6, p.hit)), p.hit, hat.open); break;
      }
    }
    if (this.fine.matches) this.caps();
    ctx.restore();
  }

  // ── light ─────────────────────────────────────────────────────────────────

  /** A slow breath, each piece in its own time. */
  private breath(p: Piece): number {
    return 0.86 + 0.14 * Math.sin(this.T * 0.5 + p.phase);
  }

  /** How awake a piece is: nothing at rest, everything just after it is struck. */
  private wake(p: Piece): number {
    return clamp(p.lum + p.glow * 0.45 + (this.hover === p ? 0.16 : 0), 0, 1);
  }

  /** Pale at rest. Its own colour only while it is awake. */
  private hue(p: Piece, wake = this.wake(p)): RGB {
    return blend(PALE, TINT[p.id], 0.1 + 0.9 * wake);
  }

  /** Stroke the current path as a thin line of light with a little bloom around it. */
  private rim(c: RGB, a: number, w = 1.1): void {
    if (a <= 0.004) return;
    const { ctx } = this;
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = glow(c, 0.07 * a);
    ctx.lineWidth = this.px(w * 7);
    ctx.stroke();
    ctx.strokeStyle = glow(c, 0.6 * a);
    ctx.lineWidth = this.px(w);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  }

  /** A soft pool of light filling an ellipse and spilling a little past its edge. */
  private haze(x: number, y: number, rx: number, ry: number, c: RGB, a: number, tilt = 0): void {
    if (a <= 0.004 || rx <= 0 || ry <= 0) return;
    const { ctx } = this;
    const R = rx * 1.25;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, glow(c, a));
    g.addColorStop(0.6, glow(c, a * 0.45));
    g.addColorStop(1, glow(c, 0));
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /** The glow the whole kit leaves on the floor. A little brighter the more it is played. */
  private pool(): void {
    this.haze(this.L.W / 2, this.L.H - 6, this.L.W * 0.5, this.L.W * 0.085, POOL, 0.14 + this.energy * 0.12);
  }

  // ── the pieces ────────────────────────────────────────────────────────────

  /** Where a skin was touched: light that opens out from the spot and is gone. */
  private blooms(p: Piece, squash: number): void {
    for (let i = p.strikes.length - 1; i >= 0; i--) {
      const s = p.strikes[i];
      const k = (this.T - s.t) / BLOOM;
      if (k >= 1) {
        p.strikes.splice(i, 1);
        continue;
      }
      const R = (p.r || p.rx) * (0.22 + 0.6 * k);
      this.haze(s.x, s.y, R, R * squash, blend(TINT[p.id], W, 0.3), (1 - k) * (1 - k) * 0.3 * s.v);
    }
  }

  /** A ring leaving the edge: where the wave starts. */
  private ring(p: Piece, rx: number, ry: number, tilt = 0): void {
    const k = (this.T - p.hitT) / RING;
    if (k >= 1 || k < 0 || p.amp <= 0) return;
    const out = 1 + k * 0.7;
    const { ctx } = this;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * out, ry * out, 0, 0, TAU);
    this.rim(TINT[p.id], (1 - k) * (1 - k) * p.amp * 0.6, 1);
    ctx.restore();
  }

  /** A drum: one ring for the skin, and a little light hanging under it for its depth. */
  private drawDrum(p: Piece): void {
    const { ctx } = this;
    const { x, rx, ry, d } = p;
    const wake = this.wake(p);
    const c = this.hue(p, wake);
    const b = this.breath(p);
    const y = p.y + p.hit * ry * 0.05;
    const bot = y + d + ry * 0.7;

    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, Math.PI, 0, true);
    ctx.bezierCurveTo(x + rx, y + d * 0.7, x + rx * 0.7, bot, x, bot);
    ctx.bezierCurveTo(x - rx * 0.7, bot, x - rx, y + d * 0.7, x - rx, y);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, y + ry * 0.4, 0, bot);
    g.addColorStop(0, glow(c, 0.095 * b + 0.1 * wake));
    g.addColorStop(1, glow(c, 0));
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    this.haze(x, y, rx, ry, c, 0.03 * b + 0.26 * wake);
    this.blooms(p, PERSP);
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    this.rim(c, 0.54 * b + 0.42 * wake);
    this.ring(p, rx, ry);
  }

  /** The kick: the one full circle. */
  private drawKick(p: Piece): void {
    const { ctx } = this;
    const wake = this.wake(p);
    const c = this.hue(p, wake);
    const b = this.breath(p);
    const r = p.r * (1 + p.hit * 0.015);
    this.haze(p.x, p.y, r, r, c, 0.03 * b + 0.24 * wake);
    this.blooms(p, 1);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, TAU);
    this.rim(c, 0.54 * b + 0.42 * wake);
    this.ring(p, p.r, p.r);
  }

  /** A pedal: a small ring on the floor that dips and lights when it is pressed. */
  private pedal(p: Piece, c: RGB, press: number, lift: number): void {
    const { ctx } = this;
    const rx = p.w * 0.4;
    const ry = rx * PERSP;
    const y = p.y + (press * 0.35 - lift * 0.7) * ry;
    this.haze(p.x, y, rx, ry, c, 0.03 + 0.4 * press);
    ctx.beginPath();
    ctx.ellipse(p.x, y, rx, ry, 0, 0, TAU);
    this.rim(c, 0.44 * this.breath(p) + 0.5 * press, 1);
  }

  /** A cymbal: a thinner, flatter ring, with a point of light where the bell is. */
  private disc(x: number, y: number, rx: number, ry: number, tilt: number, c: RGB, line: number, fill: number): void {
    const { ctx } = this;
    this.haze(x, y, rx, ry, c, fill, tilt);
    this.haze(x, y, rx * 0.1, Math.max(ry * 0.3, rx * 0.03), c, line * 0.5, tilt);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
    this.rim(c, line, 0.9);
    ctx.restore();
  }

  /** A struck cymbal sways the way a leaf does under water: slowly, and not for long. */
  private sway(p: Piece, damp: number, freq: number): { tilt: number; sq: number } {
    const a = this.T - p.hitT;
    const env = p.amp * Math.exp(-a * damp);
    return { tilt: env * 0.05 * Math.sin(a * freq), sq: 1 + env * 0.16 * Math.sin(a * freq * 1.3 + 0.8) };
  }

  private drawCym(p: Piece): void {
    const wake = this.wake(p);
    const b = this.breath(p);
    const s = this.sway(p, 1.6, 7);
    this.disc(p.x, p.y, p.rx, p.ry * s.sq, p.tilt + s.tilt, this.hue(p, wake), 0.5 * b + 0.44 * wake, 0.025 * b + 0.3 * wake);
    this.ring(p, p.rx, p.ry, p.tilt);
  }

  /** The hi-hat: two rings that part when the pedal lifts, and let a little light out. */
  private drawHat(p: Piece): void {
    const wake = this.wake(p);
    const c = this.hue(p, wake);
    const b = this.breath(p);
    const gap = lerp(p.gapC, p.gapO, p.open);
    const s = this.sway(p, 3 + (1 - p.open) * 4, 9);
    this.disc(p.x, p.y + gap, p.rx * 0.99, p.ry, 0, c, (0.26 * b + 0.3 * wake) * (0.5 + 0.5 * p.open), 0);
    this.haze(p.x, p.y + gap * 0.5, p.rx * 0.8, p.ry, TINT[p.id], 0.16 * p.open);
    this.disc(p.x, p.y, p.rx, p.ry * s.sq, s.tilt * 0.6, c, 0.5 * b + 0.44 * wake, 0.025 * b + 0.3 * wake);
    this.ring(p, p.rx, p.ry);
  }

  // ── which key plays what, where there is a keyboard ───────────────────────

  private caps(): void {
    const { ctx } = this;
    ctx.globalCompositeOperation = 'source-over';
    ctx.font = `600 ${this.px(10)}px "Avenir Next", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of this.pieces) {
      if (!p.cap) continue;
      ctx.fillStyle = `rgba(255,255,255,${this.hover === p ? 0.85 : 0.38 + 0.4 * p.lum})`;
      const side = p.kind === 'cym' || p.kind === 'hat';
      ctx.fillText(p.cap, p.x + (side ? p.rx * 0.5 : 0), p.y);
    }
  }
}
