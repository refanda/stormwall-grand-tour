// physics.js — the arcade car model. Velocity is split into forward and
// lateral parts each step: the throttle works on the forward part, the tyres'
// grip bleeds the lateral part away, and the handbrake loosens that grip so
// the car slides. Off the road the top speed collapses and the drag rises,
// which is what makes the grass bite without any walls.

export const CAR_RADIUS = 13;

// The player's numbers, lifted by garage refits (levels 0..3 per system).
export function playerStats(refits) {
  return {
    topSpeed: 296 + refits.engine * 15,
    accel: 238 + refits.chassis * 24,
    gripMul: 1 + refits.grip * 0.1,
    recovery: 1 + refits.chassis * 0.12,
  };
}

// A rival's numbers: the same base car, scaled by the driver's skill.
export function rivalStats(driver) {
  return {
    topSpeed: 296 * driver.skill,
    accel: 238 * (0.92 + driver.skill * 0.1),
    gripMul: 0.96 + driver.skill * 0.06,
    recovery: 1,
  };
}

export function makeCar(x, y, angle, stats, driver) {
  return {
    x, y, angle,
    vx: 0, vy: 0,
    stats,
    driver,
    // Race bookkeeping, owned by main.js but carried here for convenience.
    sample: 0, lap: 1, gate: 0, progress: 0, finished: false, finishTime: 0,
    offTrack: false, drifting: false, driftMetres: 0, wasLast: false,
    lapStart: 0, bestLap: Infinity, lastLap: 0, touched: 0,
  };
}

// Advance one car one step. `input` is {steer, throttle, brake, handbrake}
// with steer in -1..1; `surface` is {grip, offTrack} for the ground under it.
export function stepCar(car, input, surface, dt) {
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const rx = -fy;
  const ry = fx;
  let vf = car.vx * fx + car.vy * fy;
  let vl = car.vx * rx + car.vy * ry;

  const top = surface.offTrack ? 118 : car.stats.topSpeed;
  if (input.throttle > 0) {
    const room = Math.max(0, 1 - vf / top);
    vf += car.stats.accel * input.throttle * room * dt * (surface.offTrack ? 0.45 : 1);
  }
  if (input.brake > 0) {
    if (vf > 4) vf -= 430 * input.brake * dt;
    else vf = Math.max(-72, vf - 130 * input.brake * dt);
  }
  // Drag and rolling resistance, stronger off the road.
  vf -= vf * (surface.offTrack ? 0.9 : 0.22) * dt;
  vf -= Math.sign(vf) * Math.min(Math.abs(vf), 7 * dt);

  // Steering: nothing at a standstill, eager at speed, calmer flat out.
  const speedRatio = Math.min(1, Math.abs(vf) / 130);
  const steerRate = 2.45 * speedRatio * (1 - 0.25 * Math.min(1, Math.abs(vf) / car.stats.topSpeed));
  car.angle += input.steer * steerRate * dt * (vf < 0 ? -1 : 1) * (input.handbrake ? 1.3 : 1);

  // Grip: how fast the lateral slide dies. The handbrake and a wet or loose
  // surface keep the slide alive; that slide is the drift.
  const gripRate = (input.handbrake ? 2.1 : 8.2) * car.stats.gripMul * surface.grip;
  vl *= Math.exp(-gripRate * dt);
  if (surface.offTrack) vl *= Math.exp(-2.2 * dt);

  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  car.vx = nfx * vf + -nfy * vl;
  car.vy = nfy * vf + nfx * vl;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  car.forwardSpeed = vf;
  car.lateralSpeed = vl;
  car.speedKmh = Math.abs(vf) * 0.62;
  car.drifting = Math.abs(vl) > 26 && Math.abs(vf) > 60;
  if (car.drifting) car.driftMetres += Math.abs(vf) * dt * 0.05;
  car.offTrack = surface.offTrack;
  return car;
}

// Two cars overlapping: push them apart along the line between them and trade
// a little speed, so a scrape costs both and neither tunnels through.
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d2 = dx * dx + dy * dy;
  const min = CAR_RADIUS * 2 - 2;
  if (d2 >= min * min || d2 === 0) return false;
  const d = Math.sqrt(d2);
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  const avn = a.vx * nx + a.vy * ny;
  const bvn = b.vx * nx + b.vy * ny;
  const swap = (bvn - avn) * 0.55;
  a.vx += nx * swap; a.vy += ny * swap;
  b.vx -= nx * swap; b.vy -= ny * swap;
  a.touched = b.touched = 0.25;
  return true;
}
