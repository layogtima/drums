// The visualizer, in depth. A real scene on the graphics card, not a drawing of one.
//
// In the middle hangs a glass ball tiled like a football, a flower in every cell, with a
// second ball of flowers turning the other way inside it. Out of it, in every direction,
// grow spikes strung with fine lines. Round that is a cage of dotted bands, and a bigger
// one round that, and through all of it drifts confetti. A camera circles the lot and,
// when a cymbal crashes, dives in through the cage.
//
//   the ball     bass drum: it swells, lights from inside, and throws off a ring
//   the spikes   snare: they shoot outward and burn white at the tips
//   the cages    the three toms, one part each: they flash, and their dots run
//   the confetti hi-hat
//   the rays     crash and ride, and the crash sends the camera in
//
// Left alone it all but stops: dim, and barely turning. It moves because it is played,
// and it settles again a few seconds after the playing stops.
//
// Everything is light added to light. The picture is then left to linger and drift
// outward (so moving things leave trails), blurred into a glow, and streaked from the
// centre, which is most of why it looks like something seen through a prism.
//
// No library: this is WebGL 2 and about six small programs. If the browser has no WebGL 2
// the flat visualizer in viz.ts is used instead.

import type { Voice } from './audio';
import { clamp } from './palette';
import type { Lights } from './viz';

type V3 = [number, number, number];
type M3 = number[]; // nine numbers, column by column

const TAU = Math.PI * 2;

// ── a little vector arithmetic ───────────────────────────────────────────────

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
const norm = (a: V3): V3 => mul(a, 1 / (len(a) || 1));
const mix3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** A turn about an axis, as a 3×3 matrix (column by column). */
function turn(axis: V3, angle: number): M3 {
  const [x, y, z] = norm(axis);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const t = 1 - c;
  return [t * x * x + c, t * x * y + s * z, t * x * z - s * y, t * x * y - s * z, t * y * y + c, t * y * z + s * x, t * x * z + s * y, t * y * z - s * x, t * z * z + c];
}

function mulM(a: M3, b: M3): M3 {
  const o = new Array<number>(9);
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2];
  return o;
}

const apply = (m: M3, v: V3): V3 => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
const transpose = (m: M3): M3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];

