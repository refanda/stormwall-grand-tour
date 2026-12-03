// main.js — STORMWALL GRAND TOUR's state machine and race direction.
// Modes: menu -> intro -> countdown -> race -> results -> garage -> (next
// leg's intro | tour end). This file owns the tour (legs, credits, refits,
// feats, points), the race clock, lap and sector-gate counting, positions,
// the rivals' rubber band, and the staged ?shot= scenes the screenshots in
// screenshots/ are rendered from.

import { VIEW, CIRCUITS, PLAYER, RIVALS, REFITS, LEG_POINTS, LEG_PAYOUT, BEST_LAP_BONUS } from './tour.js';
import { buildCircuit, gridPose, nearestSample } from './track.js';
import { makeCar, stepCar, collideCars, playerStats, rivalStats, CAR_RADIUS } from './physics.js';
import { makeDriverState, driverInput } from './ai.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import * as R from './render.js';
import { SHOT_SCENES, SHOT_KEYS } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();
const fx = R.createFx();

const game = {
  mode: 'menu',
  timeMs: 0,
  legIndex: 0,
  credits: 0,
  refits: { engine: 0, grip: 0, chassis: 0 },
  feats: new Set(),
  points: new Map(), // driver name -> tour points
  circuit: null,
  cars: [],
  player: null,
  race: null,
  results: [],
  paused: false,
  shot: null,
};

function driverRoster() {
  return [PLAYER, ...RIVALS];
}

// ------------------------------------------------------------ tour setup

function resetTour() {
  game.legIndex = 0;
  game.credits = 0;
  game.refits = { engine: 0, grip: 0, chassis: 0 };
  game.feats = new Set();
  game.points = new Map(driverRoster().map((d) => [d.name, 0]));
  game.overtakes = 0;
  game.driftTotal = 0;
}

function buildField(legIndex) {
  const circuit = buildCircuit(CIRCUITS[legIndex], 7000 + legIndex * 131);
  const order = [...RIVALS].sort((a, b) => b.skill - a.skill);
  const cars = [];
  order.forEach((driver, i) => {
    const pose = gridPose(circuit, i);
    const car = makeCar(pose.x, pose.y, pose.angle, rivalStats(driver), driver);
    car.sample = pose.index;
    car.number = i + 1;
    car.driverState = makeDriverState(driver);
    cars.push(car);
  });
  const pose = gridPose(circuit, 7);
  const player = makeCar(pose.x, pose.y, pose.angle, playerStats(game.refits), PLAYER);
  player.sample = pose.index;
  player.number = 8;
  player.isPlayer = true;
  cars.push(player);
  return { circuit, cars, player };
}

function startLeg(legIndex) {
  game.legIndex = legIndex;
  const { circuit, cars, player } = buildField(legIndex);
  game.circuit = circuit;
  game.cars = cars;
  game.player = player;
  fx.reset();
  game.race = {
    legIndex,
    phase: 'countdown',
    countdown: 3,
    countdownT: 0,
    timeMs: 0,
    message: '',
    messageT: 0,
    standings: [...cars],
    playerPos: 8,
    playerWasLast: false,
    playerOffTrackMs: 0,
    finishedCount: 0,
  };
  game.mode = 'countdown';
}

// ------------------------------------------------------------ race logic

function relOf(circuit, car) {
  return ((car.sample - circuit.startIndex + circuit.total) % circuit.total) / circuit.total;
}

function updateProgress(circuit, car, dt) {
  const near = nearestSample(circuit, car.x, car.y, car.sample);
  car.sample = near.index;
  car.offTrackNow = near.dist > circuit.halfWidth + 7;
  const rel = relOf(circuit, car);
  const prev = car.prevRel ?? rel;
  // Sector gates in order: a lap only counts when 0.25 / 0.5 / 0.75 were
  // all visited before the line, so cutting a corner of the map wins nothing.
  const thresholds = [0.25, 0.5, 0.75];
  if (car.gateStage < 3 && prev < thresholds[car.gateStage] && rel >= thresholds[car.gateStage] && rel - prev < 0.5) {
    car.gateStage++;
  }
  if (prev > 0.9 && rel < 0.1) {
    if (car.gateStage >= 3 && !car.finished) {
      car.lapsDone = (car.lapsDone ?? 0) + 1;
      const now = game.race.timeMs;
      car.lastLap = now - (car.lapStart ?? now);
      if (car.lapStart !== undefined && car.lastLap > 3000) {
        car.bestLap = Math.min(car.bestLap, car.lastLap);
      }
      car.lapStart = now;
      if (car.lapsDone >= CIRCUITS[game.legIndex].laps) {
        car.finished = true;
        car.finishTime = now;
        game.race.finishedCount++;
      }
    }
    car.gateStage = 0;
  }
  car.prevRel = rel;
  car.lap = Math.min(CIRCUITS[game.legIndex].laps, (car.lapsDone ?? 0) + 1);
  car.progress = (car.lapsDone ?? 0) + rel;
  return car.offTrackNow;
}

