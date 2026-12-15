// The ear: the microphone, fed straight to the onset detector on the audio thread.
// Everything a phone does to make voices sound nice (echo cancelling, noise removal,
// automatic gain) is asked to stand down, because all three smear a drum hit.

import type { Audio } from './audio';
import type { Heard } from './bands';
import type { Onset } from './onset';
import workletUrl from './onset-worklet.ts?worker&url';

type Session = { type: string };

export class Ear {
  active = false;
  /** Background level, 0..1, for a meter. */
  level = 0;
  onOnset: ((o: Onset) => void) | null = null;

  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private node: AudioWorkletNode | null = null;
  private analyser: AnalyserNode | null = null;
  private buf = new Float32Array(1024);
  private freq = new Uint8Array(512);
  private loaded = false;

  static get supported(): boolean {
    return !!navigator.mediaDevices?.getUserMedia && typeof AudioWorkletNode !== 'undefined';
  }

  /** Rejects if the microphone is refused or missing. */
  async start(audio: Audio): Promise<void> {
    if (this.active || this.starting) return;
    this.starting = true;
    try {
      await this.open(audio);
    } finally {
      this.starting = false;
    }
  }

  private starting = false;

  private async open(audio: Audio): Promise<void> {
    audio.unlock();
    const ctx = audio.ctx;
    if (!ctx) throw new Error('no audio');
    // iOS: keep the speaker loud and the music route while the microphone is open.
    const session = (navigator as unknown as { audioSession?: Session }).audioSession;
    try {
      if (session) session.type = 'play-and-record';
    } catch {
      /* not settable here */
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
    });
    if (!this.loaded) {
      try {
        await ctx.audioWorklet.addModule(workletUrl);
      } catch (e) {
        // No listener to hand the microphone to: let go of it, so its light goes out.
        for (const t of stream.getTracks()) t.stop();
        throw e;
      }
      this.loaded = true;
    }
    this.stream = stream;
    this.source = ctx.createMediaStreamSource(stream);
    this.node = new AudioWorkletNode(ctx, 'onset', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
    this.node.port.onmessage = (e: MessageEvent<{ type: string } & Partial<Onset> & { level?: number }>) => {
      const m = e.data;
      if (m.type === 'onset') this.onOnset?.(m as unknown as Onset);
      else if (m.type === 'level') this.level = m.level ?? 0;
    };
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0;
    this.analyser.minDecibels = -90;
    this.analyser.maxDecibels = -20;
    // The worklet's output is silence; wiring it to the speakers only keeps it running.
    const mute = ctx.createGain();
    mute.gain.value = 0;
    this.source.connect(this.node).connect(mute).connect(ctx.destination);
    this.source.connect(this.analyser);
    this.active = true;
  }

  stop(): void {
    if (!this.active) return;
    this.active = false;
    this.level = 0;
    this.source?.disconnect();
    this.node?.disconnect();
    this.node?.port.close();
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    this.stream = this.source = this.node = this.analyser = null;
    const session = (navigator as unknown as { audioSession?: Session }).audioSession;
    try {
      if (session) session.type = 'playback';
    } catch {
      /* not settable here */
    }
  }

  /** What the microphone hears right now. */
  scope(): { data: Float32Array; peak: number } | null {
    if (!this.analyser) return null;
    this.analyser.getFloatTimeDomainData(this.buf);
    let peak = 0;
    for (const v of this.buf) peak = Math.max(peak, Math.abs(v));
    return { data: this.buf, peak };
  }

  /** What the microphone hears right now, band by band. */
  spectrum(): Heard | null {
    if (!this.analyser) return null;
    this.analyser.getByteFrequencyData(this.freq);
    this.analyser.getFloatTimeDomainData(this.buf);
    return { freq: this.freq, wave: this.buf, hz: this.analyser.context.sampleRate / this.analyser.fftSize };
  }
}