/** A cheap, repeatable random number. */
function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Two unit vectors square to `d` and to each other, the first leaning toward `toward`. */
function frame(d: V3, toward: V3): [V3, V3] {
  let t = sub(toward, mul(d, dot(toward, d)));
  if (len(t) < 1e-4) t = cross(d, Math.abs(d[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]);
  const t1 = norm(t);
  return [t1, cross(d, t1)];
}

// ── the solid everything is built on ─────────────────────────────────────────

interface Solid {
  /** The 12 corners of an icosahedron. */
  V: V3[];
  /** The middles of its 20 faces. */
  F: V3[];
  /** Its 30 edges, as pairs of corners. */
  E: [number, number][];
  /** For each corner, its five neighbours, in order round it. */
  ring: number[][];
}

function icosahedron(): Solid {
  const V: V3[] = [
    [0, 0, 1],
    [0, 0, -1],
  ];
  const q = 2 / Math.sqrt(5);
  const z = 1 / Math.sqrt(5);
  for (let k = 0; k < 5; k++) {
    const a = (k * TAU) / 5;
    V.push([q * Math.cos(a), q * Math.sin(a), z]);
    V.push([q * Math.cos(a + TAU / 10), q * Math.sin(a + TAU / 10), -z]);
  }
  const edge = len(sub(V[0], V[2]));
  const near = (i: number, j: number): boolean => Math.abs(len(sub(V[i], V[j])) - edge) < 0.01;
  const E: [number, number][] = [];
  const F: V3[] = [];
  for (let i = 0; i < 12; i++) {
    for (let j = i + 1; j < 12; j++) {
      if (!near(i, j)) continue;
      E.push([i, j]);
      for (let k = j + 1; k < 12; k++) if (near(j, k) && near(i, k)) F.push(norm(add(add(V[i], V[j]), V[k])));
    }
  }
  const ring = V.map((v, i) => {
    const around = V.map((_, j) => j).filter((j) => j !== i && near(i, j));
    const [t1, t2] = frame(v, V[around[0]]);
    return around.sort((a, b) => Math.atan2(dot(V[a], t2), dot(V[a], t1)) - Math.atan2(dot(V[b], t2), dot(V[b], t1)));
  });
  return { V, F, E, ring };
}

/** The sixty turns that leave an icosahedron looking the same. */
function symmetries(s: Solid): M3[] {
  const gens = [turn(s.V[0], TAU / 5), turn(s.F[0], TAU / 3)];
  const found: M3[] = [[1, 0, 0, 0, 1, 0, 0, 0, 1]];
  const same = (a: M3, b: M3): boolean => a.every((x, i) => Math.abs(x - b[i]) < 1e-4);
  for (let i = 0; i < found.length && found.length < 60; i++) {
    for (const g of gens) {
      const m = mulM(g, found[i]);
      if (!found.some((f) => same(f, m))) found.push(m);
    }
  }
  return found;
}

// ── layers of line ───────────────────────────────────────────────────────────

const L = { spikeV: 0, spikeF: 1, spikeE: 2, needle: 3, cagePent: 4, cageHex: 5, outer: 6, ray: 7, web: 8 } as const;
const LAYERS = 9;
/** Which turning frame a thing belongs to: the ball's, the cage's, or the confetti's. */
const FRAME = { ball: 0, cage: 1, field: 2 } as const;
const BALL = 1;
const CAGE = 2.9;
const OUTER = 6.8;
const LINE = 19; // numbers per line

interface Look {
  fill: V3;
  line: V3;
  rim: V3;
  core: V3;
  halo: V3;
  shock: V3;
  sky: [V3, V3];
  layers: V3[];
  confetti: V3[];
}

/** The colours of the thing it was modelled on: a red ball in a blue corona in a green cage. */
const NEON: Look = {
  fill: [1.0, 0.03, 0.14],
  line: [1.0, 0.5, 0.62],
  rim: [1.0, 0.3, 0.55],
  core: [1.0, 0.45, 0.35],
  halo: [1.0, 0.1, 0.3],
  shock: [0.35, 0.75, 1.0],
  sky: [
    [0.002, 0.002, 0.012],
    [0.012, 0.008, 0.07],
  ],
  layers: [
    [0.12, 0.38, 1.0],
    [0.15, 0.8, 1.0],
    [0.7, 0.9, 1.0],
    [0.42, 0.26, 1.0],
    [0.15, 1.0, 0.42],
    [0.08, 0.9, 0.7],
    [0.5, 1.0, 0.2],
    [0.75, 0.93, 1.0],
    [0.1, 0.55, 1.0],
  ],
  confetti: [
    [1.0, 0.2, 0.5],
    [1.0, 0.85, 0.2],
    [0.3, 1.0, 0.5],
    [0.3, 0.8, 1.0],
    [1.0, 0.5, 0.15],
  ],
};

/** The booklet's four: coral, yellow, plum and purple, lifted into light. */
const HOUSE: Look = {
  fill: [1.0, 0.24, 0.14],
  line: [1.0, 0.7, 0.55],
  rim: [1.0, 0.45, 0.4],
  core: [1.0, 0.6, 0.3],
  halo: [0.75, 0.2, 0.42],
  shock: [1.0, 0.84, 0.29],
  sky: [
    [0.012, 0.003, 0.016],
    [0.05, 0.012, 0.07],
  ],
  // Yellow is far brighter to the eye than the blue it stands in for, so it is held back.
  layers: [
    [0.62, 0.5, 0.14],
    [0.66, 0.36, 0.12],
    [0.7, 0.62, 0.4],
    [0.6, 0.2, 0.46],
    [0.9, 0.3, 0.62],
    [0.66, 0.22, 0.56],
    [0.5, 0.22, 0.72],
    [0.8, 0.7, 0.5],
    [0.5, 0.3, 0.1],
  ],
  confetti: [
    [1.0, 0.36, 0.26],
    [1.0, 0.84, 0.29],
    [0.92, 0.5, 0.8],
    [1.0, 1.0, 1.0],
    [1.0, 0.6, 0.27],
  ],
};

/** Every line in the scene: nineteen numbers each. */
function buildLines(s: Solid): Float32Array {
  const out: number[] = [];
  /** a, b: ends. da, db: which way each end moves when its layer grows, and how far. */
  const seg = (a: V3, b: V3, layer: number, fr: number, width: number, dots = 0, da: V3 = [0, 0, 0], db: V3 = [0, 0, 0]): void => {
    out.push(...a, ...b, ...da, ...db, layer, dots, hash(out.length), width, fr, 0, 0);
  };
  const onBall = (d: V3, t1: V3, t2: V3, spread: number, around: number, r: number): V3 =>
    mul(norm(add(mul(d, Math.cos(spread)), mul(add(mul(t1, Math.cos(around)), mul(t2, Math.sin(around))), Math.sin(spread)))), r);

  // A spike: a ring of points on the ball, a tip above it, and between each pair of
  // neighbours on the ring the strings of string art, which draw a curve out of
  // straight lines. When the layer grows, the tip leaves and takes the strings with it.
  const spike = (d: V3, toward: V3, layer: number, sides: number, spread: number, tip: number, strings: number, twist = 0): void => {
    const [t1, t2] = frame(d, toward);
    const T = mul(d, tip);
    const base: V3[] = [];
    for (let i = 0; i < sides; i++) base.push(onBall(d, t1, t2, spread, twist + (i * TAU) / sides, BALL * 1.01));
    for (let i = 0; i < sides; i++) {
      const A = base[i];
      const B = base[(i + 1) % sides];
      for (let m = 0; m <= strings; m++) {
        const u = m / strings;
        seg(mix3(A, T, u), mix3(T, B, u), layer, FRAME.ball, 1, 0, mul(d, u), mul(d, 1 - u));
      }
    }
  };
  const TIP = { v: 2.05, f: 1.74, e: 1.5 };
  s.V.forEach((d, i) => spike(d, s.V[s.ring[i][0]], L.spikeV, 5, 0.34, TIP.v, 11));
  s.F.forEach((d) => {
    const nearest = s.V.reduce((best, v) => (dot(v, d) > dot(best, d) ? v : best), s.V[0]);
    spike(d, nearest, L.spikeF, 6, 0.3, TIP.f, 8);
  });
  const mids = s.E.map(([i, j]) => norm(add(s.V[i], s.V[j])));
  s.E.forEach(([i], k) => spike(mids[k], s.V[i], L.spikeE, 4, 0.2, TIP.e, 7, TAU / 8));

  // Webs: between every spike and its neighbours, strings from low on one to high on
  // the other. They are what makes it a corona and not a ball with pins in it.
  const web = (a: V3, tipA: number, b: V3, tipB: number, strings: number): void => {
    for (let m = 0; m <= strings; m++) {
      const u = 0.22 + (0.78 * m) / strings;
      const v = 1.22 - u;
      const ra = BALL + (tipA - BALL) * u;
      const rb = BALL + (tipB - BALL) * v;
      seg(mul(a, ra), mul(b, rb), L.web, FRAME.ball, 0.8, 0, mul(a, u), mul(b, v));
    }
  };
  const close = (a: V3, b: V3, cos: number): boolean => dot(a, b) > cos;
  s.F.forEach((f) => {
    s.V.forEach((v) => close(f, v, 0.78) && web(v, TIP.v, f, TIP.f, 10));
    mids.forEach((e) => close(f, e, 0.92) && web(f, TIP.f, e, TIP.e, 8));
  });
  s.E.forEach(([i, j], k) => {
    web(s.V[i], TIP.v, mids[k], TIP.e, 8);
    web(s.V[j], TIP.v, mids[k], TIP.e, 8);
  });

  // The corners of the football: a third of the way along each edge, from each end.
  const corner = (i: number, j: number): V3 => norm(mix3(s.V[i], s.V[j], 1 / 3));
  for (const [i, j] of s.E) {
    for (const [a, b] of [
      [i, j],
      [j, i],
    ]) {
      const d = corner(a, b);
      // needles: nothing until the snare, then they are the longest thing there
      seg(mul(d, BALL * 1.04), mul(d, 1.5), L.needle, FRAME.ball, 0.7, 0, [0, 0, 0], d);
    }
    // the cage: the edges between two hexagons
    seg(mul(corner(i, j), CAGE), mul(corner(j, i), CAGE), L.cageHex, FRAME.cage, 3, 7);
    // the outer cage: the icosahedron itself
    seg(mul(s.V[i], OUTER), mul(s.V[j], OUTER), L.outer, FRAME.cage, 3, 23);
  }
  s.V.forEach((v, i) => {
    const r = s.ring[i];
    for (let k = 0; k < 5; k++) {
      // the cage: the pentagon round each corner
      seg(mul(corner(i, r[k]), CAGE), mul(corner(i, r[(k + 1) % 5]), CAGE), L.cagePent, FRAME.cage, 3, 7);
      // and a strut from it out to the outer cage, so the two are one thing
      seg(mul(corner(i, r[k]), CAGE), mul(v, OUTER), L.outer, FRAME.cage, 1.5, 17);
    }
  });

  // rays: straight out of the ball through everything
  for (const d of [...s.V, ...s.F, ...mids]) seg(mul(d, BALL), mul(d, 11), L.ray, FRAME.ball, 0.45);
  return new Float32Array(out);
}

/** Confetti: a few dozen flecks, each seen sixty times over. Seven numbers a fleck. */
function buildConfetti(sym: M3[]): Float32Array {
  const out: number[] = [];
  for (let i = 0; i < 44; i++) {
    const a = hash(i * 3 + 1) * TAU;
    const c = hash(i * 3 + 2) * 2 - 1;
    const r = 1.7 + hash(i * 5 + 3) ** 1.4 * 6.3;
    const p: V3 = mul([Math.sqrt(1 - c * c) * Math.cos(a), Math.sqrt(1 - c * c) * Math.sin(a), c], r);
    const kind = Math.floor(hash(i * 7 + 4) * 4);
    const color = Math.floor(hash(i * 11 + 5) * 5);
    const size = 0.7 + hash(i * 13 + 6) ** 2 * 1.5;
    for (const m of sym) out.push(...apply(m, p), kind, color, hash(i * 17 + out.length), size);
  }
  return new Float32Array(out);
}

// ── the programs ─────────────────────────────────────────────────────────────

const SCREEN_VS = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/** The ball and the dark behind it: every pixel casts one ray and asks what it met. */
const BALL_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform vec3 uCam, uRight, uUp, uFwd;
uniform vec2 uTan, uShift;
uniform mat4 uVP;
uniform mat3 uBall, uInner;
uniform vec3 uV[12];
uniform vec3 uF[20];
uniform float uR, uKick, uHat, uAwake, uLevel, uTime;
uniform vec3 uFill, uLine, uRim, uCore, uHalo, uShock, uSky0, uSky1;
uniform vec4 uShockR, uShockA;

float line(float x, float w) { x /= w; return exp(-x * x); }

float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

// One flower. r is 1 at its rim, phi runs round it, n is how many petals.
void flower(float r, float phi, float n, float w, out float ln, out float fl, out float dt) {
  float c = cos(n * phi);
  float inside = smoothstep(1.03, 0.99, r);
  float petal = 0.6 + 0.22 * c * (0.85 + 0.5 * uKick);
  ln = line(r - 1.0, w * 1.2);
  ln += line(r - petal, w) * inside;
  ln += line(r - (0.3 - 0.11 * c), w * 0.8) * inside * 0.8;
  ln += line(r - 0.09, w * 0.7) * 0.8;
  ln += line(abs(sin(n * phi * 0.5)) * r, w * 0.45) * smoothstep(0.09, 0.18, r) * smoothstep(petal + 0.02, petal - 0.06, r) * 0.45;
  dt = line(r - 0.88, w * 0.9) * pow(0.5 + 0.5 * cos(n * 6.0 * phi), 5.0) * inside;
  // red in the petals, darker between them and the rim
  fl = inside * mix(0.2, 1.0, smoothstep(petal + 0.04, petal - 0.04, r)) * (0.75 + 0.25 * c);
}

// What is drawn at a point on the ball: the nearest five-petalled flower (round a corner
// of the icosahedron) and the nearest six-petalled one (in the middle of a face).
void pattern(vec3 p, float w, out float ln, out float fl, out float dt) {
  float b1 = -2.0, b2 = -2.0, bf = -2.0;
  vec3 v1 = vec3(0.0, 0.0, 1.0), v2 = vec3(1.0, 0.0, 0.0), f1 = vec3(0.0, 0.0, 1.0);
  for (int i = 0; i < 12; i++) {
    float d = dot(p, uV[i]);
    if (d > b1) { b2 = b1; v2 = v1; b1 = d; v1 = uV[i]; } else if (d > b2) { b2 = d; v2 = uV[i]; }
  }
  for (int i = 0; i < 20; i++) {
    float d = dot(p, uF[i]);
    if (d > bf) { bf = d; f1 = uF[i]; }
  }
  vec3 t1 = normalize(v2 - v1 * dot(v2, v1));
  vec3 q = p - v1 * b1;
  float phi = atan(dot(q, cross(v1, t1)), dot(q, t1) + 1e-6);
  vec3 g1 = normalize(v1 - f1 * dot(v1, f1));
  vec3 qf = p - f1 * bf;
  float phf = atan(dot(qf, cross(f1, g1)), dot(qf, g1) + 1e-6);
  float l1, a1, d1, l2, a2, d2;
  flower(acos(clamp(b1, -1.0, 1.0)) / 0.43, phi, 5.0, w / 0.43 * 0.4, l1, a1, d1);
  flower(acos(clamp(bf, -1.0, 1.0)) / 0.34, phf, 6.0, w / 0.34 * 0.4, l2, a2, d2);
  ln = max(l1, l2);
  fl = max(a1, a2);
  dt = max(d1, d2);
}

// Where a ray meets a sphere round the origin: near and far, or (-1, -1).
vec2 sphere(vec3 ro, vec3 rd, float r) {
  float b = dot(ro, rd);
  float h = b * b - dot(ro, ro) + r * r;
  if (h < 0.0) return vec2(-1.0);
  h = sqrt(h);
  return vec2(-b - h, -b + h);
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0 - uShift;
  vec3 rd = normalize(uFwd + uRight * (ndc.x * uTan.x) + uUp * (ndc.y * uTan.y));
  vec3 ro = uCam;
  float along = max(0.0, -dot(ro, rd));
  float miss = length(ro + rd * along);
  vec2 hit = sphere(ro, rd, uR);
  vec3 col;
  float depth = 1.0;

  if (hit.x > 0.0) {
    vec3 P = ro + rd * hit.x;
    vec3 N = P / uR;
    float facing = max(0.0, dot(N, -rd));
    float ln, fl, dt;
    pattern(uBall * N, 0.03, ln, fl, dt);
    float glow = 0.42 + 0.3 * uAwake + 1.7 * uKick + 0.5 * uLevel;
    col = uFill * (0.05 + fl) * glow + uLine * ln * (0.75 + 0.35 * uAwake + 1.2 * uKick) + vec3(1.0) * (ln * ln * 0.4 + dt * (0.6 + 1.0 * uKick + 2.4 * uHat));
    // glass: bright at the edge, and one highlight
    col += uRim * pow(1.0 - facing, 2.5) * (0.5 + 1.3 * uKick);
    col += vec3(1.0) * pow(max(0.0, dot(reflect(rd, N), normalize(vec3(0.4, 0.8, 0.5)))), 48.0) * 0.6;
    // the ball inside the ball, turning the other way
    vec2 in2 = sphere(ro, rd, uR * 0.68);
    if (in2.x > 0.0) {
      float l2, f2, d2;
      pattern(uInner * normalize(ro + rd * in2.x), 0.07, l2, f2, d2);
      col += (uFill * f2 * 0.3 + uLine * l2 * 0.1) * (0.5 + 1.2 * uKick);
    } else {
      // and where there is none, the far wall of this one, seen through it
      float l3, f3, d3;
      pattern(uBall * ((ro + rd * hit.y) / uR), 0.06, l3, f3, d3);
      col += uFill * f3 * 0.16 * (0.5 + 0.8 * uKick);
    }
    // the light in the middle
    col += uCore * exp(-miss * miss * 5.0 / (uR * uR)) * (0.08 + 1.5 * uKick + 0.4 * uLevel);
    vec4 clip = uVP * vec4(P, 1.0);
    depth = clip.z / clip.w * 0.5 + 0.5;
  } else {
    // the dark, a little cloud in it, and the ball's halo
    float cloud = noise(rd * 2.3 + vec3(0.0, uTime * 0.02, 0.0)) * 0.6 + noise(rd * 5.1 - vec3(uTime * 0.015)) * 0.4;
    col = uSky0 + uSky1 * cloud * cloud;
    float off = max(0.0, miss - uR);
    col += uHalo * (exp(-off * 2.4) * (0.2 + 1.3 * uKick + 0.4 * uLevel) + exp(-off * 0.55) * (0.05 + 0.12 * uKick));
    // rings thrown off by the bass drum
    for (int i = 0; i < 4; i++) col += uShock * line(miss - uShockR[i], 0.05 + 0.04 * uShockR[i]) * uShockA[i];
  }
  o = vec4(col, 1.0);
  gl_FragDepth = depth;
}`;

/** A line, drawn as a ribbon facing the camera: wider when near, with a soft edge. */
const LINE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec3 aA;
layout(location = 2) in vec3 aB;
layout(location = 3) in vec3 aDirA;
layout(location = 4) in vec3 aDirB;
layout(location = 5) in vec4 aMeta;
layout(location = 6) in vec3 aMove;
uniform mat4 uVP;
uniform mat3 uRot[3];
uniform vec3 uCol[9];
uniform float uGain[9];
uniform float uGrow[9];
uniform float uSwell[9];
uniform vec2 uRes;
uniform float uPerPx;
out vec3 vCol;
out vec2 vUv;
out float vDots;
void main() {
  int layer = int(aMeta.x + 0.5);
  int fr = int(aMove.x + 0.5);
  float swell = 1.0 + uSwell[layer];
  vec4 ca = uVP * vec4(uRot[fr] * ((aA + aDirA * uGrow[layer]) * swell), 1.0);
  vec4 cb = uVP * vec4(uRot[fr] * ((aB + aDirB * uGrow[layer]) * swell), 1.0);
  // Keep what is in front of the camera; cut the rest off at the lens.
  float near = 0.06;
  if (ca.w < near && cb.w < near) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  if (ca.w < near) ca = mix(ca, cb, (near - ca.w) / (cb.w - ca.w));
  if (cb.w < near) cb = mix(cb, ca, (near - cb.w) / (ca.w - cb.w));
  vec2 along = (cb.xy / cb.w - ca.xy / ca.w) * uRes;
  float l = length(along);
  along = l > 1e-4 ? along / l : vec2(1.0, 0.0);
  vec4 c = mix(ca, cb, aCorner.x);
  float px = clamp(0.013 * aMeta.w / (c.w * uPerPx), 1.0, 14.0);
  vec2 off = vec2(-along.y, along.x) * aCorner.y * px / uRes * 2.0;
  gl_Position = vec4(c.xy + off * c.w, c.z, c.w);
  // further away is fainter; right against the lens it fades out and is not a smear
  float fade = clamp(4.2 / (c.w + 1.2), 0.25, 1.3) * smoothstep(0.25, 1.5, c.w);
  vCol = uCol[layer] * uGain[layer] * fade;
  vUv = vec2(aCorner.x, aCorner.y);
  vDots = aMeta.y;
}`;

const LINE_FS = `#version 300 es
precision highp float;
in vec3 vCol;
in vec2 vUv;
in float vDots;
out vec4 o;
uniform float uRun;
void main() {
  float soft = exp(-vUv.y * vUv.y * 3.5);
  float core = exp(-vUv.y * vUv.y * 20.0);
  float i = soft * 0.3 + core * 0.9;
  if (vDots > 0.5) {
    // a dotted band: a neon tube with beads of light running along it
    float bead = pow(0.5 + 0.5 * cos(vUv.x * vDots * 6.2832 - uRun), 6.0);
    i = soft * 0.14 + exp(-vUv.y * vUv.y * 40.0) * 0.55 + exp(-vUv.y * vUv.y * 9.0) * bead * 1.7;
  }
  o = vec4(vCol * i, 1.0);
}`;

const POINT_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec4 aMeta;
uniform mat4 uVP;
uniform mat3 uRot;
uniform vec3 uCol[5];
uniform float uPerPx, uHat, uRest, uTime, uDrift;
out vec3 vCol;
out float vKind;
void main() {
  // each fleck slides slowly outward and comes round again
  float r = length(aPos);
  float r2 = 1.7 + mod(r - 1.7 + uDrift * (0.4 + aMeta.z), 6.3);
  vec4 c = uVP * vec4(uRot * (aPos / r * r2), 1.0);
  gl_Position = c;
  float twinkle = 0.55 + 0.45 * sin(uTime * (1.5 + 3.0 * aMeta.z) + aMeta.z * 40.0);
  gl_PointSize = clamp(0.085 * aMeta.w * (1.0 + 1.5 * uHat) / (max(c.w, 0.05) * uPerPx), 2.0, 56.0);
  vCol = uCol[int(aMeta.y + 0.5)] * (0.8 * uRest + 2.6 * uHat) * twinkle * clamp(4.5 / (c.w + 1.0), 0.25, 1.4) * smoothstep(0.2, 1.2, c.w);
  vKind = aMeta.x;
}`;

const POINT_FS = `#version 300 es
precision highp float;
in vec3 vCol;
in float vKind;
out vec4 o;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = length(p);
  float i;
  if (vKind < 0.5) {
    // a four-point star
    i = exp(-abs(p.x) * 2.2) * exp(-p.y * p.y * 60.0) + exp(-abs(p.y) * 2.2) * exp(-p.x * p.x * 60.0);
  } else if (vKind < 1.5) {
    // a ring
    float d = (r - 0.6) / 0.13;
    i = exp(-d * d);
  } else if (vKind < 2.5) {
    // a cross
    vec2 q = vec2(p.x + p.y, p.x - p.y) * 0.7071;
    i = exp(-abs(q.x) * 2.6) * exp(-q.y * q.y * 60.0) + exp(-abs(q.y) * 2.6) * exp(-q.x * q.x * 60.0);
  } else {
    // a dot
    i = exp(-r * r * 7.0);
  }
  o = vec4(vCol * i * smoothstep(1.0, 0.8, r), 1.0);
}`;

/** This frame, or the last one faded and pushed outward, whichever is brighter: that leaves the trails. */
const LINGER_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uNow, uBefore;
uniform vec2 uCentre, uSpin;
uniform float uKeep, uPush, uAspect;
void main() {
  vec2 c = vUv - uCentre;
  c.x *= uAspect;
  c = vec2(c.x * uSpin.x - c.y * uSpin.y, c.x * uSpin.y + c.y * uSpin.x) * uPush;
  c.x /= uAspect;
  vec2 uv = c + uCentre;
  vec3 before = texture(uBefore, uv).rgb * step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  o = vec4(max(texture(uNow, vUv).rgb, before * uKeep), 1.0);
}`;