function rubberBand(car) {
  const mine = (car.lapsDone ?? 0) * game.circuit.length + relOf(game.circuit, car) * game.circuit.length;
  const theirs = (game.player.lapsDone ?? 0) * game.circuit.length + relOf(game.circuit, game.player) * game.circuit.length;
  const diff = mine - theirs;
  if (diff > 320) return 0.962;
  if (diff < -320) return 1.032;
  return 1 + (diff / 320) * (diff > 0 ? -0.038 : 0.032);
}

function updateRace(dt) {
  const race = game.race;
  const circuit = game.circuit;
  if (race.phase === 'countdown') {
    race.countdownT += dt;
    const step = Math.floor(race.countdownT / 0.85);
    const next = 3 - step;
    if (next !== race.countdown) {
      race.countdown = next;
      audio.countBeep(next === 0);
    }
    if (race.countdownT >= 3 * 0.85) {
      race.phase = 'racing';
      game.mode = 'race';
      race.timeMs = 0;
      for (const car of game.cars) car.lapStart = 0;
    }
    return;
  }
  race.timeMs += dt * 1000;
  if (race.messageT > 0) {
    race.messageT -= dt;
    if (race.messageT <= 0) race.message = '';
  }

  const playerPrevPos = race.playerPos;
  for (const car of game.cars) {
    let inp;
    if (car.isPlayer) {
      inp = race.phase === 'racing' ? input.drive() : { steer: 0, throttle: 0, brake: 0, handbrake: false };
      if (car.finished) inp = { steer: 0, throttle: 0.25, brake: 0, handbrake: false };
    } else {
      inp = driverInput(car, circuit, game.cars, rubberBand(car), dt);
      if (car.finished) inp.throttle *= 0.4;
    }
    car.braking = inp.brake > 0 && Math.abs(car.forwardSpeed ?? 0) > 12;
    const off = car.offTrackNow ?? false;
    stepCar(car, inp, { grip: circuit.def.grip, offTrack: off }, dt);
    updateProgress(circuit, car, dt);
    // Effects: drift smoke, off-track dust, rain spray.
    const backX = car.x - Math.cos(car.angle) * 14;
    const backY = car.y - Math.sin(car.angle) * 14;
    if (car.drifting) {
      fx.mark(car.x, car.y, car.angle, 1);
      fx.spawn(backX, backY, circuit.def.theme === 'rain' ? 'spray' : 'smoke', 2, car.angle + Math.PI);
    } else if (car.offTrackNow && Math.abs(car.forwardSpeed ?? 0) > 40) {
      fx.spawn(backX, backY, circuit.def.theme === 'canyon' ? 'dust' : 'smoke', 1, car.angle + Math.PI);
    }
    if (circuit.def.theme === 'rain' && Math.abs(car.forwardSpeed ?? 0) > 90) {
      fx.spawn(backX, backY, 'spray', 1, car.angle + Math.PI);
    }
  }
  for (let i = 0; i < game.cars.length; i++) {
    for (let j = i + 1; j < game.cars.length; j++) {
      if (collideCars(game.cars[i], game.cars[j])) {
        const a = game.cars[i];
        fx.spawn((a.x + game.cars[j].x) / 2, (a.y + game.cars[j].y) / 2, 'spark', 5);
      }
    }
  }
  race.standings = [...game.cars].sort((a, b) => b.progress - a.progress);
  race.playerPos = race.standings.indexOf(game.player) + 1;
  if (race.playerPos === 8) race.playerWasLast = true;
  if (race.playerPos < playerPrevPos) game.overtakes += playerPrevPos - race.playerPos;
  if (game.player.offTrackNow) race.playerOffTrackMs += dt * 1000;
  game.driftTotal = Math.max(game.driftTotal, game.player.driftMetres + (game.driftBank ?? 0));

  const p = game.player;
  if (p.lap === CIRCUITS[game.legIndex].laps && !p.finished && !race.saidFinalLap) {
    race.saidFinalLap = true;
    race.message = 'FINAL LAP';
    race.messageT = 2.6;
  }
  audio.update(p.speedKmh ?? 0, p.drifting, true);
  if (p.finished && race.phase === 'racing') {
    race.phase = 'finished';
    audio.fanfare();
    setTimeout(() => finishLeg(), 1400);
  }
}

