// ai.js — the rival drivers. Each one steers for a point on the centre line
// ahead of the car, offset toward its favoured line, and judges its speed by
// the corner limits track.js precomputed, braked by its nerve. They lift for
// a car in front, wander wide on a seeded mistake now and then, and — through
// the speed scale main.js hands them — never run away with a race: the field
// stays close for the whole three laps, which is where the fun is.

import { rng } from './random.js';

const rand = rng(20261202);

export function makeDriverState(driver) {
  return {
    phase: rand.range(0, Math.PI * 2),
    mistake: 0,
    mistakeTimer: rand.range(6, 20),
    wide: 0,
  };
}

// The input physics.js would get from a human, computed for a rival car.
// `speedScale` is the race's rubber band: a touch slower when far ahead of
// the player, a touch quicker when far behind, so nobody races alone.
export function driverInput(car, circuit, cars, speedScale, dt) {
  const st = car.driverState;
  const { samples, total } = circuit;
  const speed = Math.abs(car.forwardSpeed ?? 0);

  // Mistakes: a seeded clock; when it fires the driver runs wide for a while.
  st.mistakeTimer -= dt;
  if (st.mistakeTimer <= 0) {
    st.mistake = rand.range(0.7, 1.5);
    st.mistakeTimer = rand.range(9, 26) / car.driver.skill;
  }
  if (st.mistake > 0) st.mistake -= dt;

  // Aim point: ahead by speed, offset to the driver's line — wide before a
  // corner, cut across it, with the driver's own bias on top.
  const look = Math.floor(9 + speed * 0.075);
  const idx = (car.sample + look) % total;
  const s = samples[idx];
  const ahead = samples[(car.sample + 46) % total];
  const cornerLean = Math.max(-1, Math.min(1, (ahead.curveSigned ?? 0) * 900));
  let lineOff = (car.driver.bias * 0.36 - cornerLean * 0.3) * circuit.halfWidth;
  if (st.mistake > 0) lineOff = Math.sign(lineOff || 1) * circuit.halfWidth * 0.92;
  const nx = Math.cos(s.angle + Math.PI / 2);
  const ny = Math.sin(s.angle + Math.PI / 2);
  let tx = s.x + nx * lineOff;
  let ty = s.y + ny * lineOff;

  // A car in front and close: swing to its other side and lift a little.
  let lift = 0;
  for (const other of cars) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const d2 = dx * dx + dy * dy;
    if (d2 > 52 * 52) continue;
    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);
    const aheadDot = dx * fx + dy * fy;
    if (aheadDot < 6) continue;
    const side = dx * -fy + dy * fx;
    tx += -Math.sign(side || 1) * 20 * (1 - Math.sqrt(d2) / 52);
    ty += 0;
    lift = Math.max(lift, 0.45);
  }

  const want = Math.atan2(ty - car.y, tx - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Speed judgement: the corner limit at the braking point, trusted as far as
  // the driver's nerve allows, under the rubber band's scale.
  const judge = samples[(car.sample + Math.floor(6 + speed * 0.06)) % total];
  const trust = 0.8 + car.driver.nerve * 0.22;
  let target = judge.limit * trust * speedScale;
  if (st.mistake > 0) target *= 0.9;
  if (car.offTrack) target = Math.min(target, 105);

  let throttle = 0;
  let brake = 0;
  if (speed < target - 6) throttle = 1;
  else if (speed < target + 4) throttle = 0.35;
  else brake = speed > target + 26 ? 0.9 : 0.45;
  if (lift > 0) { throttle *= 1 - lift; if (speed > target) brake = Math.max(brake, 0.3); }

  return { steer, throttle, brake, handbrake: false };
}