const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uTex;
uniform vec2 uStep;
void main() {
  vec3 c = texture(uTex, vUv).rgb * 0.227027;
  c += (texture(uTex, vUv + uStep * 1.3846).rgb + texture(uTex, vUv - uStep * 1.3846).rgb) * 0.316216;
  c += (texture(uTex, vUv + uStep * 3.2308).rgb + texture(uTex, vUv - uStep * 3.2308).rgb) * 0.070270;
  o = vec4(c, 1.0);
}`;

/** The last step: glow, streaks from the centre, a prism's colour fringes, and the eye's limits. */
const FINISH_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uTex, uGlow1, uGlow2, uGlow3;
uniform vec2 uCentre;
uniform float uFringe, uStreak, uExposure, uTime, uFlash;
void main() {
  vec2 c = vUv - uCentre;
  float edge = dot(c, c);
  vec2 f = c * (0.004 + edge * 0.03) * uFringe;
  vec3 col = vec3(texture(uTex, vUv - f).r, texture(uTex, vUv).g, texture(uTex, vUv + f).b);
  vec3 glow = texture(uGlow1, vUv).rgb * 0.3 + texture(uGlow2, vUv).rgb * 0.2 + texture(uGlow3, vUv).rgb * 0.13;
  // a busy picture must not fog over: the faintest of the glow is dropped
  glow = max(glow - 0.025, 0.0);
  vec3 streak = vec3(0.0);
  for (int i = 0; i < 14; i++) streak += texture(uGlow2, vUv - c * (float(i) / 14.0) * 0.42).rgb;
  col += glow + streak / 14.0 * uStreak + vec3(uFlash) * exp(-edge * 5.0);
  col *= uExposure;
  float top = max(col.r, max(col.g, col.b)) + 1e-4;
  col = col * ((1.0 - exp(-top)) / top);
  col = mix(col, vec3(1.0), smoothstep(5.0, 40.0, top) * 0.75);
  col *= 1.0 - edge * 0.55;
  col += (fract(sin(dot(vUv + fract(uTime), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012;
  o = vec4(col, 1.0);
}`;