// ------------------------------------------------------------ leg end

function finishLeg() {
  const race = game.race;
  const legIndex = game.legIndex;
  const order = race.standings;
  const playerPos = order.indexOf(game.player) + 1;
  const legBest = Math.min(...game.cars.map((c) => c.bestLap));
  game.results = order.map((car, i) => {
    const points = LEG_POINTS[i];
    const credits = car.isPlayer ? LEG_PAYOUT[i] + (car.bestLap === legBest ? BEST_LAP_BONUS : 0) : 0;
    return { car, driver: car.driver, isPlayer: !!car.isPlayer, finished: car.finished, finishTime: car.finishTime, points, credits };
  });
  for (const r of game.results) {
    game.points.set(r.driver.name, (game.points.get(r.driver.name) ?? 0) + r.points);
    if (r.isPlayer) game.credits += r.credits;
  }
  game.driftBank = (game.driftBank ?? 0) + game.player.driftMetres;

  // Feats the leg just earned.
  const f = game.feats;
  const vex = game.cars.find((c) => c.driver.name === 'VEX MARLOWE');
  const vexPos = order.indexOf(vex) + 1;
  if (playerPos === 1) f.add('first-win');
  if (race.playerOffTrackMs < 60) f.add('clean');
  if (legIndex === 2) f.add('storm');
  if (playerPos < vexPos) f.add('giant');
  if (playerPos === 1 && order[1]) {
    const gapPx = (order[0].progress - order[1].progress) * game.circuit.length;
    if (gapPx / Math.max(60, Math.abs(order[0].forwardSpeed ?? 200)) < 1) f.add('photo');
  }
  if (game.player.bestLap === legBest) f.add('lap-record');
  if (legIndex === 1 && playerPos <= 3) f.add('rain');
  if (playerPos === 1 && race.playerWasLast) f.add('comeback');
  if ((game.driftBank ?? 0) >= 400) f.add('drift');
  if (game.overtakes >= 12) f.add('overtaker');

  game.mode = 'results';
  audio.update(0, false, false);
}

function tourStandings() {
  return driverRoster().map((d) => ({
    name: d.name,
    isPlayer: d.name === 'YOU',
    points: game.points.get(d.name) ?? 0,
  })).sort((a, b) => b.points - a.points);
}

function refitRows() {
  return REFITS.map((r) => ({
    id: r.id,
    name: r.name,
    desc: r.desc,
    level: game.refits[r.id],
    cost: r.costs[game.refits[r.id]] ?? 0,
  }));
}

function buyRefit(id) {
  const def = REFITS.find((r) => r.id === id);
  const level = game.refits[id];
  if (level >= 3) return;
  const cost = def.costs[level];
  if (game.credits < cost) return;
  game.credits -= cost;
  game.refits[id]++;
  audio.click();
  const bought = game.refits.engine + game.refits.grip + game.refits.chassis;
  if (bought >= 6) game.feats.add('garage');
}

// ------------------------------------------------------------ screens

function garageView() {
  return {
    player: game.player,
    credits: game.credits,
    race: { legIndex: game.legIndex },
    refitRows: refitRows(),
    feats: game.feats,
    standings: tourStandings(),
    lastLeg: game.legIndex >= 2,
  };
}

