// track.js — circuit geometry. A circuit is a closed Catmull-Rom spline through
// the control points in config.js; this file samples it into a centre line with
// tangents, curvature and a corner speed limit per sample, lays out the sector
// gates and the start grid, answers "where is the nearest point of the road"
// for physics and the AI, and scatters the scenery props off the road.

import { rng } from './random.js';

const SAMPLES_PER_SEGMENT = 42;

// One point on a closed Catmull-Rom spline at parameter t in [0, 1).
function splinePoint(points, t) {
  const n = points.length;
  const f = t * n;
  const i = Math.floor(f) % n;
  const u = f - Math.floor(f);
  const p0 = points[(i - 1 + n) % n];
  const p1 = points[i];
  const p2 = points[(i + 1) % n];
  const p3 = points[(i + 2) % n];
  const u2 = u * u;
  const u3 = u2 * u;
  const axis = (a, b, c, d) =>
    0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
  return [axis(p0[0], p1[0], p2[0], p3[0]), axis(p0[1], p1[1], p2[1], p3[1])];
}

// Build everything the race needs from a circuit definition.
export function buildCircuit(def, seed) {
  const total = def.points.length * SAMPLES_PER_SEGMENT;
  const samples = [];
  let length = 0;
  for (let i = 0; i < total; i++) {
    const [x, y] = splinePoint(def.points, i / total);
    if (i > 0) length += Math.hypot(x - samples[i - 1].x, y - samples[i - 1].y);
    samples.push({ x, y, angle: 0, curve: 0, limit: 0, dist: length });
  }
  length += Math.hypot(samples[0].x - samples[total - 1].x, samples[0].y - samples[total - 1].y);

  // Tangents and curvature from the sampled neighbours.
  for (let i = 0; i < total; i++) {
    const prev = samples[(i - 1 + total) % total];
    const next = samples[(i + 1) % total];
    samples[i].angle = Math.atan2(next.y - prev.y, next.x - prev.x);
    const before = samples[(i - 4 + total) % total];
    const after = samples[(i + 4) % total];
    const a1 = Math.atan2(samples[i].y - before.y, samples[i].x - before.x);
    const a2 = Math.atan2(after.y - samples[i].y, after.x - samples[i].x);
    let turn = a2 - a1;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    const span = Math.hypot(after.x - before.x, after.y - before.y) || 1;
    samples[i].curve = Math.abs(turn) / span;
    samples[i].curveSigned = turn / span;
  }

  // Corner speed limits: the speed at which the lateral grip runs out, then
  // smoothed so a limit never drops faster than brakes can answer, in either
  // direction (braking zones reach back, exits reach forward).
  const raw = samples.map((s) => Math.min(330, Math.max(88, Math.sqrt(1150 / Math.max(s.curve, 0.0009)))));
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < total; i++) {
      const ahead = raw[(i + 9) % total];
      if (ahead + 46 < raw[i]) raw[i] = ahead + 46;
      const behind = raw[(i - 9 + total) % total];
      if (behind + 60 < raw[i]) raw[i] = behind + 60;
    }
  }
  samples.forEach((s, i) => { s.limit = raw[i]; });

  // The start line sits at the sample nearest control point 0; the sector
  // gates split the lap into quarters from there.
  let startIndex = 0;
  let best = Infinity;
  samples.forEach((s, i) => {
    const d = Math.hypot(s.x - def.points[0][0], s.y - def.points[0][1]);
    if (d < best) { best = d; startIndex = i; }
  });
  const gateAt = (frac) => (startIndex + Math.floor(total * frac)) % total;
  const gates = [gateAt(0), gateAt(0.25), gateAt(0.5), gateAt(0.75)];

  return {
    def,
    samples,
    total,
    length,
    halfWidth: def.halfWidth,
    startIndex,
    gates,
    props: scatterProps(def, samples, seed),
  };
}

// Scenery props: placed along the road's normals, always clear of the tarmac
// (checked against every eighth sample), always inside the view's margin.
function scatterProps(def, samples, seed) {
  const rand = rng(seed);
  const kinds = {
    dusk: ['palm', 'palm', 'rock', 'sign', 'dune'],
    rain: ['lamp', 'lamp', 'block', 'block', 'sign'],
    canyon: ['rock', 'cactus', 'rock', 'mesa', 'sign'],
  }[def.theme];
  const props = [];
  const stride = 7;
  for (let i = 0; i < samples.length; i += stride) {
    if (!rand.chance(0.55)) continue;
    const s = samples[i];
    const side = rand.chance(0.5) ? 1 : -1;
    const off = def.halfWidth + rand.range(26, 92);
    const nx = Math.cos(s.angle + Math.PI / 2) * side;
    const ny = Math.sin(s.angle + Math.PI / 2) * side;
    const x = s.x + nx * off;
    const y = s.y + ny * off;
    if (x < 26 || x > 1254 || y < 26 || y > 774) continue;
    let clear = true;
    for (let j = 0; j < samples.length; j += 8) {
      if (Math.hypot(samples[j].x - x, samples[j].y - y) < def.halfWidth + 20) { clear = false; break; }
    }
    if (clear) props.push({ kind: rand.pick(kinds), x, y, s: rand.range(0.7, 1.5), rot: rand.range(-0.4, 0.4) });
  }
  return props;
}

// The sample nearest (x, y), searching a window around a hint index: cars move
// a few samples a frame, so the window stays small and the answer exact.
export function nearestSample(circuit, x, y, hint) {
  const { samples, total } = circuit;
  let bestI = hint;
  let bestD = Infinity;
  for (let k = -50; k <= 50; k++) {
    const i = (hint + k + total) % total;
    const d = (samples[i].x - x) ** 2 + (samples[i].y - y) ** 2;
    if (d < bestD) { bestD = d; bestI = i; }
  }
  return { index: bestI, dist: Math.sqrt(bestD) };
}

// A pose on the centre line `back` samples behind the start line, offset
// sideways: the start grid, two abreast, pole first.
export function gridPose(circuit, slot) {
  const { samples, total, startIndex } = circuit;
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const idx = (startIndex - 26 - row * 34 + total * 4) % total;
  const s = samples[idx];
  const nx = Math.cos(s.angle + Math.PI / 2);
  const ny = Math.sin(s.angle + Math.PI / 2);
  const off = side * circuit.halfWidth * 0.44;
  return { x: s.x + nx * off, y: s.y + ny * off, angle: s.angle, index: idx };
}

// Has a car crossed gate `g` since sample `from`? Sample indices wrap, so the
// test walks the short way around the lap.
export function crossedGate(circuit, from, to, g) {
  const total = circuit.total;
  const span = (to - from + total) % total;
  const at = (g - from + total) % total;
  return at > 0 && at <= span;
}