interface Target {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
  w: number;
  h: number;
}

type Uniforms = Record<string, WebGLUniformLocation | null>;

export class Deep implements Lights {
  still = false;
  level = 0;
  neon = true;

  private gl: WebGL2RenderingContext;
  private solid = icosahedron();
  private prog: Record<string, { p: WebGLProgram; u: Uniforms }> = {};
  private lineVao!: WebGLVertexArrayObject;
  private pointVao!: WebGLVertexArrayObject;
  private blankVao!: WebGLVertexArrayObject;
  private lineCount = 0;
  private pointCount = 0;
  private hdr = true;
  // render targets, made again whenever the size changes
  private scene: Target | null = null;
  private depth: WebGLRenderbuffer | null = null;
  private linger: Target[] = [];
  private glow: Target[] = [];
  private flip = 0;
  private dt = 1 / 60;
  private size = '';
  /** How much of the screen's own resolution is drawn. Falls if frames come slowly. */
  private scale = 1;
  private slow = 0;

  // how awake each layer is, 0..1
  private kick = 0;
  private snare = 0;
  private hat = 0;
  private hatOpen = false;
  private tom = [0, 0, 0];
  private crash = 0;
  private ride = 0;
  private shocks: { age: number; amp: number }[] = [];
  // where everything has turned to
  private time = 0;
  /** How played it has been lately, 0..1. Rises at once, settles over a few seconds. */
  private awake = 0;
  /** A clock that runs only as fast as it is awake: for everything that drifts. */
  private clock = 0;
  private roll = 0;
  private rollTo = 0;
  private orbit = 0.6;
  private tumble: V3 = [0.3, 0.1, 0];
  private drift = 0;
  private run = 0;
  private plunge = 0;
  private dist = 5.1;
  private bars = 0;
  private stage = 0;
  // where it sits on screen
  private box = { x0: 0, y0: 0, x1: 100, y1: 100 };