const backdropCache = new Map();
function backdropCars(legIndex) {
  if (!backdropCache.has(legIndex)) {
    const saved = { circuit: game.circuit, cars: game.cars, player: game.player };
    const field = buildField(legIndex);
    Object.assign(game, saved);
    backdropCache.set(legIndex, field);
  }
  return backdropCache.get(legIndex);
}

function handleClicks() {
  const click = input.takeClick();
  const { x, y } = input.mouse;
  const inBtn = (b) => b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  const enter = input.takeTap('Enter');
  if (game.mode === 'menu' && (click || enter)) {
    audio.unlock();
    resetTour();
    game.mode = 'intro';
  } else if (game.mode === 'intro' && (click || enter)) {
    audio.unlock();
    startLeg(game.legIndex);
  } else if (game.mode === 'results' && (click || enter)) {
    if (game.legIndex >= 2) {
      const st = tourStandings();
      if (st[0].isPlayer) game.feats.add('champion');
      game.mode = 'tourend';
    } else {
      game.mode = 'garage';
    }
  } else if (game.mode === 'garage' && click) {
    const view = garageView();
    R.drawGarage(ctx, view); // populates the button rectangles for this frame
    for (const row of view.refitRows) if (inBtn(row.button)) buyRefit(row.id);
    if (inBtn(view.continueButton)) {
      audio.click();
      game.legIndex++;
      game.mode = 'intro';
    }
  } else if (game.mode === 'tourend' && (click || enter)) {
    resetTour();
    game.mode = 'menu';
  }
}

function draw() {
  const raceView = () => ({
    circuit: game.circuit,
    cars: game.cars,
    player: game.player,
    fx,
    race: {
      legIndex: game.legIndex,
      phase: game.mode === 'countdown' ? 'countdown' : game.player?.finished ? 'finished' : 'racing',
      countdown: Math.max(0, game.race?.countdown ?? 0),
      timeMs: game.race?.timeMs ?? 0,
      standings: game.race?.standings ?? game.cars,
      playerPos: game.race?.playerPos ?? 8,
      message: game.race?.message ?? '',
    },
  });
  if (game.mode === 'menu') {
    const { circuit, cars } = backdropCars(0);
    R.drawMenu(ctx, { circuit, cars, timeMs: game.timeMs });
  } else if (game.mode === 'intro') {
    const { circuit, cars } = backdropCars(game.legIndex);
    R.drawLegIntro(ctx, { circuit, cars, race: { legIndex: game.legIndex } });
  } else if (game.mode === 'countdown' || game.mode === 'race') {
    R.drawRace(ctx, raceView());
    if (game.paused) R.drawPaused(ctx);
  } else if (game.mode === 'results') {
    const { circuit, cars } = backdropCars(game.legIndex);
    R.drawLegResults(ctx, { circuit, cars, race: { legIndex: game.legIndex }, results: game.results, player: game.player });
  } else if (game.mode === 'garage') {
    R.drawGarage(ctx, garageView());
  } else if (game.mode === 'tourend') {
    const { circuit, cars } = backdropCars(2);
    R.drawTourEnd(ctx, { circuit, cars, standings: tourStandings(), feats: game.feats });
  } else if (game.mode === 'shot') {
    drawShot();
  }
}

// ------------------------------------------------------------ shots

function placeAt(circuit, car, at, lateral) {
  const idx = (circuit.startIndex + Math.floor(at * circuit.total)) % circuit.total;
  const s = circuit.samples[idx];
  const nx = Math.cos(s.angle + Math.PI / 2);
  const ny = Math.sin(s.angle + Math.PI / 2);
  car.x = s.x + nx * lateral * circuit.halfWidth;
  car.y = s.y + ny * lateral * circuit.halfWidth;
  car.angle = s.angle;
  car.sample = idx;
  return idx;
}

