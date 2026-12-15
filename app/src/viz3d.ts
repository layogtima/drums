// The visualiser, in depth: a living cell, drawn on the graphics card.
//
// In the middle floats a body of red jelly, tiled like a football with a flower in every
// cell. Round it hangs a translucent membrane in soft lobes, round that a wall of rings
// that just touch, and a bigger wall round that, and through all of it drift soft
// bubbles. Its heart is round; everything sharp is allowed to be very sharp. Even at rest
// a small crown of thorns breathes on the membrane. A snare shoots sixty-two glass spikes
// out of it and snaps the whole crown round a notch, a crash throws lances out towards the
// walls and holds them while it rings, the toms raise shorter spikes, a hi-hat a frost of needles and turns the drifting
// dots into four-pointed stars. All of it melts back as the note dies. Only the bass drum
// stays round: a swell, a ring. Round for thump, sharp for crack.
//
// It breathes, slowly, and it has a heartbeat: lub-dub, at rest about once a second, and
// in time with the metronome when that is running. Left alone that is all it does.
//
// Played, it takes its shape from the sound itself: the kit's spectrum, twelve bands from
// thump to hiss, pushes out lobes of matching size. Low sounds swell and squash the body,
// the middle blooms the membrane, the top shivers it. A wooden kick and an 808 kick do not
// make the same shape.
//
//   the body       bass drum: it swells and squashes, and throws off a slow wide ripple
//   the membrane   snare: its lobes bloom, and it grows spikes; crash: long ones; hi-hat: needles
//   the walls      the three toms, one ring set each: the rings widen and their beads run
//   the bubbles    hi-hat: they puff up and drift outward
//   the sky        crash and ride: a slow tide of light, and the crash draws the camera in
//
// A note changes shape at once and light only slowly and only a little, so it never
// flashes. Brightening is also held to a few steps a frame at the very end.
//
// No library: WebGL 2 and eight small programs. Without WebGL 2, the flat visualiser in
// viz.ts is used instead.

import type { Voice } from './audio';
import { BANDS, Bands, type Heard, VOICE_BANDS, WAVE } from './bands';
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

/** A turn about an axis, as a 3×3 matrix (column by column). */
function turn(axis: V3, angle: number): M3 {
  const [x, y, z] = norm(axis);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const t = 1 - c;
  return [
    t * x * x + c,
    t * x * y + s * z,
    t * x * z - s * y,
    t * x * y - s * z,
    t * y * y + c,
    t * y * z + s * x,
    t * x * z + s * y,
    t * y * z - s * x,
    t * z * z + c,
  ];
}

function mulM(a: M3, b: M3): M3 {
  const o = new Array<number>(9);
  for (let c = 0; c < 3; c++)
    for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2];
  return o;
}

const apply = (m: M3, v: V3): V3 => [
  m[0] * v[0] + m[3] * v[1] + m[6] * v[2],
  m[1] * v[0] + m[4] * v[1] + m[7] * v[2],
  m[2] * v[0] + m[5] * v[1] + m[8] * v[2],
];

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

/** Seconds-based easing toward a value, the same at any frame rate. */
const ease = (dt: number, tau: number): number => 1 - Math.exp(-dt / tau);

// ── the solid everything is built on ─────────────────────────────────────────

