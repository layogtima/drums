// The microphone's side of listening: runs the onset detector on the audio thread, where
// every sample has an exact time, and posts each hit back to the page.

import { OnsetDetector } from './onset';

declare const sampleRate: number;
declare const currentFrame: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
  constructor();
}
declare function registerProcessor(name: string, ctor: new () => AudioWorkletProcessor): void;

class OnsetProcessor extends AudioWorkletProcessor {
  private detector = new OnsetDetector(sampleRate);
  private blocks = 0;

  process(inputs: Float32Array[][]): boolean {
    const input = inputs[0]?.[0];
    if (input) {
      this.detector.process(input, currentFrame, (o) => this.port.postMessage({ type: 'onset', ...o }));
      // A level for the meter, about twenty times a second.
      if (++this.blocks % 16 === 0) this.port.postMessage({ type: 'level', level: this.detector.level });
    }
    return true;
  }
}

registerProcessor('onset', OnsetProcessor);
