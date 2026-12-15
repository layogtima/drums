// Sound out: the kit, the metronome's click, a small room around both, and a scope on the
// final mix for the screen to react to.
//
// The kit is a sample player built for being tapped: a hit starts on the very next audio
// frame, picks a loudness layer from how hard it was struck, and never plays the same take
// twice running. Which samples those are is the business of ./kits.

import type { Heard } from './bands';
import { filesOf, layerFor, localBank, KITS, type Bank, type KitDef, type Part, type Voice } from './kits';

export type { Voice } from './kits';

/** The notation's instrument letters as kit voices. */
export const LETTER_VOICE: Record<string, Voice> = {
  b: 'kick',
  f: 'floor',
  s: 'snare',
  k: 'rim',
  t: 'tom1',
  r: 'ride',
  h: 'hatC',
  c: 'crashL',
  p: 'hatPedal',
};

const CYMBALS = new Set<Voice>(['crashL', 'crashR', 'ride', 'rideBell']);
type Ringing = { src: AudioBufferSourceNode; g: GainNode; t: number };
type Loaded = { def: KitDef; bank: Bank };

export type ClickKind = 'bar' | 'beat' | 'sub' | 'count';

export class Audio {
  ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private kitBus: GainNode | null = null;
  private clickBus: GainNode | null = null;
  private room: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private scopeBuf = new Float32Array(2048);
  /** A second ear on the kit alone, without the click, for the visualizer to take its shape from. */
  private tap: AnalyserNode | null = null;
  private tapFreq = new Uint8Array(1024);
  private tapWave = new Float32Array(2048);
  /** Files on their way down, and files ready to play. */
  private raw = new Map<string, Promise<ArrayBuffer>>();
  private buffers = new Map<string, AudioBuffer>();
  private decoding = new Map<string, Promise<void>>();
  /** The kit being played, the one asked for, and the small one that covers any gap. */
  private live: Loaded | null = null;
  private wanted: Loaded | null = null;
  private spare: Loaded;
  /** Which take each sound played last. */
  private turn = new Map<string, number>();
  private openHats = new Set<Ringing>();
  private ringing: Record<string, Set<Ringing>> = { crashL: new Set(), crashR: new Set(), ride: new Set() };
  private unlocked = false;
  private clickLevel = 0.8;
  private kitLevel = 0.9;
  /** When the last scheduled sound will have died away. */
  private quietAt = 0;
  private awake!: () => void;
  /** Settles once there is an audio context to decode with. */
  private ready = new Promise<void>((resolve) => {
    this.awake = resolve;
  });

  constructor() {
    this.spare = { def: KITS.classic, bank: localBank('classic', typeof document === 'undefined' ? 'http://localhost/' : document.baseURI) };
    this.fetchAll(filesOf(this.spare.def, this.spare.bank));
  }

  get running(): boolean {
    return this.ctx?.state === 'running';
  }

  /** Seconds between scheduling a sound and hearing it, as far as the browser knows. */
  get outputLatency(): number {
    if (!this.ctx) return 0;
    return (this.ctx.outputLatency || 0) + (this.ctx.baseLatency || 0);
  }

  get now(): number {
    return this.ctx?.currentTime ?? 0;
  }

  /** The kit that is sounding right now. */
  get kit(): KitDef {
    return (this.live ?? this.spare).def;
  }

  private init(): void {
    if (this.ctx) return;
    const AC: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC({ latencyHint: 'interactive' });
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 10;
    comp.ratio.value = 4;
    comp.attack.value = 0.002;
    comp.release.value = 0.15;
    this.out = ctx.createGain();
    this.out.gain.value = 0.9;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.out.connect(comp).connect(ctx.destination);
    // The scope hangs off a silent branch to the speakers, so the browser keeps feeding it.
    const mute = ctx.createGain();
    mute.gain.value = 0;
    comp.connect(this.analyser).connect(mute).connect(ctx.destination);
    this.kitBus = ctx.createGain();
    this.kitBus.gain.value = this.kitLevel;
    this.kitBus.connect(this.out);
    this.tap = ctx.createAnalyser();
    this.tap.fftSize = 2048;
    this.tap.smoothingTimeConstant = 0;
    this.tap.minDecibels = -90;
    this.tap.maxDecibels = -20;
    this.kitBus.connect(this.tap).connect(mute);
    this.clickBus = ctx.createGain();
    this.clickBus.gain.value = this.clickLevel;
    this.clickBus.connect(this.out);
    // The room: a short burst of noise that dies away, for the kit to ring in.
    const verb = ctx.createConvolver();
    verb.buffer = this.impulse(ctx);
    this.room = ctx.createGain();
    this.room.gain.value = 1;
    this.room.connect(verb).connect(this.kitBus);
    // A sample that fails to load is not fatal here: useKit() reports it when the kit is chosen.
    this.decodeAll(filesOf(this.spare.def, this.spare.bank)).catch(() => {});
    this.awake();
  }