  /** The deep visualizer, or null where there is no WebGL 2 to draw it with. */
  static make(canvas: HTMLCanvasElement): Deep | null {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    try {
      return new Deep(canvas, gl);
    } catch (e) {
      console.warn('The deep visualizer could not start; using the flat one.', e);
      return null;
    }
  }

  private constructor(
    private readonly canvas: HTMLCanvasElement,
    gl: WebGL2RenderingContext,
  ) {
    this.gl = gl;
    this.hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    this.prog.ball = this.program(SCREEN_VS, BALL_FS);
    this.prog.line = this.program(LINE_VS, LINE_FS);
    this.prog.point = this.program(POINT_VS, POINT_FS);
    this.prog.linger = this.program(SCREEN_VS, LINGER_FS);
    this.prog.blur = this.program(SCREEN_VS, BLUR_FS);
    this.prog.finish = this.program(SCREEN_VS, FINISH_FS);
    this.blankVao = gl.createVertexArray() as WebGLVertexArrayObject;

    // lines: one ribbon of four corners, drawn once for every line
    const lines = buildLines(this.solid);
    this.lineCount = lines.length / LINE;
    this.lineVao = gl.createVertexArray() as WebGLVertexArrayObject;
    gl.bindVertexArray(this.lineVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 0, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, lines, gl.STATIC_DRAW);
    [3, 3, 3, 3, 4, 3].reduce((at, n, i) => {
      gl.enableVertexAttribArray(i + 1);
      gl.vertexAttribPointer(i + 1, n, gl.FLOAT, false, LINE * 4, at * 4);
      gl.vertexAttribDivisor(i + 1, 1);
      return at + n;
    }, 0);

    const flecks = buildConfetti(symmetries(this.solid));
    this.pointCount = flecks.length / 7;
    this.pointVao = gl.createVertexArray() as WebGLVertexArrayObject;
    gl.bindVertexArray(this.pointVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, flecks, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
    gl.bindVertexArray(null);
  }

  // ── what the app tells it ─────────────────────────────────────────────────

  place(x0: number, y0: number, x1: number, y1: number): void {
    this.box = { x0, y0, x1, y1 };
  }

  get energy(): number {
    return this.kick + this.snare + this.hat + this.tom[0] + this.tom[1] + this.tom[2] + this.crash + this.ride;
  }

  hit(voice: Voice, vel: number): void {
    const v = 0.45 + 0.55 * clamp(vel, 0, 1);
    switch (voice) {
      case 'kick':
        this.kick = Math.max(this.kick, v);
        this.shocks.push({ age: 0, amp: v });
        if (this.shocks.length > 4) this.shocks.shift();
        break;
      case 'snare':
        this.snare = Math.max(this.snare, v);
        break;
      case 'rim':
        this.snare = Math.max(this.snare, v * 0.5);
        break;
      case 'hatC':
      case 'hatPedal':
        this.hat = Math.max(this.hat, v * 0.85);
        this.hatOpen = false;
        break;
      case 'hatO':
        this.hat = Math.max(this.hat, v);
        this.hatOpen = true;
        break;
      case 'tom1':
        this.tom[0] = Math.max(this.tom[0], v);
        break;
      case 'tom2':
        this.tom[1] = Math.max(this.tom[1], v);
        break;
      case 'floor':
        this.tom[2] = Math.max(this.tom[2], v);
        break;
      case 'crashL':
      case 'crashR':
        this.crash = Math.max(this.crash, v);
        this.plunge = Math.max(this.plunge, v);
        break;
      case 'ride':
        this.ride = Math.max(this.ride, v * 0.8);
        break;
      case 'rideBell':
        this.ride = 1;
        this.crash = Math.max(this.crash, 0.3);
        break;
    }
  }

  /** Each beat rolls the camera a notch. Every fourth bar it moves in a stage, or back out. */
  beat(first: boolean): void {
    this.rollTo += first ? 0.16 : 0.06;
    if (!first) return;
    this.bars++;
    if (this.bars % 4 === 0) this.stage = (this.stage + 1) % 4;
  }

  /** Touch plays by distance from the middle: bass drum, snare, toms, then the cymbals at the edges. */
  voiceAt(x: number, y: number): { voice: Voice; vel: number } {
    const { x0, y0, x1, y1 } = this.box;
    const dx = x - (x0 + x1) / 2;
    const dy = y - (y0 + y1) / 2;
    const rho = Math.hypot(dx, dy) / (Math.min(x1 - x0, y1 - y0) / 2);
    if (rho < 0.34) return { voice: 'kick', vel: 1 - 0.5 * rho };
    if (rho < 0.66) return { voice: 'snare', vel: 0.9 };
    const up = dy < 0;
    const left = dx < 0;
    if (rho < 0.98) return { voice: up ? (left ? 'tom1' : 'tom2') : 'floor', vel: 0.9 };
    return { voice: up ? (left ? 'crashL' : 'crashR') : left ? 'hatC' : 'ride', vel: 0.85 };
  }

  step(dt: number): void {
    const fall = (v: number, rate: number): number => (v > 0.003 ? v * Math.exp(-dt * rate) : 0);
    // Quick to fall, so that one note is over before the next: each is seen on its own.
    this.kick = fall(this.kick, 5.2);
    this.snare = fall(this.snare, 4.4);
    this.hat = fall(this.hat, this.hatOpen ? 2.6 : 9);
    this.tom = this.tom.map((t) => fall(t, 3.6));
    this.crash = fall(this.crash, 0.9);
    this.ride = fall(this.ride, 2.4);
    this.plunge = fall(this.plunge, 0.55);
    for (const s of this.shocks) s.age += dt;
    this.shocks = this.shocks.filter((s) => s.age < 2.5);

    // Awake when played, and for a few seconds after. Asleep it turns at a twentieth the speed.
    const played = clamp(this.energy, 0, 1);
    this.awake += (played - this.awake) * (1 - Math.exp(-dt * (played > this.awake ? 10 : 0.4)));
    const go = this.still ? 0 : 0.05 + 0.95 * this.awake;
    this.dt = dt;
    this.time += dt;
    this.clock += dt * go;
    this.roll += (this.rollTo - this.roll) * (1 - Math.exp(-dt * 6));
    this.orbit += dt * (0.11 * go + 0.5 * this.crash + 0.2 * this.kick);
    this.tumble = [this.tumble[0] + dt * (0.19 * go + 2.2 * this.kick), this.tumble[1] + dt * (0.13 * go + 0.9 * this.snare), this.tumble[2] + dt * 0.07 * go];
    this.drift += dt * (0.12 * go + 5 * this.hat + 1.5 * this.crash);
    this.run += dt * (2.2 * go + 34 * Math.max(...this.tom) + 16 * this.ride + 8 * this.crash);
    // Out beyond the cages, in among them, and right up against the spikes: the camera
    // moves a stage every four bars, and a crash throws it all the way in at once.
    const stages = [5.1, 4.2, 3.5, 4.2];
    const want = stages[this.stage] + 0.35 * Math.sin(this.clock * 0.21) - 1.5 * this.plunge;
    this.dist += (Math.max(2.15, want) - this.dist) * (1 - Math.exp(-dt * 2.4));
    // Fewer pixels if the frames are coming slowly, never more again.
    this.slow = dt > 1 / 38 ? this.slow + dt : Math.max(0, this.slow - dt * 0.5);
    if (this.slow > 1.2 && this.scale > 0.5) {
      this.scale *= 0.82;
      this.slow = 0;
    }
  }

  // ── drawing ───────────────────────────────────────────────────────────────

  draw(_ctx: CanvasRenderingContext2D, w: number, h: number, dpr = 1): void {
    const gl = this.gl;
    if (gl.isContextLost()) return;
    // The picture is soft by nature, so it does not need every pixel of a sharp screen.
    const want = Math.min(dpr, 2) * this.scale;
    const k = Math.min(want, Math.sqrt(2_000_000 / (w * h)));
    const W = Math.max(2, Math.round(w * k));
    const H = Math.max(2, Math.round(h * k));
    if (`${W}x${H}` !== this.size) this.resize(W, H);

    const look = this.neon ? NEON : HOUSE;
    const { x0, y0, x1, y1 } = this.box;
    // Where the middle of the figure sits, as a shift of the whole picture.
    const shift: [number, number] = [((x0 + x1) / w - 1) * 1, (1 - (y0 + y1) / h) * 1];
    const centre: [number, number] = [0.5 + shift[0] / 2, 0.5 + shift[1] / 2];

    // The lens: the box's shorter side sees a fixed angle, wider when the camera is close.
    const half = Math.min(x1 - x0, y1 - y0) / 2;
    const closeness = clamp((5.1 - this.dist) / 2.6, 0, 1);
    const perPx = (Math.tan(0.4 + 0.34 * closeness + 0.1 * this.crash) * (1 - 0.07 * this.kick)) / (half * k);
    const tan: [number, number] = [perPx * W * 0.5, perPx * H * 0.5];

    // The camera: on a slow orbit, looking at the middle, rolled a notch per beat.
    const lift = 0.42 * Math.sin(this.orbit * 0.63);
    const eye: V3 = mul([Math.cos(this.orbit) * Math.cos(lift), Math.sin(lift), Math.sin(this.orbit) * Math.cos(lift)], this.dist);
    const fwd = norm(mul(eye, -1));
    const r0 = norm(cross(fwd, [0, 1, 0]));
    const u0 = cross(r0, fwd);
    const cr = Math.cos(this.roll);
    const sr = Math.sin(this.roll);
    const right = add(mul(r0, cr), mul(u0, sr));
    const up = add(mul(r0, -sr), mul(u0, cr));
    const near = 0.05;
    const far = 60;
    const P = [1 / tan[0], 0, 0, 0, 0, 1 / tan[1], 0, 0, -shift[0], -shift[1], (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
    const V = [right[0], up[0], -fwd[0], 0, right[1], up[1], -fwd[1], 0, right[2], up[2], -fwd[2], 0, -dot(right, eye), -dot(up, eye), dot(fwd, eye), 1];
    const VP = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) VP[c * 4 + r] = P[r] * V[c * 4] + P[4 + r] * V[c * 4 + 1] + P[8 + r] * V[c * 4 + 2] + P[12 + r] * V[c * 4 + 3];

    // How each of the three frames is turned.
    const ball = mulM(mulM(turn([0, 0, 1], this.tumble[2]), turn([1, 0, 0], this.tumble[0])), turn([0, 1, 0], this.tumble[1]));
    const inner = mulM(turn([0, 1, 0], -this.tumble[0] * 0.8), turn([1, 0, 0], -this.tumble[1] * 1.3 + 0.6));
    const cage = mulM(turn([0, 1, 0], -this.clock * 0.045 - this.roll * 0.25), turn([1, 0, 0], 0.5));
    const field = mulM(turn([1, 0, 0], this.clock * 0.02), turn([0, 0, 1], this.drift * 0.05));
    const R = BALL * (1 + 0.15 * this.kick);

    // 1. the scene
    const scene = this.scene as Target;
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fbo);
    gl.viewport(0, 0, W, H);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.depthFunc(gl.ALWAYS);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    let u = this.use('ball');
    gl.bindVertexArray(this.blankVao);
    gl.uniform3fv(u.uCam, eye);
    gl.uniform3fv(u.uRight, right);
    gl.uniform3fv(u.uUp, up);
    gl.uniform3fv(u.uFwd, fwd);
    gl.uniform2fv(u.uTan, tan);
    gl.uniform2fv(u.uShift, shift);
    gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.uniformMatrix3fv(u.uBall, false, transpose(ball));
    gl.uniformMatrix3fv(u.uInner, false, transpose(inner));
    gl.uniform3fv(u['uV[0]'], this.solid.V.flat());
    gl.uniform3fv(u['uF[0]'], this.solid.F.flat());
    gl.uniform1f(u.uR, R);
    gl.uniform1f(u.uKick, this.kick);
    gl.uniform1f(u.uHat, this.hat);
    gl.uniform1f(u.uAwake, this.awake);
    gl.uniform1f(u.uLevel, clamp(this.level * 2.2, 0, 1));
    gl.uniform1f(u.uTime, this.clock);
    gl.uniform3fv(u.uFill, look.fill);
    gl.uniform3fv(u.uLine, look.line);
    gl.uniform3fv(u.uRim, look.rim);
    gl.uniform3fv(u.uCore, look.core);
    gl.uniform3fv(u.uHalo, look.halo);
    gl.uniform3fv(u.uShock, look.shock);
    gl.uniform3fv(u.uSky0, look.sky[0]);
    gl.uniform3fv(u.uSky1, look.sky[1]);
    const rings = [0, 1, 2, 3].map((i) => this.shocks[i]);
    gl.uniform4fv(u.uShockR, rings.map((s) => (s ? BALL + s.age * 4.2 : -9)));
    gl.uniform4fv(u.uShockA, rings.map((s) => (s ? s.amp * Math.exp(-s.age * 1.9) * 2.6 : 0)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // lines and confetti: light on top of light, hidden where the ball is in the way
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    const s = this.snare;
    const gain = new Float32Array(LAYERS);
    const grow = new Float32Array(LAYERS);
    const swell = new Float32Array(LAYERS);
    // At rest everything is turned down, so that a note is a big change and not a small one.
    const rest = 0.5 + 0.5 * this.awake;
    gain[L.spikeV] = 0.42 * rest + 1.7 * s;
    gain[L.spikeF] = 0.42 * rest + 1.5 * s;
    gain[L.spikeE] = 0.4 * rest + 1.5 * s;
    gain[L.web] = 0.26 * rest + 1.2 * s;
    gain[L.needle] = 0.04 + 2.2 * s;
    gain[L.cagePent] = 0.5 * rest + 3.2 * this.tom[0];
    gain[L.cageHex] = 0.5 * rest + 3.2 * this.tom[1];
    gain[L.outer] = 0.42 * rest + 3.2 * this.tom[2];
    gain[L.ray] = 0.012 + 0.6 * this.crash + 0.26 * this.ride;
    const breath = Math.sin(this.clock * 0.9) * 0.04;
    grow[L.spikeV] = 1.05 * s + breath;
    grow[L.spikeF] = 0.8 * s - breath;
    grow[L.spikeE] = 0.6 * s + breath * 0.5;
    grow[L.web] = 0.8 * s;
    grow[L.needle] = 1.9 * s;
    swell[L.cagePent] = 0.13 * this.tom[0];
    swell[L.cageHex] = 0.13 * this.tom[1];
    swell[L.outer] = 0.13 * this.tom[2];
    for (const i of [L.spikeV, L.spikeF, L.spikeE, L.web, L.needle, L.ray]) swell[i] = R / BALL - 1;

    u = this.use('line');
    gl.bindVertexArray(this.lineVao);
    gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.uniformMatrix3fv(u['uRot[0]'], false, [...ball, ...cage, ...field]);
    gl.uniform3fv(u['uCol[0]'], look.layers.flat());
    gl.uniform1fv(u['uGain[0]'], gain);
    gl.uniform1fv(u['uGrow[0]'], grow);
    gl.uniform1fv(u['uSwell[0]'], swell);
    gl.uniform2f(u.uRes, W, H);
    gl.uniform1f(u.uPerPx, perPx);
    gl.uniform1f(u.uRun, this.run);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.lineCount);

    u = this.use('point');
    gl.bindVertexArray(this.pointVao);
    gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.uniformMatrix3fv(u.uRot, false, field);
    gl.uniform3fv(u['uCol[0]'], look.confetti.flat());
    gl.uniform1f(u.uPerPx, perPx);
    gl.uniform1f(u.uHat, this.hat);
    gl.uniform1f(u.uRest, rest);
    gl.uniform1f(u.uTime, this.clock);
    gl.uniform1f(u.uDrift, this.drift);
    gl.drawArrays(gl.POINTS, 0, this.pointCount);

    // 2. let it linger: this frame over the last, faded and pushed outward
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.blankVao);
    const before = this.linger[this.flip];
    const now = this.linger[1 - this.flip];
    this.flip = 1 - this.flip;
    const dt = this.dt;
    const life = this.still ? 0 : 0.03 + 0.16 * this.crash * this.crash;
    const twist = (this.rollTo - this.roll) * 0.02;
    u = this.use('linger');
    this.into(now);
    this.bind(u.uNow, 0, scene.tex);
    this.bind(u.uBefore, 1, before.tex);
    gl.uniform2fv(u.uCentre, centre);
    gl.uniform2f(u.uSpin, Math.cos(twist), Math.sin(twist));
    gl.uniform1f(u.uKeep, life > 0 ? Math.exp(-dt / life) : 0);
    gl.uniform1f(u.uPush, 1 - (0.002 + 0.004 * this.kick + 0.02 * this.crash * this.crash + 0.002 * s) * Math.min(2, dt * 60));
    gl.uniform1f(u.uAspect, W / H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 3. glow: the picture blurred at a half, a quarter and an eighth of its size
    u = this.use('blur');
    let from = now;
    for (let i = 0; i < 3; i++) {
      const [tmp, to] = [this.glow[i * 2], this.glow[i * 2 + 1]];
      this.into(tmp);
      this.bind(u.uTex, 0, from.tex);
      gl.uniform2f(u.uStep, 1 / tmp.w, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.into(to);
      this.bind(u.uTex, 0, tmp.tex);
      gl.uniform2f(u.uStep, 0, 1 / to.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      from = to;
    }

    // 4. finish, onto the screen
    u = this.use('finish');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    this.bind(u.uTex, 0, now.tex);
    this.bind(u.uGlow1, 1, this.glow[1].tex);
    this.bind(u.uGlow2, 2, this.glow[3].tex);
    this.bind(u.uGlow3, 3, this.glow[5].tex);
    gl.uniform2fv(u.uCentre, centre);
    gl.uniform1f(u.uFringe, Math.min(2.2, 0.5 + 0.5 * s + 1.6 * this.crash + 0.4 * this.kick));
    gl.uniform1f(u.uStreak, 0.1 + 0.3 * this.kick + 0.7 * this.crash + 0.2 * s);
    gl.uniform1f(u.uExposure, (this.hdr ? 1.5 : 1.8) * (1 + 0.22 * this.kick + 0.1 * s));
    gl.uniform1f(u.uTime, this.time);
    gl.uniform1f(u.uFlash, 0.22 * this.crash * this.crash);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  // ── plumbing ──────────────────────────────────────────────────────────────

  private use(name: string): Uniforms {
    this.gl.useProgram(this.prog[name].p);
    return this.prog[name].u;
  }

  private bind(at: WebGLUniformLocation | null, unit: number, tex: WebGLTexture): void {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(at, unit);
  }

  private into(t: Target): void {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, t.fbo);
    this.gl.viewport(0, 0, t.w, t.h);
  }

  private program(vs: string, fs: string): { p: WebGLProgram; u: Uniforms } {
    const gl = this.gl;
    const p = gl.createProgram() as WebGLProgram;
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const sh = gl.createShader(type) as WebGLShader;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(`shader: ${gl.getShaderInfoLog(sh)}`);
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`program: ${gl.getProgramInfoLog(p)}`);
    const u: Uniforms = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      if (info) u[info.name] = gl.getUniformLocation(p, info.name);
    }
    return { p, u };
  }

  private target(w: number, h: number, depth = false): Target {
    const gl = this.gl;
    const tex = gl.createTexture() as WebGLTexture;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (this.hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer() as WebGLFramebuffer;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (depth) {
      this.depth = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth);
    }
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      if (!this.hdr) throw new Error('no usable render target');
      // No bright-beyond-white targets after all: fall back to ordinary ones.
      this.hdr = false;
      gl.deleteFramebuffer(fbo);
      gl.deleteTexture(tex);
      return this.target(w, h, depth);
    }
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { fbo, tex, w, h };
  }

  private resize(W: number, H: number): void {
    const gl = this.gl;
    for (const t of [this.scene, ...this.linger, ...this.glow]) {
      if (!t) continue;
      gl.deleteFramebuffer(t.fbo);
      gl.deleteTexture(t.tex);
    }
    if (this.depth) gl.deleteRenderbuffer(this.depth);
    this.size = `${W}x${H}`;
    this.canvas.width = W;
    this.canvas.height = H;
    this.scene = this.target(W, H, true);
    this.linger = [this.target(W, H), this.target(W, H)];
    this.glow = [];
    for (const div of [2, 4, 8]) {
      const [w, h] = [Math.max(2, Math.round(W / div)), Math.max(2, Math.round(H / div))];
      this.glow.push(this.target(w, h), this.target(w, h));
    }
  }
}