interface Solid {
  /** The 12 corners of an icosahedron. */
  V: V3[];
  /** The middles of its 20 faces. */
  F: V3[];
  /** Its 20 faces, as corner triples. */
  T: [number, number, number][];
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
  const F: V3[] = [];
  const T: [number, number, number][] = [];
  for (let i = 0; i < 12; i++) {
    for (let j = i + 1; j < 12; j++) {
      if (!near(i, j)) continue;
      for (let k = j + 1; k < 12; k++) {
        if (near(j, k) && near(i, k)) {
          F.push(norm(add(add(V[i], V[j]), V[k])));
          T.push([i, j, k]);
        }
      }
    }
  }
  return { V, F, T };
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

/** One of each pair of opposite directions: a lobe at one end is a lobe at the other. */
const halve = (ds: V3[]): V3[] => ds.filter((d, i) => !ds.slice(0, i).some((e) => dot(d, e) < -0.999));

/** A sphere of evenly spread points, made by splitting each face of the icosahedron in four, `level` times. */
function icosphere(s: Solid, level: number): { pos: Float32Array; idx: Uint16Array } {
  const pts: V3[] = s.V.map((v) => [...v] as V3);
  let tris = s.T.map(([a, b, c]) => {
    // the same way round every time, outward
    const n = cross(sub(s.V[b], s.V[a]), sub(s.V[c], s.V[a]));
    return dot(n, s.V[a]) > 0 ? [a, b, c] : [a, c, b];
  });
  for (let l = 0; l < level; l++) {
    const mid = new Map<string, number>();
    const half = (a: number, b: number): number => {
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      let m = mid.get(key);
      if (m === undefined) {
        m = pts.length;
        pts.push(norm(add(pts[a], pts[b])));
        mid.set(key, m);
      }
      return m;
    };
    const next: number[][] = [];
    for (const [a, b, c] of tris) {
      const ab = half(a, b);
      const bc = half(b, c);
      const ca = half(c, a);
      next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    }
    tris = next;
  }
  return { pos: new Float32Array(pts.flat()), idx: new Uint16Array(tris.flat()) };
}

// ── the walls: rings that just touch ─────────────────────────────────────────

const L = { wallV: 0, wallF: 1, outer: 2, innerV: 3, innerF: 4 } as const;
const LAYERS = 5;
const BODY = 1;
const SKIN = 1.42;
const CAGE = 2.9;
const OUTER = 6.4;
const LINE = 19; // numbers per line
const DEG = Math.PI / 180;

/**
 * Every ring in the walls, as short straight pieces: nineteen numbers each. Round each
 * corner of the icosahedron and each face sits a circle, sized so neighbours just touch;
 * a bigger set of twelve sits further out. When its layer grows, a ring widens.
 */
function buildWalls(s: Solid): Float32Array {
  const out: number[] = [];
  const ring = (c: V3, angle: number, R: number, layer: number, width: number, dots: number, segs: number): void => {
    const [t1, t2] = frame(c, c[2] > 0.9 || c[2] < -0.9 ? [1, 0, 0] : [0, 0, 1]);
    const at = (k: number): { p: V3; g: V3 } => {
      const a = (k / segs) * TAU;
      const u = add(mul(t1, Math.cos(a)), mul(t2, Math.sin(a)));
      const p = mul(add(mul(c, Math.cos(angle)), mul(u, Math.sin(angle))), R);
      // which way it moves as the ring widens: along the sphere, away from the centre
      const g = mul(add(mul(c, -Math.sin(angle)), mul(u, Math.cos(angle))), R * angle);
      return { p, g };
    };
    for (let k = 0; k < segs; k++) {
      const A = at(k);
      const B = at(k + 1);
      out.push(...A.p, ...B.p, ...A.g, ...B.g, layer, dots, hash(out.length), width, 1, k / segs, 1 / segs);
    }
  };
  // 20.9° round each face and 16.5° round each corner: every neighbour just touches.
  s.V.forEach((v) => {
    ring(v, 16.5 * DEG, CAGE, L.wallV, 3.2, 9, 40);
    ring(v, 16.5 * 0.6 * DEG, CAGE, L.innerV, 1.4, 0, 32);
  });
  s.F.forEach((f) => {
    ring(f, 20.9 * DEG, CAGE, L.wallF, 3.2, 11, 44);
    ring(f, 20.9 * 0.6 * DEG, CAGE, L.innerF, 1.4, 0, 32);
  });
  s.V.forEach((v) => ring(v, 31.7 * DEG, OUTER, L.outer, 3.4, 17, 64));
  return new Float32Array(out);
}

/** Bubbles: thirty, each seen sixty times over. Seven numbers each. */
function buildBubbles(sym: M3[]): Float32Array {
  const out: number[] = [];
  for (let i = 0; i < 30; i++) {
    const a = hash(i * 3 + 1) * TAU;
    const c = hash(i * 3 + 2) * 2 - 1;
    const r = 1.8 + hash(i * 5 + 3) ** 1.4 * 6;
    const p: V3 = mul([Math.sqrt(1 - c * c) * Math.cos(a), Math.sqrt(1 - c * c) * Math.sin(a), c], r);
    const kind = Math.floor(hash(i * 7 + 4) * 4);
    const color = Math.floor(hash(i * 11 + 5) * 5);
    const size = 0.7 + hash(i * 13 + 6) ** 2 * 1.4;
    for (const m of sym) out.push(...apply(m, p), kind, color, hash(i * 17 + out.length), size);
  }
  return new Float32Array(out);
}

// ── colours ──────────────────────────────────────────────────────────────────

interface Look {
  fill: V3;
  line: V3;
  rim: V3;
  core: V3;
  halo: V3;
  ripple: V3;
  tide: V3;
  sky: [V3, V3];
  skin: V3;
  skinTip: V3;
  walls: V3[];
  bubbles: V3[];
}

/** The colours of the thing it was modelled on: a red cell in a blue membrane in a green wall. */
const NEON: Look = {
  fill: [1.0, 0.04, 0.15],
  line: [1.0, 0.55, 0.66],
  rim: [1.0, 0.32, 0.55],
  core: [1.0, 0.5, 0.38],
  halo: [0.9, 0.08, 0.3],
  ripple: [0.35, 0.6, 1.0],
  tide: [0.25, 0.45, 1.0],
  sky: [
    [0.002, 0.002, 0.012],
    [0.012, 0.008, 0.07],
  ],
  skin: [0.1, 0.32, 1.0],
  skinTip: [0.3, 0.85, 1.0],
  walls: [
    [0.15, 1.0, 0.42],
    [0.08, 0.9, 0.7],
    [0.45, 1.0, 0.25],
    [0.1, 0.65, 0.35],
    [0.05, 0.55, 0.5],
  ],
  bubbles: [
    [1.0, 0.25, 0.5],
    [1.0, 0.8, 0.3],
    [0.35, 1.0, 0.55],
    [0.35, 0.75, 1.0],
    [1.0, 0.5, 0.25],
  ],
};

/** The booklet's four: coral, yellow, plum and purple, lifted into light. */
const HOUSE: Look = {
  fill: [1.0, 0.24, 0.14],
  line: [1.0, 0.72, 0.58],
  rim: [1.0, 0.45, 0.4],
  core: [1.0, 0.62, 0.32],
  halo: [0.7, 0.18, 0.4],
  ripple: [1.0, 0.75, 0.3],
  tide: [0.6, 0.25, 0.7],
  sky: [
    [0.012, 0.003, 0.016],
    [0.05, 0.012, 0.07],
  ],
  // Yellow is far brighter to the eye than the blue it stands in for, so it is held back.
  skin: [0.6, 0.45, 0.12],
  skinTip: [0.9, 0.62, 0.22],
  walls: [
    [0.88, 0.3, 0.62],
    [0.66, 0.22, 0.58],
    [0.5, 0.22, 0.72],
    [0.55, 0.18, 0.42],
    [0.45, 0.15, 0.45],
  ],
  bubbles: [
    [1.0, 0.36, 0.26],
    [1.0, 0.84, 0.29],
    [0.92, 0.5, 0.8],
    [1.0, 0.95, 0.9],
    [1.0, 0.6, 0.27],
  ],
};

// ── the programs ─────────────────────────────────────────────────────────────

const SCREEN_VS = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/** The dark behind everything: a little cloud, the cell's halo, ripples and the tide. */
const SKY_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform vec3 uCam, uRight, uUp, uFwd;
uniform vec2 uTan, uShift;
uniform float uR, uHalo, uTide, uTime;
uniform vec3 uHaloCol, uTideCol, uSky0, uSky1;
uniform vec4 uRipR, uRipA;
uniform vec3 uRipCol[4];

float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0 - uShift;
  vec3 rd = normalize(uFwd + uRight * (ndc.x * uTan.x) + uUp * (ndc.y * uTan.y));
  float along = max(0.0, -dot(uCam, rd));
  float miss = length(uCam + rd * along);
  float cloud = noise(rd * 2.3 + vec3(0.0, uTime * 0.02, 0.0)) * 0.6 + noise(rd * 5.1 - vec3(uTime * 0.015)) * 0.4;
  vec3 col = uSky0 + uSky1 * cloud * cloud;
  float off = max(0.0, miss - uR);
  col += uHaloCol * (exp(-off * 2.2) * uHalo + exp(-off * 0.55) * 0.05);
  // the tide: a slow band of light wandering through the dark
  float tide = smoothstep(0.45, 0.85, noise(rd * 1.6 + vec3(0.0, uTime * 0.05, uTime * 0.03)));
  col += uTideCol * tide * uTide;
  // ripples: wide and soft, like a stone dropped in syrup
  for (int i = 0; i < 4; i++) {
    float x = (miss - uRipR[i]) / (0.3 + 0.1 * uRipR[i]);
    col += uRipCol[i] * exp(-x * x) * uRipA[i];
  }
  o = vec4(col, 1.0);
}`;

/** The needles grow from the spikes' sixty-two points turned a little, so they fall in between. */
const NEEDLE_TURN = mulM(turn([0, 1, 0], 0.31), turn([1, 0, 0], 0.2));

/** How the cell and its membrane are shaped: a sphere pushed out in soft lobes. */
const SHAPE_GLSL = `
uniform vec3 uAx6[6];
uniform vec3 uAx10[10];
uniform vec4 uCal;
uniform float uMode[8];
uniform float uWave[${WAVE}];
uniform vec3 uAxis;
uniform float uR0, uShiver, uClock;
uniform vec3 uAx15[15];
// x: how far the spikes reach, y: how wide they are at the root (radians); z, w: the same for needles
uniform vec4 uThorn;
// how far a spike may reach before it would come near the camera: they slow as they near it
uniform float uThornMax;
const mat3 NEEDLE_TURN = mat3(${NEEDLE_TURN.map((n) => n.toFixed(6)).join(', ')});