  /** What a medium room does to a clap: a moment of nothing, then a second of fading, darkening hiss. */
  private impulse(ctx: AudioContext): AudioBuffer {
    const sr = ctx.sampleRate;
    const n = Math.floor(sr * 1.15);
    const buf = ctx.createBuffer(2, n, sr);
    const gap = Math.floor(sr * 0.011);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = gap; i < n; i++) {
        const t = (i - gap) / sr;
        lp += (Math.random() * 2 - 1 - lp) * (0.85 - 0.7 * Math.min(1, t / 0.7));
        d[i] = lp * Math.exp(-t * 6.4);
      }
    }
    return buf;
  }

  /** Call from a tap or key press: browsers keep audio asleep until one. */
  unlock(): void {
    this.init();
    const ctx = this.ctx;
    if (!ctx) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (this.unlocked) return;
    this.unlocked = true;
    // iOS wants a sound started inside the gesture.
    const s = ctx.createBufferSource();
    s.buffer = ctx.createBuffer(1, 1, 22050);
    s.connect(ctx.destination);
    s.start(0);
  }

  setClickLevel(v: number): void {
    this.clickLevel = v;
    if (this.clickBus && this.ctx) this.clickBus.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
  }

  setKitLevel(v: number): void {
    this.kitLevel = v;
    if (this.kitBus && this.ctx) this.kitBus.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
  }

  // ── loading ───────────────────────────────────────────────────────────────

  private fetchAll(urls: string[]): void {
    for (const url of urls) {
      if (this.raw.has(url) || this.buffers.has(url)) continue;
      const got = fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`no sample: ${url}`))));
      got.catch(() => this.raw.delete(url));
      this.raw.set(url, got);
    }
  }

  private decodeAll(urls: string[]): Promise<void[]> {
    const ctx = this.ctx as AudioContext;
    return Promise.all(
      urls.map((url) => {
        if (this.buffers.has(url)) return Promise.resolve();
        let job = this.decoding.get(url);
        if (!job) {
          this.fetchAll([url]);
          job = (this.raw.get(url) as Promise<ArrayBuffer>)
            .then((ab) => ctx.decodeAudioData(ab))
            .then((buf) => {
              this.buffers.set(url, buf);
              this.raw.delete(url);
            })
            .finally(() => this.decoding.delete(url));
          this.decoding.set(url, job);
        }
        return job;
      }),
    );
  }

  /**
   * Switch kits. The files start coming down at once; the kit goes live when they have all
   * been decoded, which needs the audio context, which needs a first tap. Until then the
   * old kit keeps playing. Rejects if a file cannot be had.
   */
  async useKit(def: KitDef, bank: Bank): Promise<void> {
    const job: Loaded = { def, bank };
    this.wanted = job;
    const urls = filesOf(def, bank);
    this.fetchAll(urls);
    await this.ready;
    await this.decodeAll(urls);
    if (this.wanted === job) {
      this.live = job;
      this.turn.clear();
    }
  }

  // ── playing ───────────────────────────────────────────────────────────────

  private pick(kit: Loaded | null, voice: Voice, vel: number): { part: Part; buf: AudioBuffer; layered: boolean } | null {
    if (!kit) return null;
    const part = kit.def.parts[voice].find((p) => kit.bank[p.s]?.length);
    if (!part) return null;
    const layers = kit.bank[part.s];
    const li = layerFor(vel, layers.length);
    const takes = layers[li];
    const key = `${kit.def.id}/${part.s}/${li}`;
    const from = ((this.turn.get(key) ?? Math.floor(Math.random() * takes.length)) + 1) % takes.length;
    for (let k = 0; k < takes.length; k++) {
      const i = (from + k) % takes.length;
      const buf = this.buffers.get(takes[i]);
      if (buf) {
        this.turn.set(key, i);
        return { part, buf, layered: layers.length > 1 };
      }
    }
    return null;
  }

  play(voice: Voice, vel = 0.9, when = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.kitBus || !this.room) return;
    const kit = this.live ?? this.spare;
    // A sound still on its way down is covered by the small kit that is always loaded.
    const hit = this.pick(kit, voice, vel) ?? this.pick(this.spare, voice, vel);
    if (!hit) return;
    const { part, buf } = hit;
    const t = Math.max(when, ctx.currentTime);

    // Closing the hats chokes whatever open hat is still ringing.
    if (voice === 'hatC' || voice === 'hatPedal') {
      for (const h of this.openHats) {
        if (h.t < t) {
          h.g.gain.cancelScheduledValues(t);
          h.g.gain.setTargetAtTime(0, t, 0.018);
          try {
            h.src.stop(t + 0.15);
          } catch {
            /* already stopped */
          }
          this.openHats.delete(h);
        }
      }
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = (part.rate ?? 1) * (1 + (Math.random() - 0.5) * 2 * kit.def.drift);
    const g = ctx.createGain();
    // Layered sounds already get louder with the layer; a single sample has to do it all by gain.
    g.gain.value = part.gain * (hit.layered ? 0.45 + 0.55 * vel : 0.16 + 0.84 * vel * vel);
    const pan = ctx.createStereoPanner();
    pan.pan.value = part.pan;
    src.connect(g).connect(pan).connect(this.kitBus);
    const wet = (part.send ?? 0) * kit.def.room;
    if (wet > 0) {
      const send = ctx.createGain();
      send.gain.value = wet;
      pan.connect(send).connect(this.room);
    }
    src.start(t);
    this.quietAt = Math.max(this.quietAt, t + buf.duration / src.playbackRate.value + (wet > 0 ? 1.2 : 0.3));

    const h: Ringing = { src, g, t };
    if (voice === 'hatO') {
      this.openHats.add(h);
      src.onended = () => this.openHats.delete(h);
    }
    if (CYMBALS.has(voice)) {
      const set = this.ringing[voice === 'rideBell' ? 'ride' : voice];
      set.add(h);
      src.onended = () => set.delete(h);
    }
  }

  /** Three notes, so a new kit can be heard the moment it is picked. */
  preview(): void {
    const t = this.now + 0.03;
    this.play('kick', 0.9, t);
    this.play('hatC', 0.7, t + 0.14);
    this.play('snare', 0.9, t + 0.28);
  }

  /** Grab a cymbal: whatever it is still ringing stops. */
  choke(id: 'crashL' | 'crashR' | 'ride'): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const h of this.ringing[id]) {
      h.g.gain.cancelScheduledValues(t);
      h.g.gain.setTargetAtTime(0, t, 0.03);
      try {
        h.src.stop(t + 0.25);
      } catch {
        /* already stopped */
      }
    }
    this.ringing[id].clear();
  }

  /**
   * The metronome. A sine that drops a fifth as it fades, the way nodewaves builds its
   * kick, only two octaves up: short enough to stay out of the way, pitched so the
   * first beat of a bar is unmistakable.
   */
  click(t: number, kind: ClickKind): void {
    const ctx = this.ctx;
    if (!ctx || !this.clickBus) return;
    const hz = kind === 'bar' ? 1568 : kind === 'sub' ? 784 : kind === 'count' ? 1319 : 1047;
    const level = kind === 'bar' ? 0.5 : kind === 'sub' ? 0.16 : 0.34;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(hz * 1.5, t);
    o.frequency.exponentialRampToValueAtTime(hz, t + 0.012);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g).connect(this.clickBus);
    o.start(t);
    o.stop(t + 0.06);
    this.quietAt = Math.max(this.quietAt, t + 0.4);
  }

  /** The wave reaching the speakers right now, and its peak. */
  scope(): { data: Float32Array; peak: number } | null {
    // Once everything has rung out there is nothing to show, and an idle analyser can
    // keep handing back the last thing it saw.
    if (!this.analyser || !this.ctx || !this.running || this.ctx.currentTime > this.quietAt) return null;
    this.analyser.getFloatTimeDomainData(this.scopeBuf);
    let peak = 0;
    for (const v of this.scopeBuf) peak = Math.max(peak, Math.abs(v));
    return { data: this.scopeBuf, peak };
  }

  /** What the kit alone sounds like right now, band by band; null whenever scope() is. */
  spectrum(): Heard | null {
    if (!this.tap || !this.ctx || !this.running || this.ctx.currentTime > this.quietAt) return null;
    this.tap.getByteFrequencyData(this.tapFreq);
    this.tap.getFloatTimeDomainData(this.tapWave);
    return { freq: this.tapFreq, wave: this.tapWave, hz: this.ctx.sampleRate / this.tap.fftSize };
  }
}