function setupShot(name) {
  const scene = SHOT_SCENES[name];
  game.shot = name;
  if (scene.screen === 'garage') {
    resetTour();
    game.legIndex = scene.afterLeg;
    game.credits = scene.credits;
    game.refits = { ...scene.refits };
    for (const id of scene.feats) game.feats.add(id);
    // A plausible mid-tour points table: the player leads VEX by a point.
    const table = { YOU: 16, 'VEX MARLOWE': 15, 'SABLE OKAFOR': 12, 'RYO TANAKA': 10, 'INES DUARTE': 8, 'PIOTR NOWAK': 6, 'MAYA LINDQVIST': 4, 'GUS FERREIRA': 2 };
    for (const [k, v] of Object.entries(table)) game.points.set(k, v);
    const { circuit, cars, player } = buildField(scene.afterLeg);
    game.circuit = circuit; game.cars = cars; game.player = player;
    game.mode = 'shot';
    return;
  }
  resetTour();
  const { circuit, cars, player } = buildField(scene.leg);
  game.circuit = circuit; game.cars = cars; game.player = player;
  game.legIndex = scene.leg;
  if (scene.grid) {
    game.race = { legIndex: scene.leg, phase: 'countdown', countdown: 0, timeMs: 0, standings: [...cars], playerPos: 8, message: '' };
    game.mode = 'shot';
    return;
  }
  for (const spec of scene.cars) {
    const car = spec.who === 'player' ? player : cars[SHOT_KEYS[spec.who]];
    placeAt(circuit, car, spec.at, spec.lateral);
    car.lapsDone = spec.lap - 1;
    car.lap = spec.lap;
    car.forwardSpeed = spec.speed;
    car.speedKmh = spec.speed * 0.62;
    car.vx = Math.cos(car.angle) * spec.speed;
    car.vy = Math.sin(car.angle) * spec.speed;
    if (spec.drift) {
      car.lateralSpeed = 58;
      car.drifting = true;
      const kind = spec.dust ? 'dust' : 'spray';
      for (let i = 0; i < 26; i++) {
        fx.spawn(car.x - Math.cos(car.angle) * (10 + i * 1.6), car.y - Math.sin(car.angle) * (10 + i * 1.6), kind, 2, car.angle + Math.PI);
      }
      for (let i = 0; i < 8; i++) fx.mark(car.x - Math.cos(car.angle) * i * 5, car.y - Math.sin(car.angle) * i * 5, car.angle, 1);
    }
    car.progress = spec.lap - 1 + spec.at;
  }
  if (scene.bestLapMs) player.bestLap = scene.bestLapMs;
  const standings = [...cars].sort((a, b) => b.progress - a.progress);
  game.race = {
    legIndex: scene.leg,
    phase: 'racing',
    countdown: 0,
    timeMs: scene.timeMs,
    standings,
    playerPos: standings.indexOf(player) + 1,
    message: scene.message,
  };
  game.mode = 'shot';
}

function drawShot() {
  if (SHOT_SCENES[game.shot]?.screen === 'garage') {
    R.drawGarage(ctx, garageView());
    return;
  }
  // Keep the staged drift's spray (or canyon dust) alive while the shutter waits.
  if (game.player?.drifting) {
    const p = game.player;
    const spec = SHOT_SCENES[game.shot]?.cars?.find((c) => c.who === 'player');
    fx.spawn(p.x - Math.cos(p.angle) * 15, p.y - Math.sin(p.angle) * 15, spec?.dust ? 'dust' : 'spray', 3, p.angle + Math.PI);
    fx.update(0.016);
  }
  R.drawRace(ctx, {
    circuit: game.circuit,
    cars: game.cars,
    player: game.player,
    fx,
    race: {
      legIndex: game.legIndex,
      phase: SHOT_SCENES[game.shot]?.grid ? 'countdown' : 'racing',
      countdown: 0,
      timeMs: game.race.timeMs,
      standings: game.race.standings,
      playerPos: game.race.playerPos,
      message: game.race.message,
    },
  });
}

// ------------------------------------------------------------ loop

let lastTs = 0;
function frame(ts) {
  const dt = Math.min(0.033, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  game.timeMs = ts;
  if (game.mode === 'countdown' || game.mode === 'race') {
    if (input.takeTap('p') || input.takeTap('Escape')) game.paused = !game.paused;
    if (!game.paused) {
      updateRace(dt);
      fx.update(dt);
    }
  }
  handleClicks();
  draw();
  requestAnimationFrame(frame);
}

const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam && SHOT_SCENES[shotParam]) setupShot(shotParam);
requestAnimationFrame(frame);

// A handle for automated play-tests (and curious players in devtools):
// window.__stormwall is the live game state, nothing more.
window.__stormwall = game;