float p6(float x) { float y = x * x; return y * y * y; }
// twelve round lobes, one at each corner of the icosahedron; zero on average
float twelve(vec3 d) { float s = 0.0; for (int i = 0; i < 6; i++) s += p6(dot(d, uAx6[i])); return (s - uCal.x) * uCal.y; }
// twenty smaller ones, one in the middle of each face
float twenty(vec3 d) { float s = 0.0; for (int i = 0; i < 10; i++) { float y = p6(dot(d, uAx10[i])); s += y * y; } return (s - uCal.z) * uCal.w; }
float waveAt(float c) {
  float x = (c * 0.5 + 0.5) * ${WAVE - 1}.0;
  int k = int(floor(x));
  return mix(uWave[k], uWave[min(k + 1, ${WAVE - 1})], fract(x));
}
float height(vec3 d) {
  float c = dot(d, uAxis);
  float h = uMode[0]
          + uMode[1] * (1.5 * c * c - 0.5)
          + uMode[2] * 5.196 * d.x * d.y * d.z
          + uMode[3] * (2.5 * dot(d * d, d * d) - 1.5)
          + uMode[4] * twelve(d)
          + uMode[5] * twenty(d)
          + uMode[6] * waveAt(c);
  h += uShiver * sin(dot(d, vec3(23.0, 31.0, 17.0)) + uClock * 9.0) * sin(dot(d, vec3(-19.0, 13.0, 29.0)) - uClock * 7.0);
  return h;
}
// soft limit: however hard it is pushed, it bulges and does not spike
float radius(float h) { return uR0 * (1.0 + h / (1.0 + 0.8 * abs(h))); }
// A cone round an axis, both ways along it: 1 on the axis, 0 at w radians away. Its tip is sharp.
float cone(float c, float w) { return max(0.0, 1.0 - acos(min(abs(c), 1.0)) / w); }
// A shard: the same, but three-bladed, like a crystal, so it is sharp from every side.
float shard(vec3 d, vec3 a, float w) {
  float c = dot(d, a);
  float ang = acos(min(abs(c), 1.0));
  if (ang >= w) return 0.0;
  vec3 t = normalize(cross(a, abs(a.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 q = d - a * c;
  float phi = atan(dot(q, cross(a, t)), dot(q, t)) * sign(c);
  float blade = 0.42 + 0.58 * pow(abs(cos(1.5 * phi)), 2.0);
  return max(0.0, 1.0 - ang / (w * blade));
}
// The kiki part: spikes from every corner, face and edge of the icosahedron, longest from the
// corners, and needles from the same sixty-two points. Zero when nothing sharp is playing.
float thorns(vec3 d) {
  if (uThorn.x + uThorn.z < 1e-4) return 0.0;
  float s = 0.0;
  vec3 e = NEEDLE_TURN * d;
  if (uThorn.x > 1e-4) {
    for (int i = 0; i < 6; i++) s += uThorn.x * shard(d, uAx6[i], uThorn.y);
    for (int i = 0; i < 10; i++) s += 0.75 * uThorn.x * shard(d, uAx10[i], uThorn.y * 0.85);
    for (int i = 0; i < 15; i++) s += 0.55 * uThorn.x * shard(d, uAx15[i], uThorn.y * 0.7);
  }
  if (uThorn.z > 1e-4) {
    for (int i = 0; i < 6; i++) s += uThorn.z * cone(dot(e, uAx6[i]), uThorn.w);
    for (int i = 0; i < 10; i++) s += 0.8 * uThorn.z * cone(dot(e, uAx10[i]), uThorn.w);
  }
  // a soft ceiling: untouched until a tip nears the camera, then held short of it, still sharp
  float m = max(uThornMax, 0.05);
  float r = s / m;
  return s / sqrt(sqrt(1.0 + r * r * r * r));
}
// The surface: the soft shape, with the spikes standing straight out of it.
float surface(vec3 d) { return radius(height(d)) * (1.0 + thorns(d)); }
`;

const MESH_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aDir;
uniform mat4 uVP;
uniform mat3 uRot;
${SHAPE_GLSL}
out vec3 vDir;
out vec3 vN;
out vec3 vP;
out float vH;
out float vTh;
void main() {
  vec3 d = normalize(aDir);
  float h = height(d);
  vec3 t1 = normalize(cross(d, abs(d.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 t2 = cross(d, t1);
  vec3 d1 = normalize(d + t1 * 0.03);
  vec3 d2 = normalize(d + t2 * 0.03);
  float th = thorns(d);
  vec3 p0 = d * radius(h) * (1.0 + th);
  vec3 n = normalize(cross(d1 * surface(d1) - p0, d2 * surface(d2) - p0));
  if (dot(n, d) < 0.0) n = -n;
  vec3 P = uRot * p0;
  vDir = d;
  vN = uRot * n;
  vP = P;
  vH = h - uMode[0] + th;
  vTh = th;
  gl_Position = uVP * vec4(P, 1.0);
}`;

/** The cell: jelly, a flower in every cell of its football, a glow in the middle. */
const BODY_FS = `#version 300 es
precision highp float;
in vec3 vDir;
in vec3 vN;
in vec3 vP;
in float vH;
out vec4 o;
uniform vec3 uCam;
uniform vec3 uV[12];
uniform vec3 uF[20];
uniform float uR0, uGlow, uHeart, uPetal;
uniform vec3 uFill, uLine, uRim, uCore;

float line(float x, float w) { x /= w; return exp(-x * x); }

// One flower. r is 1 at its rim, phi runs round it, n is how many petals.
void flower(float r, float phi, float n, float w, out float ln, out float fl) {
  float c = cos(n * phi);
  float inside = smoothstep(1.04, 0.98, r);
  float petal = 0.6 + 0.22 * c * (0.9 + 0.3 * uPetal);
  ln = line(r - 1.0, w * 1.4);
  ln += line(r - petal, w * 1.2) * inside;
  ln += line(r - (0.3 - 0.1 * c), w) * inside * 0.7;
  ln += line(r - 0.1, w) * 0.7;
  fl = inside * mix(0.22, 1.0, smoothstep(petal + 0.06, petal - 0.06, r)) * (0.78 + 0.22 * c);
}

void pattern(vec3 p, float w, out float ln, out float fl) {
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
  float l1, a1, l2, a2;
  flower(acos(clamp(b1, -1.0, 1.0)) / 0.43, phi, 5.0, w / 0.43 * 0.4, l1, a1);
  flower(acos(clamp(bf, -1.0, 1.0)) / 0.34, phf, 6.0, w / 0.34 * 0.4, l2, a2);
  ln = max(l1, l2);
  fl = max(a1, a2);
}

void main() {
  vec3 N = normalize(vN);
  vec3 rd = normalize(vP - uCam);
  float facing = max(0.0, dot(N, -rd));
  float ln, fl;
  pattern(normalize(vDir), 0.055, ln, fl);
  float wrap = 0.6 + 0.4 * max(0.0, dot(N, normalize(vec3(0.3, 0.8, 0.5))));
  vec3 col = uFill * (0.08 + fl) * uGlow * wrap + uLine * ln * 0.8 * uGlow;
  // where it bulges, the rise is drawn in rings, like a map of hills
  float k = vH * 16.0;
  float cl = abs(fract(k) - 0.5) / max(fwidth(k), 1e-3);
  col += uLine * 0.3 * (1.0 - smoothstep(0.0, 1.3, cl)) * smoothstep(0.015, 0.06, abs(vH));
  col += uRim * pow(1.0 - facing, 2.5) * smoothstep(0.0, 0.12, facing) * 0.8;
  // the light in the middle, seen through the jelly, beating
  float along = -dot(uCam, rd);
  float miss = length(uCam + rd * along);
  col += uCore * exp(-miss * miss * 5.0 / (uR0 * uR0)) * (0.16 + 0.12 * uHeart + 0.08 * uGlow);
  o = vec4(col, 1.0);
}`;

/** The membrane: see-through, lit at its edges, with rings round each lobe. */
const SKIN_FS = `#version 300 es
precision highp float;
in vec3 vDir;
in vec3 vN;
in vec3 vP;
in float vH;
in float vTh;
out vec4 o;
uniform vec3 uCam, uCol, uTip;
uniform float uGain, uShardGain;
void main() {
  vec3 N = normalize(vN);
  vec3 rd = normalize(vP - uCam);
  float facing = abs(dot(N, -rd));
  float rim = pow(1.0 - facing, 2.2);
  float k = vH * 11.0;
  float cl = abs(fract(k) - 0.5) / max(fwidth(k), 1e-3);
  float ring = (1.0 - smoothstep(0.0, 1.4, cl)) * smoothstep(0.01, 0.05, vH);
  vec3 c = mix(uCol, uTip, smoothstep(0.02, 0.25, vH));
  float i = rim * 0.6 + ring * (0.25 + 0.55 * rim) + 0.025;
  // On a shard the soft rings give way to glass: hard bright edges, a lit face, a white-hot tip.
  float on = smoothstep(0.03, 0.12, vTh);
  float edge = pow(1.0 - facing, 5.0);
  float tip = smoothstep(0.35, 1.4, vTh);
  // dark glass: what you see of a shard is its edges and its tip, not its face
  float glass = 0.025 + 0.1 * facing * facing + 1.4 * edge;
  vec3 shardCol = mix(uTip, vec3(1.0), 0.5 * tip) * (glass + 0.5 * tip) * uShardGain;
  o = vec4(mix(c * i, shardCol, on) * uGain, 1.0);
}`;

/** A ring of the walls, drawn as a ribbon facing the camera: wider when near, soft at the edges. */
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
uniform mat3 uRot;
uniform vec3 uCol[${LAYERS}];
uniform float uGain[${LAYERS}];
uniform float uGrow[${LAYERS}];
uniform float uSwell[${LAYERS}];
uniform vec2 uRes;
uniform float uPerPx;
out vec3 vCol;
out vec2 vUv;
out float vDots;
void main() {
  int layer = int(aMeta.x + 0.5);
  float swell = 1.0 + uSwell[layer];
  vec4 ca = uVP * vec4(uRot * ((aA + aDirA * uGrow[layer]) * swell), 1.0);
  vec4 cb = uVP * vec4(uRot * ((aB + aDirB * uGrow[layer]) * swell), 1.0);
  // Keep what is in front of the camera; cut the rest off at the lens.
  float near = 0.06;
  if (ca.w < near && cb.w < near) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  if (ca.w < near) ca = mix(ca, cb, (near - ca.w) / (cb.w - ca.w));
  if (cb.w < near) cb = mix(cb, ca, (near - cb.w) / (ca.w - cb.w));
  vec2 along = (cb.xy / cb.w - ca.xy / ca.w) * uRes;
  float l = length(along);
  along = l > 1e-4 ? along / l : vec2(1.0, 0.0);
  vec4 c = mix(ca, cb, aCorner.x);
  float px = clamp(0.013 * aMeta.w / (c.w * uPerPx), 1.2, 16.0);
  // a little longer than the piece itself, so neighbours overlap and the ring is unbroken
  vec2 ext = along * (aCorner.x * 2.0 - 1.0) * px * 0.5 / uRes * 2.0;
  vec2 off = vec2(-along.y, along.x) * aCorner.y * px / uRes * 2.0;
  gl_Position = vec4(c.xy + (off + ext) * c.w, c.z, c.w);
  float fade = clamp(4.2 / (c.w + 1.2), 0.25, 1.3) * smoothstep(0.25, 1.5, c.w);
  vCol = uCol[layer] * uGain[layer] * fade;
  vUv = vec2(aMove.y + aCorner.x * aMove.z, aCorner.y);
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
  float y2 = vUv.y * vUv.y;
  float i = exp(-y2 * 3.0) * 0.28 + exp(-y2 * 9.0) * 0.6;
  if (vDots > 0.5) {
    // a soft tube with round beads of light drifting along it
    float bead = pow(0.5 + 0.5 * cos(vUv.x * vDots * 6.2832 - uRun), 2.0);
    i = exp(-y2 * 3.0) * 0.18 + exp(-y2 * 12.0) * 0.32 + exp(-y2 * 5.0) * bead * 0.95;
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
uniform float uPerPx, uPuff, uLight, uTime, uDrift;
out vec3 vCol;
out float vKind;
out float vSeed;
void main() {
  // each bubble drifts slowly outward and comes round again
  float r = length(aPos);
  float r2 = 1.8 + mod(r - 1.8 + uDrift * (0.4 + aMeta.z), 6.0);
  vec4 c = uVP * vec4(uRot * (aPos / r * r2), 1.0);
  gl_Position = c;
  float glint = 0.85 + 0.15 * sin(uTime * (0.4 + 0.5 * aMeta.z) + aMeta.z * 40.0);
  gl_PointSize = clamp(0.09 * aMeta.w * (1.0 + 0.6 * uPuff) / (max(c.w, 0.05) * uPerPx), 2.0, 40.0);
  vCol = uCol[int(aMeta.y + 0.5)] * uLight * glint * clamp(4.5 / (c.w + 1.0), 0.25, 1.3) * smoothstep(0.2, 1.2, c.w);
  vKind = aMeta.x;
  vSeed = aMeta.z;
}`;

const POINT_FS = `#version 300 es
precision highp float;
in vec3 vCol;
in float vKind;
in float vSeed;
uniform float uSharp;
out vec4 o;
// A four-pointed star: two thin diamonds crossed, sharp at every tip.
float star(vec2 p) {
  vec2 a = abs(p);
  float v = max(0.0, 1.0 - a.x / max(0.16 * (1.0 - a.y), 1e-3));
  float h = max(0.0, 1.0 - a.y / max(0.16 * (1.0 - a.x), 1e-3));
  return clamp(max(v, h) * 1.2, 0.0, 1.0) * step(a.y, 1.0) * step(a.x, 1.0);
}
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = length(p);
  float i;
  if (vKind < 0.5) {
    // a bubble: a soft ring, a little filled
    float d = (r - 0.62) / 0.2;
    i = exp(-d * d) + 0.12 * smoothstep(0.7, 0.3, r);
  } else if (vKind < 1.5) {
    // a soft disc
    i = 0.8 * smoothstep(0.85, 0.2, r);
  } else if (vKind < 2.5) {
    // two blobs, budding
    vec2 a = p - vec2(-0.25, 0.1), b = p - vec2(0.3, -0.12);
    i = exp(-dot(a, a) * 7.0) + 0.75 * exp(-dot(b, b) * 11.0);
  } else {
    // a small round dot
    i = exp(-r * r * 6.0);
  }
  i *= smoothstep(1.0, 0.85, r);
  // the small dots are always stars; the rest turn into stars when something sharp plays
  float turnTo = vKind > 2.5 ? 1.0 : smoothstep(vSeed * 0.7, vSeed * 0.7 + 0.3, uSharp);
  float twinkle = 0.8 + 0.2 * sin(vSeed * 60.0);
  vec2 q = mat2(0.7071, 0.7071, -0.7071, 0.7071) * p;
  float s = mix(star(p), star(q), step(0.5, fract(vSeed * 7.0)));
  i = mix(i, s * twinkle * 1.1, turnTo);
  o = vec4(vCol * i, 1.0);
}`;

/**
 * This frame, or the last one faded and drifted outward, whichever is brighter: that
 * leaves the trails. Brightening is held to a few steps a frame, so a surge of light takes
 * a few frames to arrive and can never be a flash.
 */
const LINGER_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uNow, uBefore;
uniform vec2 uCentre;
uniform float uKeep, uPush, uAspect, uCap;
void main() {
  vec3 now = texture(uNow, vUv).rgb;
  vec3 prev = texture(uBefore, vUv).rgb;
  vec3 cur = now - max(now - prev - uCap * (0.5 + prev), 0.0);
  vec2 c = vUv - uCentre;
  c.x *= uAspect;
  c *= uPush;
  c.x /= uAspect;
  vec2 uv = c + uCentre;
  vec3 pushed = texture(uBefore, uv).rgb * step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  o = vec4(max(cur, pushed * uKeep), 1.0);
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

/** The last step: glow, a short soft bleed from the centre, a faint prism fringe, the eye's limits. */
const FINISH_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uTex, uGlow1, uGlow2, uGlow3;
uniform vec2 uCentre;
uniform float uFringe, uStreak, uExposure, uTime;
void main() {
  vec2 c = vUv - uCentre;
  float edge = dot(c, c);
  vec2 f = c * (0.003 + edge * 0.02) * uFringe;
  vec3 col = vec3(texture(uTex, vUv - f).r, texture(uTex, vUv).g, texture(uTex, vUv + f).b);
  vec3 glow = texture(uGlow1, vUv).rgb * 0.3 + texture(uGlow2, vUv).rgb * 0.22 + texture(uGlow3, vUv).rgb * 0.16;
  glow = max(glow - 0.02, 0.0);
  vec3 streak = vec3(0.0);
  for (int i = 0; i < 8; i++) streak += texture(uGlow2, vUv - c * (float(i) / 8.0) * 0.25).rgb;
  col += glow + streak / 8.0 * uStreak;
  col *= uExposure;
  float top = max(col.r, max(col.g, col.b)) + 1e-4;
  col = col * ((1.0 - exp(-top)) / top);
  col *= 1.0 - edge * 0.5;
  col += (fract(sin(dot(vUv + fract(uTime * 0.25), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.008;
  o = vec4(col, 1.0);
}`;

interface Target {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
  w: number;
  h: number;
}

type Uniforms = Record<string, WebGLUniformLocation | null>;

/** A spring that wobbles like jelly: about four times a second, settling in a third of one. */
class Spring {
  x = 0;
  v = 0;
  step(target: number, dt: number, still: boolean): void {
    const w = TAU * 4;
    const damp = still ? 1 : 0.5;
    const n = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (-w * w * (this.x - target) - 2 * damp * w * this.v) * h;
      this.x += this.v * h;
    }
  }
}

/** The kit, as eight groups of drum, each with its own part of the picture. */
const G = { kick: 0, snare: 1, hat: 2, tom1: 3, tom2: 4, floor: 5, crash: 6, ride: 7 } as const;
const GROUPS = 8;
const GROUP_OF: Record<Voice, number> = {
  kick: G.kick,
  snare: G.snare,
  rim: G.snare,
  hatC: G.hat,
  hatO: G.hat,
  hatPedal: G.hat,
  tom1: G.tom1,
  tom2: G.tom2,
  floor: G.floor,
  crashL: G.crash,
  crashR: G.crash,
  ride: G.ride,
  rideBell: G.ride,
};
/** How fast each group's note dies away, per second. */
const FALL = [5.2, 4.4, 9, 3.6, 3.6, 3.6, 0.9, 2.4];
/** How many waves of the sound's own outline fit round the cell, for a note heard but not sounded. */
const CYCLES = [1.2, 4.5, 7, 2.6, 2.2, 1.8, 6, 5];

export class Deep implements Lights {
  still = false;
  level = 0;
  neon = true;

  private gl: WebGL2RenderingContext;
  private solid = icosahedron();
  private prog: Record<string, { p: WebGLProgram; u: Uniforms }> = {};
  private meshVao!: WebGLVertexArrayObject;
  private lineVao!: WebGLVertexArrayObject;
  private pointVao!: WebGLVertexArrayObject;
  private blankVao!: WebGLVertexArrayObject;
  private meshCount = 0;
  private lineCount = 0;
  private pointCount = 0;
  private ax6: number[];
  private ax10: number[];
  private ax15: number[];
  private cal: [number, number, number, number];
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
  private born = 0;

  // each group: the note as struck (falls away), its shape (follows the note up at once), its last sound
  private note = new Float32Array(GROUPS);
  private shape = new Float32Array(GROUPS);
  private voiceOf: Voice[] = ['kick', 'snare', 'hatC', 'tom1', 'tom2', 'floor', 'crashL', 'ride'];
  private hatOpen = false;
  // light: slow to rise and slower to fall, and never far
  private lumBody = 0;
  private lumSkin = 0;
  private lumTom = [0, 0, 0];
  private lumBubbles = 0;
  private lumSky = 0;
  // jelly
  private swell = new Spring();
  private squash = new Spring();
  private bloom = new Spring();
  private swellLag = 0;
  // the sharp part: spikes (snare, crash) and needles (hi-hat), and how wide the spikes are
  private spike = 0;
  private spikeW = 0.12;
  private needle = 0;
  // how much of the spikes' light has been let in yet: it follows them, a little behind
  private spikeLit = 0;
  private needleLit = 0;
  // the crown snaps round a notch on each sharp hit
  private twist = 0;
  private twistTo = 0;
  private sharp = 0;
  // how puffed up the drifting dots are: quick to swell, never in a single frame
  private puff = 0;
  // the sound
  private outEar = new Bands();
  private micEar = new Bands();
  private heardOut: Heard | null = null;
  private heardMic: Heard | null = null;
  private band = new Float32Array(BANDS);
  // Scratch for draw(): made once, cleared and refilled every frame.
  private readonly mVP = new Float32Array(16);
  private readonly mModes = new Float32Array(8);
  private readonly mSkin = new Float32Array(8);
  private readonly mGain = new Float32Array(LAYERS);
  private readonly mGrow = new Float32Array(LAYERS);
  private readonly mSwell = new Float32Array(LAYERS);
  private wave = new Float32Array(WAVE);
  // life
  private breathPh = 0;
  private heartPh = 0;
  private heart = 0;
  private dubAt = -1;
  private dubSize = 0;
  private beatAt = -99;
  private beatEvery = 0.75;
  private beatN = 0;
  private ripples: { age: number; amp: number; col: 'ripple' | 'tide' }[] = [];
  private rippledAt = -1;
  // where everything has turned to
  private time = 0;
  /** How played it has been lately, 0..1. Rises over half a second, settles over a few. */
  private awake = 0;
  /** A clock that runs only as fast as it is awake: for everything that drifts. */
  private clock = 0;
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

  /** The deep visualiser, or null where there is no WebGL 2 to draw it with. */
  /** Called if the browser takes the graphics context away: nothing more can be drawn here. */
  onLost: (() => void) | null = null;
  private lost = false;

  static make(canvas: HTMLCanvasElement): Deep | null {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    try {
      return new Deep(canvas, gl);
    } catch (e) {
      console.warn('The deep visualiser could not start; using the flat one.', e);
      return null;
    }
  }

  private constructor(
    private readonly canvas: HTMLCanvasElement,
    gl: WebGL2RenderingContext,
  ) {
    this.gl = gl;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
      this.onLost?.();
    });
    this.hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    this.prog.sky = this.program(SCREEN_VS, SKY_FS);
    this.prog.body = this.program(MESH_VS, BODY_FS);
    this.prog.skin = this.program(MESH_VS, SKIN_FS);
    this.prog.line = this.program(LINE_VS, LINE_FS);
    this.prog.point = this.program(POINT_VS, POINT_FS);
    this.prog.linger = this.program(SCREEN_VS, LINGER_FS);
    this.prog.blur = this.program(SCREEN_VS, BLUR_FS);
    this.prog.finish = this.program(SCREEN_VS, FINISH_FS);
    this.blankVao = gl.createVertexArray() as WebGLVertexArrayObject;

    // the lobes, measured once over the sphere so that each kind is zero on average and one at its peak
    const s = this.solid;
    const a6 = halve(s.V);
    const a10 = halve(s.F);
    this.ax6 = a6.flat();
    this.ax10 = a10.flat();
    const mids: V3[] = [];
    for (let i = 0; i < 12; i++)
      for (let j = i + 1; j < 12; j++) if (Math.abs(dot(s.V[i], s.V[j]) - 1 / Math.sqrt(5)) < 0.01) mids.push(norm(add(s.V[i], s.V[j])));
    this.ax15 = halve(mids).flat();
    const sphere = icosphere(s, 5);
    const raw = (d: V3): [number, number] => [a6.reduce((t, a) => t + dot(d, a) ** 6, 0), a10.reduce((t, a) => t + dot(d, a) ** 12, 0)];
    let [m6, m10, top6, top10] = [0, 0, 0, 0];
    const n = sphere.pos.length / 3;
    for (let i = 0; i < n; i++) {
      const [x, y] = raw([sphere.pos[i * 3], sphere.pos[i * 3 + 1], sphere.pos[i * 3 + 2]]);
      m6 += x / n;
      m10 += y / n;
      top6 = Math.max(top6, x);
      top10 = Math.max(top10, y);
    }
    this.cal = [m6, 1 / (top6 - m6), m10, 1 / (top10 - m10)];

    this.meshVao = gl.createVertexArray() as WebGLVertexArrayObject;
    gl.bindVertexArray(this.meshVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, sphere.pos, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sphere.idx, gl.STATIC_DRAW);
    this.meshCount = sphere.idx.length;

    // rings: one ribbon of four corners, drawn once for every piece
    const walls = buildWalls(s);
    this.lineCount = walls.length / LINE;
    this.lineVao = gl.createVertexArray() as WebGLVertexArrayObject;
    gl.bindVertexArray(this.lineVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 0, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, walls, gl.STATIC_DRAW);
    [3, 3, 3, 3, 4, 3].reduce((at, k, i) => {
      gl.enableVertexAttribArray(i + 1);
      gl.vertexAttribPointer(i + 1, k, gl.FLOAT, false, LINE * 4, at * 4);
      gl.vertexAttribDivisor(i + 1, 1);
      return at + k;
    }, 0);

    const bubbles = buildBubbles(symmetries(s));
    this.pointCount = bubbles.length / 7;
    this.pointVao = gl.createVertexArray() as WebGLVertexArrayObject;
    gl.bindVertexArray(this.pointVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, bubbles, gl.STATIC_DRAW);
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
    let e = 0;
    for (const v of this.note) e += v;
    return e;
  }

  /** For tests: what it is doing, in numbers. */
  get debug(): { bands: number[]; swell: number; awake: number; scale: number; heart: number } {
    return { bands: Array.from(this.band), swell: this.swell.x, awake: this.awake, scale: this.scale, heart: this.heart };
  }

  hear(out: Heard | null, mic: Heard | null): void {
    this.heardOut = out;
    this.heardMic = mic;
  }

  hit(voice: Voice, vel: number): void {
    const v = 0.45 + 0.55 * clamp(vel, 0, 1);
    const g = GROUP_OF[voice];
    this.note[g] = Math.max(this.note[g], g === G.ride ? v * 0.8 : v);
    this.voiceOf[g] = voice;
    if (g === G.hat) this.hatOpen = voice === 'hatO';
    // A shove as well as a target, so the jelly is already moving on the next frame.
    if (g === G.kick) {
      this.swell.v += 2 * v;
      this.squash.v -= 1.4 * v;
      this.ripple(v * 0.35, 'ripple');
    } else if (g === G.snare) {
      this.bloom.v += (voice === 'rim' ? 0.6 : 1.2) * v;
      // a smaller, slower snap while long spikes are out, so they never sweep the screen
      if (!this.still) this.twistTo += ((voice === 'rim' ? 0.06 : 0.16) * v) / (1 + 3 * this.note[G.crash]);
    } else if (g >= G.tom1 && g <= G.floor) {
      this.swell.v += 0.5 * v;
    } else if (g === G.crash) {
      this.plunge = Math.max(this.plunge, v);
      this.ripple(v * 0.3, 'tide');
    }
  }

  private ripple(amp: number, col: 'ripple' | 'tide'): void {
    // one at a time: a drum roll is one wide ring, not a stack of them
    if (this.time - this.rippledAt < 0.3) return;
    this.rippledAt = this.time;
    this.ripples.push({ age: 0, amp, col });
    if (this.ripples.length > 4) this.ripples.shift();
  }

  /** Each beat of the metronome is a heartbeat. Every fourth bar the camera moves a stage. */
  beat(first: boolean): void {
    const now = this.time;
    const gap = now - this.beatAt;
    if (gap > 0.2 && gap < 2.5) this.beatEvery += (gap - this.beatEvery) * 0.3;
    this.beatAt = now;
    this.beatN++;
    // fast tempos beat on every other click, as a heart would
    if (this.beatEvery >= 0.45 || this.beatN % 2 === 1) this.lub(first ? 1.4 : 1);
    if (!first) return;
    this.bars++;
    if (this.bars % 4 === 0) this.stage = (this.stage + 1) % 4;
  }

  private lub(size: number): void {
    if (this.still) return;
    this.heart = Math.max(this.heart, size);
    this.swell.v += 0.45 * size;
    this.dubAt = this.time + Math.min(0.3, 0.36 * this.beatEvery);
    this.dubSize = 0.6 * size;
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
    this.dt = dt;
    this.time += dt;
    const n = this.note;
    const sh = this.shape;
    for (let g = 0; g < GROUPS; g++) {
      const rate = g === G.hat && this.hatOpen ? 2.6 : FALL[g];
      n[g] = n[g] > 0.003 ? n[g] * Math.exp(-dt * rate) : 0;
      // shape follows the note up within a frame or two, and down with it
      sh[g] = n[g] > sh[g] ? sh[g] + (n[g] - sh[g]) * ease(dt, 0.016) : n[g];
    }
    // Light follows slowly, rising over a tenth of a second and falling over half of one.
    const glowTo = (v: number, to: number): number => v + (to - v) * ease(dt, to > v ? 0.12 : 0.45);
    this.lumBody = glowTo(this.lumBody, Math.max(n[G.kick], 0.6 * n[G.ride]));
    this.lumSkin = glowTo(this.lumSkin, n[G.snare]);
    this.lumTom = this.lumTom.map((l, i) => glowTo(l, n[G.tom1 + i]));
    this.lumBubbles = glowTo(this.lumBubbles, n[G.hat]);
    this.lumSky = glowTo(this.lumSky, Math.max(n[G.crash], 0.5 * n[G.ride]));

    // The sound: whatever the kit and the microphone give, and for a note with no sound of
    // its own, the shape that drum would have had. The larger of the two, never the sum.
    this.outEar.feed(this.heardOut, dt);
    this.micEar.feed(this.heardMic, dt, true);
    const flowing = this.outEar.flowing || this.micEar.flowing;
    for (let k = 0; k < BANDS; k++) {
      let synth = 0;
      for (let g = 0; g < GROUPS; g++) synth = Math.max(synth, n[g] * VOICE_BANDS[this.voiceOf[g]][k]);
      const heard = Math.max(this.outEar.v[k], this.micEar.v[k]);
      this.band[k] = Math.max(heard, synth * (flowing ? 0.6 : 1));
    }
    const src = this.micEar.flowing ? this.micEar.wave : this.outEar.wave;
    for (let i = 0; i < WAVE; i++) {
      let w = src[i];
      for (let g = 0; g < GROUPS; g++) w += 0.5 * sh[g] * Math.sin(((i / (WAVE - 1)) * CYCLES[g] + this.time * 0.7) * Math.PI);
      this.wave[i] = clamp(w, -1, 1);
    }

    // Jelly: the low bands swell and squash the cell, the middle blooms the membrane.
    const b = this.band;
    const avg = (i: number, j: number): number => {
      let t = 0;
      for (let k = i; k <= j; k++) t += b[k];
      return t / (j - i + 1);
    };
    this.swell.step(0.1 * Math.max(b[0], b[1]) + 0.03 * b[2], dt, this.still);
    this.squash.step(0.1 * b[1] - 0.06 * b[0], dt, this.still);
    this.bloom.step(0.5 * avg(4, 8), dt, this.still);
    this.swellLag += (this.swell.x - this.swellLag) * ease(dt, 0.06);

    // Spikes shoot out in a twentieth of a second, fast enough to read as a crack, slow
    // enough that the light they catch does not flash, and melt back as the note dies.
    // a crash rings for seconds: its lances stay out while it rings and draw back slowly
    const crash = sh[G.crash];
    const toms = Math.max(sh[G.tom1], sh[G.tom2], sh[G.floor]);
    const crown = this.still ? 0 : 0.16 + 0.04 * this.breath(0.15);
    const spikeTo = crown + (this.voiceOf[G.snare] === 'rim' ? 0.7 : 2) * sh[G.snare] + 1.5 * crash + 0.8 * toms;
    const needleTo = 0.9 * sh[G.hat] * (this.hatOpen ? 1.4 : 1) + 0.35 * sh[G.ride] + 0.2 * avg(9, 11);
    const crashShare = Math.min(1, (1.5 * crash) / Math.max(spikeTo, 1e-3));
    // Spikes shoot out in a few hundredths of a second; their light follows a little behind,
    // so the shape cracks out at once and the brightness never jumps.
    this.spike += (spikeTo - this.spike) * ease(dt, spikeTo > this.spike ? 0.025 + 0.035 * crashShare : 0.06);
    this.needle += (needleTo - this.needle) * ease(dt, needleTo > this.needle ? 0.025 : 0.05);
    this.spikeLit += (this.spike - this.spikeLit) * ease(dt, this.spike > this.spikeLit ? 0.1 + 0.25 * crashShare : 0.4);
    this.needleLit += (this.needle - this.needleLit) * ease(dt, this.needle > this.needleLit ? 0.08 : 0.3);
    this.spikeW = 0.13 + 0.04 * crashShare;
    this.twist += (this.twistTo - this.twist) * ease(dt, 0.035 + 0.05 * Math.min(1, this.spike / 1.5));
    // the drifting dots turn to stars when something sharp is played
    const sharpTo = clamp(1.3 * sh[G.hat] + 0.8 * sh[G.snare] + 1.5 * crash + 0.5 * sh[G.ride], 0, 1);
    this.sharp += (sharpTo - this.sharp) * ease(dt, sharpTo > this.sharp ? 0.08 : 0.3);
    const puffTo = Math.max(sh[G.hat], 0.6 * avg(9, 11), 0.6 * this.sharp);
    this.puff += (puffTo - this.puff) * ease(dt, puffTo > this.puff ? 0.07 : 0.2);

    // Awake when played, and for a few seconds after. Asleep it barely turns.
    const played = clamp(this.energy, 0, 1);
    this.awake += (played - this.awake) * ease(dt, played > this.awake ? 0.6 : 2.5);
    const go = this.still ? 0 : 0.05 + 0.95 * this.awake;
    this.clock += dt * go;

    // Breath: in for two fifths, out for three, slower at rest.
    this.breathPh += dt / (5.2 - 2 * this.awake);
    // Heartbeat: its own when the metronome is not running, the metronome's when it is.
    this.heart *= Math.exp(-dt / 0.18);
    if (this.dubAt >= 0 && this.time >= this.dubAt) {
      this.heart = Math.max(this.heart, this.dubSize);
      if (!this.still) this.swell.v += 0.45 * this.dubSize;
      this.dubAt = -1;
    }
    if (this.time - this.beatAt > 2.2 * this.beatEvery) {
      const before = this.heartPh;
      this.heartPh += dt / (60 / (54 + 30 * this.awake));
      if (Math.floor(this.heartPh) > Math.floor(before)) this.lub(0.8);
    }

    for (const r of this.ripples) r.age += dt;
    this.ripples = this.ripples.filter((r) => r.age < 3);
    this.plunge = this.plunge > 0.003 ? this.plunge * Math.exp(-dt * 0.55) : 0;
    this.orbit += dt * (0.11 * go + 0.12 * this.lumSky);
    this.tumble = [
      this.tumble[0] + dt * (0.19 * go + 0.9 * sh[G.kick]),
      this.tumble[1] + dt * (0.13 * go + 0.4 * sh[G.snare]),
      this.tumble[2] + dt * 0.07 * go,
    ];
    this.drift += dt * (0.1 * go + 2.4 * sh[G.hat] + 0.8 * this.lumSky);
    this.run += dt * (1.6 * go + 14 * Math.max(sh[G.tom1], sh[G.tom2], sh[G.floor]) + 6 * sh[G.ride]);
    // Out beyond the walls, in among them, and close to the membrane: the camera moves a
    // stage every four bars, and a crash draws it gently in.
    const stages = [5.1, 4.2, 3.6, 4.2];
    const want = stages[this.stage] + 0.3 * Math.sin(this.clock * 0.21) - 0.7 * this.plunge;
    this.dist += (Math.max(2.5, want) - this.dist) * ease(dt, 0.9);
    // Fewer pixels if frames come slowly, never more again; the first second does not count.
    if (this.time - this.born > 1) {
      this.slow = dt > 1 / 38 ? this.slow + dt : Math.max(0, this.slow - dt * 0.5);
      if (this.slow > 1.2 && this.scale > 0.5) {
        this.scale *= 0.82;
        this.slow = 0;
      }
    }
  }

  /** A breath, -1 (out) to 1 (in), `lag` turns behind. */
  private breath(lag = 0): number {
    const x = (((this.breathPh - lag) % 1) + 1) % 1;
    const y = x < 0.4 ? x / 0.4 : 1 - (x - 0.4) / 0.6;
    const s = y * y * (3 - 2 * y);
    return (s * 2 - 1) * (this.still ? 0.4 : 1);
  }

  // ── drawing ───────────────────────────────────────────────────────────────

  draw(_ctx: CanvasRenderingContext2D, w: number, h: number, dpr = 1): void {
    if (this.lost) return;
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
    const shift: [number, number] = [(x0 + x1) / w - 1, 1 - (y0 + y1) / h];
    const centre: [number, number] = [0.5 + shift[0] / 2, 0.5 + shift[1] / 2];
    const b = this.band;
    const sh = this.shape;
    const avg = (i: number, j: number): number => {
      let t = 0;
      for (let q = i; q <= j; q++) t += b[q];
      return t / (j - i + 1);
    };

    // The lens: the box's shorter side sees a fixed angle, wider when the camera is close.
    const half = Math.min(x1 - x0, y1 - y0) / 2;
    const closeness = clamp((5.1 - this.dist) / 2.6, 0, 1);
    const perPx = (Math.tan(0.4 + 0.3 * closeness) * (1 - 0.05 * sh[G.kick])) / (half * k);
    const tan: [number, number] = [perPx * W * 0.5, perPx * H * 0.5];

    // The camera: on a slow orbit, looking at the middle.
    const lift = 0.42 * Math.sin(this.orbit * 0.63);
    const eye: V3 = mul([Math.cos(this.orbit) * Math.cos(lift), Math.sin(lift), Math.sin(this.orbit) * Math.cos(lift)], this.dist);
    const fwd = norm(mul(eye, -1));
    const right = norm(cross(fwd, [0, 1, 0]));
    const up = cross(right, fwd);
    const near = 0.05;
    const far = 60;
    const P = [
      1 / tan[0],
      0,
      0,
      0,
      0,
      1 / tan[1],
      0,
      0,
      -shift[0],
      -shift[1],
      (far + near) / (near - far),
      -1,
      0,
      0,
      (2 * far * near) / (near - far),
      0,
    ];
    const V = [
      right[0],
      up[0],
      -fwd[0],
      0,
      right[1],
      up[1],
      -fwd[1],
      0,
      right[2],
      up[2],
      -fwd[2],
      0,
      -dot(right, eye),
      -dot(up, eye),
      dot(fwd, eye),
      1,
    ];
    const VP = this.mVP;
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < 4; r++)
        VP[c * 4 + r] = P[r] * V[c * 4] + P[4 + r] * V[c * 4 + 1] + P[8 + r] * V[c * 4 + 2] + P[12 + r] * V[c * 4 + 3];

    const body = mulM(mulM(turn([0, 0, 1], this.tumble[2]), turn([1, 0, 0], this.tumble[0])), turn([0, 1, 0], this.tumble[1]));
    const wall = mulM(turn([0, 1, 0], -this.clock * 0.045), turn([1, 0, 0], 0.5));
    const field = mulM(turn([1, 0, 0], this.clock * 0.02), turn([0, 0, 1], this.drift * 0.05));
    const breath = this.breath();
    const bodyR = BODY * (1 + 0.025 * (1 + 0.6 * this.awake) * breath + this.swell.x);

    // 1. the scene
    const scene = this.scene as Target;
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fbo);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 1);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);

    let u = this.use('sky');
    gl.bindVertexArray(this.blankVao);
    gl.uniform3fv(u.uCam, eye);
    gl.uniform3fv(u.uRight, right);
    gl.uniform3fv(u.uUp, up);
    gl.uniform3fv(u.uFwd, fwd);
    gl.uniform2fv(u.uTan, tan);
    gl.uniform2fv(u.uShift, shift);
    gl.uniform1f(u.uR, bodyR);
    gl.uniform1f(u.uHalo, 0.2 + 0.08 * this.lumBody + 0.04 * this.heart);
    gl.uniform1f(u.uTide, 0.04 * this.awake + 0.14 * this.lumSky);
    gl.uniform1f(u.uTime, this.clock);
    gl.uniform3fv(u.uHaloCol, look.halo);
    gl.uniform3fv(u.uTideCol, look.tide);
    gl.uniform3fv(u.uSky0, look.sky[0]);
    gl.uniform3fv(u.uSky1, look.sky[1]);
    const rips = [0, 1, 2, 3].map((i) => this.ripples[i]);
    gl.uniform4fv(
      u.uRipR,
      rips.map((r) => (r ? BODY + r.age * 2.2 : -9)),
    );
    gl.uniform4fv(
      u.uRipA,
      rips.map((r) => (r ? r.amp * Math.sin(Math.min(1, r.age * 4) * Math.PI * 0.5) * Math.exp(-r.age * 1.1) : 0)),
    );
    gl.uniform3fv(
      u['uRipCol[0]'],
      rips.flatMap((r) => (r?.col === 'tide' ? look.tide : look.ripple)),
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // the cell: solid, so it hides what is behind it
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.bindVertexArray(this.meshVao);
    const modes = this.mModes.fill(0);
    modes[0] = bodyR / BODY - 1;
    modes[1] = this.squash.x;
    modes[2] = 0.1 * b[2];
    modes[3] = 0.09 * b[3];
    modes[4] = 0.03 + 0.07 * avg(4, 5);
    modes[5] = 0.02 + 0.05 * avg(6, 7);
    modes[6] = 0.05;
    u = this.use('body');
    this.shapeUniforms(u, VP, body, modes, BODY, 0.006 * Math.max(b[8], b[9], b[10], b[11]));
    gl.uniform3fv(u.uCam, eye);
    gl.uniform3fv(u['uV[0]'], this.solid.V.flat());
    gl.uniform3fv(u['uF[0]'], this.solid.F.flat());
    gl.uniform1f(u.uGlow, (0.7 + 0.08 * this.awake) * (1 + 0.25 * this.lumBody));
    gl.uniform1f(u.uHeart, this.heart);
    gl.uniform1f(u.uPetal, sh[G.kick]);
    gl.uniform3fv(u.uFill, look.fill);
    gl.uniform3fv(u.uLine, look.line);
    gl.uniform3fv(u.uRim, look.rim);
    gl.uniform3fv(u.uCore, look.core);
    gl.drawElements(gl.TRIANGLES, this.meshCount, gl.UNSIGNED_SHORT, 0);

    // everything else is light added to light, hidden where the cell is in the way
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    // the membrane, and its spikes: the snare's, the crash's longer ones, the hi-hat's needles
    const inflate = Math.max(0, this.bloom.x);
    const { spike, needle } = this;
    const thorn = [spike, this.spikeW, needle, 0.075];
    const crownRot = mulM(body, turn([0, 1, 0], this.twist));
    const skin = this.mSkin.fill(0);
    skin[0] = 0.6 * this.swellLag + 0.04 * this.breath(0.1) * (this.still ? 0.4 : 1);
    skin[2] = 0.14 * b[2];
    skin[3] = 0.14 * b[3];
    skin[4] = 0.07 + 0.22 * avg(4, 5) + 0.2 * inflate + 0.015 * this.breath(0.1);
    skin[5] = 0.06 + 0.26 * avg(6, 8) + 0.25 * inflate;
    skin[6] = 0.08;
    u = this.use('skin');
    // a tip may come six tenths of the way to the camera, and no nearer
    const thornMax = Math.max(0.3, (0.6 * this.dist) / (SKIN * (1 + Math.max(0, skin[0]))) - 1);
    this.shapeUniforms(u, VP, crownRot, skin, SKIN, 0.012 * Math.max(b[8], b[9], b[10], b[11]), thorn, thornMax);
    gl.uniform3fv(u.uCam, eye);
    gl.uniform3fv(u.uCol, look.skin);
    gl.uniform3fv(u.uTip, look.skinTip);
    gl.uniform1f(u.uGain, ((0.85 + 0.1 * this.awake) * (1 + 0.25 * this.lumSkin)) / (1 + 0.6 * inflate));
    // The shards' own light: while they shoot out it is held back by how far they have outrun
    // it, and while they draw back it lags the other way, so a shrinking shard glows a little
    // hotter. The round skin around them is left alone. Long shards are a little dimmer.
    const shardOut = spike + needle;
    const shardLit = this.spikeLit + this.needleLit;
    gl.uniform1f(u.uShardGain, clamp(shardOut > 1e-3 ? shardLit / shardOut : 1, 0.3, 1.5) / (1 + 0.3 * spike));
    gl.drawElements(gl.TRIANGLES, this.meshCount, gl.UNSIGNED_SHORT, 0);

    // the walls
    const gain = this.mGain.fill(0);
    const grow = this.mGrow.fill(0);
    const swell = this.mSwell.fill(0);
    const lit = (i: number): number => (0.6 + 0.1 * this.awake) * (1 + 0.25 * this.lumTom[i]);
    gain[L.wallV] = lit(0);
    gain[L.wallF] = lit(1);
    gain[L.outer] = 0.85 * lit(2);
    gain[L.innerV] = 0.5 * lit(0);
    gain[L.innerF] = 0.5 * lit(1);
    grow[L.wallV] = 0.22 * sh[G.tom1] + 0.08 * b[4];
    grow[L.wallF] = 0.22 * sh[G.tom2] + 0.08 * b[3];
    grow[L.outer] = 0.22 * sh[G.floor] + 0.08 * b[2];
    grow[L.innerV] = 0.5 * sh[G.tom1];
    grow[L.innerF] = 0.5 * sh[G.tom2];
    const wallBreath = 0.015 * this.breath(0.19) + 0.03 * this.lumSky;
    for (let i = 0; i < LAYERS; i++) swell[i] = wallBreath;
    u = this.use('line');
    gl.bindVertexArray(this.lineVao);
    gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.uniformMatrix3fv(u.uRot, false, wall);
    gl.uniform3fv(u['uCol[0]'], look.walls.flat());
    gl.uniform1fv(u['uGain[0]'], gain);
    gl.uniform1fv(u['uGrow[0]'], grow);
    gl.uniform1fv(u['uSwell[0]'], swell);
    gl.uniform2f(u.uRes, W, H);
    gl.uniform1f(u.uPerPx, perPx);
    gl.uniform1f(u.uRun, this.run);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.lineCount);

    // the bubbles
    u = this.use('point');
    gl.bindVertexArray(this.pointVao);
    gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.uniformMatrix3fv(u.uRot, false, field);
    gl.uniform3fv(u['uCol[0]'], look.bubbles.flat());
    gl.uniform1f(u.uPerPx, perPx);
    gl.uniform1f(u.uPuff, this.puff);
    gl.uniform1f(u.uSharp, this.still ? 0 : this.sharp);
    gl.uniform1f(u.uLight, (0.75 + 0.1 * this.awake) * (1 + 0.25 * this.lumBubbles));
    gl.uniform1f(u.uTime, this.clock);
    gl.uniform1f(u.uDrift, this.drift);
    gl.drawArrays(gl.POINTS, 0, this.pointCount);

    // 2. let it linger: this frame, or the last one faded and drifted outward
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.blankVao);
    const before = this.linger[this.flip];
    const now = this.linger[1 - this.flip];
    this.flip = 1 - this.flip;
    const dt = this.dt;
    const life = this.still ? 0 : 0.06 + 0.04 * this.awake + 0.12 * this.lumSky * this.lumSky;
    u = this.use('linger');
    this.into(now);
    this.bind(u.uNow, 0, scene.tex);
    this.bind(u.uBefore, 1, before.tex);
    gl.uniform2fv(u.uCentre, centre);
    gl.uniform1f(u.uKeep, life > 0 ? Math.exp(-dt / life) : 0);
    gl.uniform1f(u.uPush, 1 - (0.0015 + 0.003 * this.lumSky) * Math.min(2, dt * 60));
    gl.uniform1f(u.uAspect, W / H);
    gl.uniform1f(u.uCap, 0.3 * Math.min(2, dt * 60));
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
    gl.uniform1f(u.uFringe, Math.min(0.9, 0.35 + 0.5 * this.lumSky));
    gl.uniform1f(u.uStreak, 0.08 + 0.06 * this.awake + 0.1 * this.lumSky);
    gl.uniform1f(u.uExposure, this.hdr ? 1.5 : 1.8);
    gl.uniform1f(u.uTime, this.time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  /** The uniforms the cell and its membrane share: where they are, and how they are pushed. */
  private shapeUniforms(
    u: Uniforms,
    VP: Float32Array,
    rot: M3,
    modes: Float32Array,
    r0: number,
    shiver: number,
    thorn = [0, 0.15, 0, 0.09],
    thornMax = 4,
  ): void {
    const gl = this.gl;
    gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.uniformMatrix3fv(u.uRot, false, rot);
    gl.uniform3fv(u['uAx6[0]'], this.ax6);
    gl.uniform3fv(u['uAx10[0]'], this.ax10);
    gl.uniform3fv(u['uAx15[0]'], this.ax15);
    gl.uniform4fv(u.uThorn, thorn);
    gl.uniform1f(u.uThornMax, thornMax);
    gl.uniform4fv(u.uCal, this.cal);
    gl.uniform1fv(u['uMode[0]'], modes);
    gl.uniform1fv(u['uWave[0]'], this.wave);
    gl.uniform3fv(u.uAxis, [0, 1, 0]);
    gl.uniform1f(u.uR0, r0);
    gl.uniform1f(u.uShiver, shiver);
    gl.uniform1f(u.uClock, this.time);
  }

  /**
   * For tests: how bright what was just drawn is, overall and in a 4×4 grid of tiles,
   * as relative luminance 0..1. Call straight after draw().
   */
  measure(): { mean: number; tiles: number[] } {
    const gl = this.gl;
    const [W, H] = [this.canvas.width, this.canvas.height];
    const px = new Uint8Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const lin = (c: number): number => {
      const x = c / 255;
      return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    };
    const tiles = new Array<number>(16).fill(0);
    const count = new Array<number>(16).fill(0);
    let sum = 0;
    // every fourth pixel each way is plenty
    for (let y = 0; y < H; y += 4) {
      for (let x = 0; x < W; x += 4) {
        const i = (y * W + x) * 4;
        const Y = 0.2126 * lin(px[i]) + 0.7152 * lin(px[i + 1]) + 0.0722 * lin(px[i + 2]);
        const t = Math.min(3, Math.floor((y / H) * 4)) * 4 + Math.min(3, Math.floor((x / W) * 4));
        tiles[t] += Y;
        count[t]++;
        sum += Y;
      }
    }
    return { mean: sum / count.reduce((a, c) => a + c, 0), tiles: tiles.map((t, i) => t / Math.max(1, count[i])) };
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
