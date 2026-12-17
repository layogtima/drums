// What a browser's AnalyserNode makes of a wave (Blackman window, no smoothing, -90 to -20 dB as 0..255),
// for the light show in the Android app, where the sound is made outside the browser.

const DB_LOW = -90;
const DB_HIGH = -20;

/** The spectrum of a wave whose length is a power of two: half as many bins. */
export function spectrum(wave: Float32Array): Uint8Array {
  const n = wave.length;
  const re = new Float32Array(n);
  const im = new Float32Array(n);
  const bits = Math.log2(n);
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n;
    let j = 0;
    for (let b = 0; b < bits; b++) j |= ((i >> b) & 1) << (bits - 1 - b);
    re[j] = wave[i] * (0.42 - 0.5 * Math.cos(a) + 0.08 * Math.cos(2 * a));
  }
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2;
    for (let k = 0; k < half; k++) {
      const c = Math.cos((-2 * Math.PI * k) / size);
      const s = Math.sin((-2 * Math.PI * k) / size);
      for (let i = k; i < n; i += size) {
        const j = i + half;
        const x = re[j] * c - im[j] * s;
        const y = re[j] * s + im[j] * c;
        re[j] = re[i] - x;
        im[j] = im[i] - y;
        re[i] += x;
        im[i] += y;
      }
    }
  }
  const out = new Uint8Array(n / 2);
  for (let i = 0; i < out.length; i++) {
    const db = 20 * Math.log10(Math.hypot(re[i], im[i]) / n + 1e-12);
    out[i] = Math.max(0, Math.min(255, Math.floor((255 * (db - DB_LOW)) / (DB_HIGH - DB_LOW))));
  }
  return out;
}
