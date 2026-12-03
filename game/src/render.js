// render.js — everything the player sees. The world (the circuits' own
// 1280x800 coordinates) is drawn under one transform into the middle of the
// screen, leaving a top strip, a right rail and a bottom strip for the
// interface: the HUD never sits on the road. Each circuit's ground, road,
// kerbs, gantry and props are pre-rendered once to an offscreen canvas;
// per frame this file draws that layer, the tyre marks, the cars, the
// weather and the HUD, or one of the menu, garage and results screens.

import { VIEW, CIRCUITS, REFITS, FEATS } from './tour.js';
import { rng } from './random.js';

export const WORLD = { ox: 16, oy: 88, s: 0.8 };

export function fmtTime(ms) {
  if (!isFinite(ms) || ms <= 0) return '--:--.-';
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const t = Math.floor((ms % 1000) / 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${t}`;
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px 'Segoe UI', Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function panel(ctx, x, y, w, h, fill = 'rgba(8,12,20,0.72)', radius = 10) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
}

// ---------------------------------------------------------------- scenery

const THEMES = {
  dusk: { groundA: '#175263', groundB: '#0d3038', road: '#3c4148', roadEdge: '#565d66', line: '#e8e4d8', water: '#0e4d6e' },
  rain: { groundA: '#10182c', groundB: '#070b16', road: '#262a33', roadEdge: '#3d434f', line: '#cfd6de', water: '#0a2e44' },
  canyon: { groundA: '#96683c', groundB: '#5f3d1f', road: '#4c4238', roadEdge: '#6b5a44', line: '#efe6d0', water: '#0e4d6e' },
};

function drawProp(ctx, p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.scale(p.s, p.s);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(2, 5, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
  if (p.kind === 'palm') {
    ctx.strokeStyle = '#5d4630'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.quadraticCurveTo(3, -6, 6, -14); ctx.stroke();
    ctx.strokeStyle = '#2e8b57'; ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      ctx.beginPath(); ctx.moveTo(6, -14);
      ctx.quadraticCurveTo(6 + Math.cos(a) * 11, -14 + Math.sin(a) * 7 - 3, 6 + Math.cos(a) * 17, -14 + Math.sin(a) * 10 + 4);
      ctx.stroke();
    }
  } else if (p.kind === 'rock') {
    ctx.fillStyle = '#7d7468';
    ctx.beginPath();
    ctx.moveTo(-13, 7); ctx.lineTo(-7, -8); ctx.lineTo(2, -12); ctx.lineTo(12, -3); ctx.lineTo(13, 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.beginPath(); ctx.moveTo(-7, -8); ctx.lineTo(2, -12); ctx.lineTo(6, -2); ctx.lineTo(-3, 0); ctx.closePath(); ctx.fill();
  } else if (p.kind === 'mesa') {
    ctx.fillStyle = '#a4713e';
    ctx.beginPath();
    ctx.moveTo(-20, 10); ctx.lineTo(-13, -10); ctx.lineTo(13, -10); ctx.lineTo(20, 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c08b4e'; ctx.fillRect(-13, -13, 26, 5);
  } else if (p.kind === 'cactus') {
    ctx.fillStyle = '#2f7d4f';
    ctx.beginPath(); ctx.roundRect(-3, -16, 6, 24, 3); ctx.fill();
    ctx.beginPath(); ctx.roundRect(-11, -10, 5, 12, 2.5); ctx.fill();
    ctx.beginPath(); ctx.roundRect(6, -13, 5, 14, 2.5); ctx.fill();
    ctx.fillRect(-11, 0, 8, 4); ctx.fillRect(4, -3, 7, 4);
  } else if (p.kind === 'lamp') {
    ctx.strokeStyle = '#20242c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(0, -14); ctx.stroke();
    const g = ctx.createRadialGradient(0, -15, 1, 0, -15, 17);
    g.addColorStop(0, 'rgba(255,214,140,0.95)'); g.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -15, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe1a0'; ctx.beginPath(); ctx.arc(0, -15, 3.4, 0, Math.PI * 2); ctx.fill();
  } else if (p.kind === 'block') {
    ctx.fillStyle = '#131a2a'; ctx.fillRect(-16, -20, 32, 34);
    ctx.fillStyle = '#ffd98a';
    const r = rng(Math.floor(p.x * 7 + p.y * 13));
    for (let wy = 0; wy < 4; wy++) for (let wx = 0; wx < 4; wx++) {
      if (r.chance(0.45)) ctx.fillRect(-12 + wx * 7, -16 + wy * 8, 4, 5);
    }
  } else if (p.kind === 'dune') {
    ctx.fillStyle = 'rgba(222,184,120,0.5)';
    ctx.beginPath(); ctx.ellipse(0, 0, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
  } else { // sign
    ctx.fillStyle = '#3a3f47'; ctx.fillRect(-2, -4, 4, 14);
    ctx.fillStyle = '#e63946'; ctx.fillRect(-11, -14, 22, 11);
    ctx.fillStyle = '#fff'; ctx.fillRect(-11, -9, 22, 2.4);
  }
  ctx.restore();
}

// Paint the static layer for a circuit once: ground, water or walls, the
// road with its kerbs and centre dashes, the start gantry and the props.
export function prerenderCircuit(circuit) {
  if (circuit.layer) return circuit.layer;
  const { def, samples } = circuit;
  const th = THEMES[def.theme];
  const c = document.createElement('canvas');
  c.width = VIEW.w; c.height = VIEW.h;
  const ctx = c.getContext('2d');
  const rand = rng(circuit.def.id.length * 977 + 13);

  const grad = ctx.createLinearGradient(0, 0, VIEW.w, VIEW.h);
  grad.addColorStop(0, th.groundA); grad.addColorStop(1, th.groundB);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Ground speckle: thousands of cheap monochrome dots give the ground a
  // grain without rainbow noise.
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rand.chance(0.5) ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(rand.range(0, VIEW.w), rand.range(0, VIEW.h), 2.4, 2.4);
  }
  if (def.theme === 'dusk') {
    // The sea along the west edge, and a sand shore inside it.
    ctx.fillStyle = th.water;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(118, 0);
    ctx.quadraticCurveTo(60, 400, 128, 800); ctx.lineTo(0, 800); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,200,0.5)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(118, 0); ctx.quadraticCurveTo(60, 400, 128, 800); ctx.stroke();
  }
  if (def.theme === 'canyon') {
    // Rock walls crowding the north and east edges.
    ctx.fillStyle = 'rgba(60,32,14,0.55)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1280, 0); ctx.lineTo(1280, 66);
    ctx.quadraticCurveTo(640, 118, 0, 60); ctx.closePath(); ctx.fill();
  }

  const traceRoad = (width, style) => {
    ctx.beginPath();
    samples.forEach((s, i) => { if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y); });
    ctx.closePath();
    ctx.lineWidth = width;
    ctx.strokeStyle = style;
    ctx.lineJoin = 'round';
    ctx.stroke();
  };
  traceRoad(def.halfWidth * 2 + 14, th.line);          // kerb bed
  // Red and white kerbs: short alternating dashes on the road's edge.
  ctx.save();
  ctx.setLineDash([26, 26]);
  traceRoad(def.halfWidth * 2 + 13, '#d64541');
  ctx.restore();
  traceRoad(def.halfWidth * 2, th.road);               // asphalt
  ctx.save();
  ctx.setLineDash([30, 44]);
  traceRoad(3, 'rgba(240,238,225,0.5)');               // centre dashes
  ctx.restore();

  // Puddles on the rain circuit: pale ellipses lying on the asphalt.
  if (def.theme === 'rain') {
    for (let i = 0; i < samples.length; i += 53) {
      const s = samples[i];
      ctx.fillStyle = 'rgba(160,200,235,0.16)';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, rand.range(20, 44), rand.range(7, 12), s.angle, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (const p of circuit.props) drawProp(ctx, p);

  // The start/finish gantry at the start sample: two posts, a checkered
  // banner with the circuit's name, and the checkered line on the road.
  const s0 = samples[circuit.startIndex];
  const nx = Math.cos(s0.angle + Math.PI / 2);
  const ny = Math.sin(s0.angle + Math.PI / 2);
  const hw = def.halfWidth;
  ctx.save();
  ctx.translate(s0.x, s0.y);
  ctx.rotate(s0.angle);
  const sq = 9;
  for (let cx = -hw; cx < hw; cx += sq) {
    for (let cy = -sq; cy < sq; cy += sq) {
      ctx.fillStyle = ((Math.floor(cx / sq) + Math.floor(cy / sq)) % 2 === 0) ? '#f2f2f2' : '#14161a';
      ctx.fillRect(cx, cy, sq, sq);
    }
  }
  ctx.restore();
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#22262e';
    ctx.fillRect(s0.x + nx * side * (hw + 8) - 5, s0.y + ny * side * (hw + 8) - 5, 10, 10);
  }
  ctx.save();
  ctx.translate(s0.x, s0.y);
  ctx.rotate(s0.angle);
  ctx.fillStyle = '#101319';
  ctx.fillRect(-hw - 10, -34, (hw + 10) * 2, 21);
  ctx.fillStyle = '#ffd23f';
  ctx.font = "800 15px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(def.name, 0, -23);
  ctx.restore();

  // A grandstand crowd block beside the start line.
  const gx = s0.x + nx * (hw + 44);
  const gy = s0.y + ny * (hw + 44);
  ctx.save();
  ctx.translate(gx, gy); ctx.rotate(s0.angle);
  ctx.fillStyle = '#2a2f38'; ctx.fillRect(-64, -20, 128, 40);
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = `hsl(${rand.int(0, 360)},45%,${rand.int(38, 62)}%)`;
    ctx.fillRect(rand.range(-62, 60), rand.range(-18, 16), 4.2, 4.2);
  }
  ctx.restore();

  circuit.layer = c;
  return c;
}

// ---------------------------------------------------------------- effects

// Tyre marks and particles, kept per circuit so a leg keeps its history.
export function createFx() {
  const marks = document.createElement('canvas');
  marks.width = VIEW.w; marks.height = VIEW.h;
  const mctx = marks.getContext('2d');
  const particles = [];
  return {
    marks,
    reset() {
      mctx.clearRect(0, 0, VIEW.w, VIEW.h);
      particles.length = 0;
    },
    mark(x, y, angle, strength) {
      mctx.save();
      mctx.translate(x, y); mctx.rotate(angle);
      mctx.fillStyle = `rgba(12,12,14,${0.16 * strength})`;
      mctx.fillRect(-7, -3.4, 14, 2.2);
      mctx.fillRect(-7, 1.4, 14, 2.2);
      mctx.restore();
    },
    spawn(x, y, kind, n, baseAngle = 0) {
      for (let i = 0; i < n; i++) {
        if (particles.length > 700) break;
        const a = baseAngle + (Math.random() - 0.5) * 1.6;
        const sp = kind === 'spark' ? 60 + Math.random() * 130 : 14 + Math.random() * 42;
        particles.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'smoke' ? 12 : 0),
          life: 0, ttl: kind === 'spark' ? 0.32 : 0.6 + Math.random() * 0.5,
          size: kind === 'smoke' ? 5 + Math.random() * 7 : 2 + Math.random() * 3,
          kind,
        });
      }
    },
    update(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.ttl) { particles.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.96; p.vy *= 0.96;
      }
    },
    draw(ctx) {
      for (const p of particles) {
        const f = 1 - p.life / p.ttl;
        if (p.kind === 'smoke') {
          ctx.fillStyle = `rgba(210,210,215,${0.35 * f})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - f * 0.6), 0, Math.PI * 2); ctx.fill();
        } else if (p.kind === 'spray') {
          ctx.fillStyle = `rgba(170,205,240,${0.5 * f})`;
          ctx.fillRect(p.x, p.y, 2.6, 2.6);
        } else if (p.kind === 'dust') {
          ctx.fillStyle = `rgba(216,178,124,${0.4 * f})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = `rgba(255,190,80,${0.9 * f})`;
          ctx.fillRect(p.x, p.y, 2.4, 2.4);
        }
      }
    },
  };
}

// ---------------------------------------------------------------- cars

const SHAPES = {
  wedge: [[-16, 0], [-6, -8], [10, -7.5], [17, -3], [17, 3], [10, 7.5], [-6, 8]],
  long: [[-18, 0], [-12, -7], [8, -8], [16, -4], [18, 0], [16, 4], [8, 8], [-12, 7]],
  hatch: [[-14, 0], [-8, -8.5], [6, -8.5], [13, -4], [14, 4], [6, 8.5], [-8, 8.5]],
  boxy: [[-15, -8], [13, -8], [16, -4], [16, 4], [13, 8], [-15, 8]],
};

// One car, top-down: shadow, body in its driver's livery, trim stripe,
// windshield, number roundel. `slip` leans the drawing into a drift.
export function drawCar(ctx, car, scale = 1.85) {
  const d = car.driver;
  const slip = Math.atan2(car.lateralSpeed ?? 0, Math.max(40, Math.abs(car.forwardSpeed ?? 0))) * 0.65;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(2, 3, 17 * scale * 0.62, 10 * scale * 0.62, car.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(car.angle + slip * Math.sign(car.forwardSpeed ?? 1));
  ctx.scale(scale, scale);
  const pts = SHAPES[d.shape] ?? SHAPES.wedge;
  ctx.beginPath();
  pts.forEach(([x, y], i) => { if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
  ctx.closePath();
  ctx.fillStyle = d.color; ctx.fill();
  ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.stroke();
  // Trim stripe down the middle and a darker nose.
  ctx.beginPath();
  ctx.moveTo(-13, 0); ctx.lineTo(13, 0);
  ctx.lineWidth = 3.4; ctx.strokeStyle = d.trim; ctx.stroke();
  ctx.fillStyle = 'rgba(10,14,20,0.85)';
  ctx.beginPath(); ctx.roundRect(-2, -5.4, 7, 10.8, 2.5); ctx.fill();   // windshield + cabin
  ctx.fillStyle = 'rgba(160,210,240,0.5)';
  ctx.fillRect(3.4, -4.4, 2.2, 8.8);
  // Number roundel.
  ctx.fillStyle = '#f5f2ea';
  ctx.beginPath(); ctx.arc(-8, 0, 4.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14161a';
  ctx.font = "800 7.5px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number), -8, 0.4);
  // Brake lights and headlights.
  if (car.braking) {
    ctx.fillStyle = 'rgba(255,60,60,0.95)';
    ctx.fillRect(-16.4, -5.4, 2.4, 3.4); ctx.fillRect(-16.4, 2, 2.4, 3.4);
  }
  ctx.fillStyle = 'rgba(255,244,190,0.9)';
  ctx.fillRect(15.6, -5.6, 2.2, 3); ctx.fillRect(15.6, 2.6, 2.2, 3);
  ctx.restore();

  // The player's marker and the rivals' name tags.
  ctx.save();
  ctx.translate(car.x, car.y - 38);
  if (car.isPlayer) {
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-8, -12); ctx.lineTo(8, -12); ctx.closePath(); ctx.fill();
  } else {
    ctx.font = "700 12.5px 'Segoe UI', Arial, sans-serif";
    const w = ctx.measureText(d.name).width + 10;
    ctx.fillStyle = 'rgba(6,9,14,0.62)';
    ctx.beginPath(); ctx.roundRect(-w / 2, -11, w, 14, 4); ctx.fill();
    ctx.fillStyle = '#e8ecf2'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(d.name, 0, -3.6);
  }
  ctx.restore();
}

// Headlight cones for the rain leg, drawn under the cars.
export function drawHeadlights(ctx, cars) {
  for (const car of cars) {
    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);
    const g = ctx.createRadialGradient(car.x + fx * 16, car.y + fy * 16, 4, car.x + fx * 16, car.y + fy * 16, 92);
    g.addColorStop(0, 'rgba(255,240,190,0.20)');
    g.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(car.x, car.y);
    ctx.arc(car.x, car.y, 92, car.angle - 0.32, car.angle + 0.32);
    ctx.closePath(); ctx.fill();
  }
}

// ---------------------------------------------------------------- race view

function withWorld(ctx, fn) {
  ctx.save();
  ctx.translate(WORLD.ox, WORLD.oy);
  ctx.scale(WORLD.s, WORLD.s);
  fn();
  ctx.restore();
}

// The race frame: circuit layer, marks, weather, cars, then the HUD —
// leg and circuit top-left, lap top-centre, clock top-right, the standings
// tower down the right rail, speed and position along the bottom.
export function drawRace(ctx, view) {
  const { circuit, cars, player, race } = view;
  ctx.fillStyle = '#05070c';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  withWorld(ctx, () => {
    ctx.drawImage(prerenderCircuit(circuit), 0, 0);
    ctx.drawImage(view.fx.marks, 0, 0);
    if (circuit.def.theme === 'rain') drawHeadlights(ctx, cars);
    for (const car of [...cars].sort((a, b) => a.progress - b.progress)) drawCar(ctx, car);
    view.fx.draw(ctx);
    if (circuit.def.theme === 'rain') drawRain(ctx, race.timeMs);
    if (circuit.def.theme === 'canyon') drawStormwall(ctx, race.timeMs);
    if (circuit.def.theme === 'dusk') drawDuskGlow(ctx);
  });
  drawHud(ctx, view);
}

function drawRain(ctx, timeMs) {
  ctx.strokeStyle = 'rgba(170,200,240,0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  const off = (timeMs / 9) % 46;
  for (let x = -40; x < VIEW.w + 40; x += 34) {
    for (let y = -46; y < VIEW.h + 46; y += 46) {
      ctx.moveTo(x + off * 0.3, y + off);
      ctx.lineTo(x + off * 0.3 - 4, y + off + 15);
    }
  }
  ctx.stroke();
}

function drawStormwall(ctx, timeMs) {
  // The wall itself: a towering bank of storm cloud shouldering in over
  // the north rim of the canyon, dust rolling off its base. Fixed scallops
  // (seeded by index, not by the clock) so the wall never flickers.
  const g = ctx.createLinearGradient(0, 0, 0, 250);
  g.addColorStop(0, 'rgba(15,12,28,0.96)');
  g.addColorStop(0.55, 'rgba(18,15,32,0.55)');
  g.addColorStop(1, 'rgba(18,15,32,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, 250);
  for (let i = 0; i < 26; i++) {
    const cx = (i / 25) * (VIEW.w + 160) - 80 + Math.sin(i * 12.9898) * 26;
    const cy = 6 + (Math.sin(i * 78.233) * 0.5 + 0.5) * 44;
    const r = 52 + (Math.sin(i * 3.7) * 0.5 + 0.5) * 62;
    ctx.fillStyle = i % 3 === 0 ? '#191426' : '#120e20';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  }
  // The dust front at the wall's feet, spilling toward the road.
  const d = ctx.createLinearGradient(0, 84, 0, 196);
  d.addColorStop(0, 'rgba(216,178,124,0)');
  d.addColorStop(0.5, 'rgba(216,178,124,0.20)');
  d.addColorStop(1, 'rgba(216,178,124,0)');
  ctx.fillStyle = d;
  ctx.fillRect(0, 84, VIEW.w, 112);
  const flash = Math.sin(timeMs / 1700) > 0.996 ? 0.5 : 0;
  if (flash) { ctx.fillStyle = `rgba(220,225,255,${flash})`; ctx.fillRect(0, 0, VIEW.w, 210); }
}

function drawDuskGlow(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, 'rgba(255,150,80,0.22)');
  g.addColorStop(0.5, 'rgba(255,150,80,0)');
  g.addColorStop(1, 'rgba(20,30,80,0.16)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

function drawHud(ctx, view) {
  const { circuit, player, race } = view;
  const leg = CIRCUITS[race.legIndex];
  panel(ctx, 12, 10, 430, 58);
  text(ctx, `LEG ${race.legIndex + 1}/3 — ${leg.name}`, 26, 32, 21, '#ffd23f');
  text(ctx, leg.place, 26, 55, 14, '#aeb8c6', 'left', 600);
  panel(ctx, 478, 10, 330, 58);
  const lapShown = Math.min(player.lap, leg.laps);
  text(ctx, race.phase === 'finished' ? 'FINISH' : `LAP ${lapShown}/${leg.laps}`, 643, 40, 30, '#ffffff', 'center');
  panel(ctx, 844, 10, 424, 58);
  text(ctx, fmtTime(race.timeMs), 1056, 32, 21, '#ffffff', 'center');
  text(ctx, `BEST ${fmtTime(player.bestLap)}`, 1056, 55, 14, '#aeb8c6', 'center', 600);

  // Standings tower, right rail.
  panel(ctx, 1052, 84, 216, 8 * 40 + 16);
  race.standings.forEach((car, i) => {
    const y = 108 + i * 40;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(230,57,70,0.28)';
      ctx.beginPath(); ctx.roundRect(1058, y - 16, 204, 34, 6); ctx.fill();
    }
    ctx.fillStyle = car.driver.color;
    ctx.fillRect(1066, y - 9, 16, 16);
    text(ctx, `${i + 1}`, 1092, y, 17, '#ffffff');
    text(ctx, car.isPlayer ? 'YOU' : car.driver.name.split(' ')[0], 1112, y, 14.5, '#eef1f6', 'left', 700);
    const gap = i === 0 ? 'LEADER' : `+${Math.max(0, ((race.standings[0].progress - car.progress) * view.circuit.length) / Math.max(30, Math.abs(car.forwardSpeed ?? 60))).toFixed(1)}`;
    text(ctx, car.finished ? fmtTime(car.finishTime) : gap, 1258, y, 12.5, '#aeb8c6', 'right', 600);
  });

  // Bottom strip: position and speed, big enough to read at a glance.
  panel(ctx, 12, 724, 250, 64);
  text(ctx, `P${race.playerPos}`, 34, 757, 40, '#ffffff');
  text(ctx, `of ${cars_count(view)}`, 118, 764, 17, '#aeb8c6', 'left', 600);
  panel(ctx, 1052, 724, 216, 64);
  text(ctx, `${Math.round(player.speedKmh ?? 0)}`, 1140, 752, 42, '#ffffff', 'center');
  text(ctx, 'km/h', 1216, 766, 15, '#aeb8c6', 'center', 600);
  // Speed bar under the number.
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(1066, 778, 188, 5);
  ctx.fillStyle = player.offTrack ? '#d64541' : '#39d98a';
  ctx.fillRect(1066, 778, 188 * Math.min(1, (player.speedKmh ?? 0) / 215), 5);

  if (race.message) {
    text(ctx, race.message, 532, 756, 34, '#ffd23f', 'center');
  }
  if (race.phase === 'countdown') {
    ctx.fillStyle = 'rgba(4,6,10,0.45)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(590 + i * 50, 300, 19, 0, Math.PI * 2);
      // Reds light one by one as the count runs down; at zero, green: go.
      ctx.fillStyle = race.countdown === 0 ? '#39d98a' : i < 3 - race.countdown ? '#e63946' : '#3a3f47';
      ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#0c0e12'; ctx.stroke();
    }
    text(ctx, race.countdown > 0 ? 'GET READY' : 'GO!', 640, 380, 54, '#ffffff', 'center');
    text(ctx, leg.name, 640, 428, 22, '#ffd23f', 'center');
  }
}

function cars_count(view) {
  return view.cars.length;
}

// ---------------------------------------------------------------- screens

function backdrop(ctx, circuit, cars) {
  ctx.fillStyle = '#05070c';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  withWorld(ctx, () => {
    ctx.drawImage(prerenderCircuit(circuit), 0, 0);
    for (const car of cars) drawCar(ctx, car);
  });
  ctx.fillStyle = 'rgba(4,6,12,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

export function drawMenu(ctx, view) {
  backdrop(ctx, view.circuit, view.cars);
  text(ctx, 'STORMWALL', 640, 148, 92, '#ffffff', 'center', 900);
  text(ctx, 'GRAND TOUR', 640, 224, 62, '#ffd23f', 'center', 900);
  text(ctx, '3 circuits · 7 named rivals · 9 garage refits · 12 feats', 640, 282, 24, '#dfe6f0', 'center', 700);
  text(ctx, 'Outrun the monsoon wall down the Meridian Coast.', 640, 318, 20, '#aeb8c6', 'center', 600);
  panel(ctx, 340, 356, 600, 196, 'rgba(8,12,20,0.82)');
  CIRCUITS.forEach((c, i) => {
    text(ctx, `LEG ${i + 1}  ${c.name}`, 372, 392 + i * 52, 21, '#ffffff');
    text(ctx, c.blurb, 372, 416 + i * 52, 14.5, '#aeb8c6', 'left', 600);
  });
  text(ctx, 'STEER ←→ · THROTTLE ↑ · BRAKE ↓ · DRIFT Space · PAUSE P', 640, 606, 19, '#dfe6f0', 'center', 700);
  const pulse = 0.72 + 0.28 * Math.sin(view.timeMs / 300);
  ctx.globalAlpha = pulse;
  text(ctx, 'CLICK OR PRESS ENTER TO RACE', 640, 664, 27, '#ffd23f', 'center');
  ctx.globalAlpha = 1;
}

export function drawLegIntro(ctx, view) {
  backdrop(ctx, view.circuit, view.cars);
  const leg = CIRCUITS[view.race.legIndex];
  text(ctx, `LEG ${view.race.legIndex + 1} OF 3`, 640, 210, 30, '#ffd23f', 'center');
  text(ctx, leg.name, 640, 282, 62, '#ffffff', 'center', 900);
  text(ctx, leg.place, 640, 336, 24, '#dfe6f0', 'center', 700);
  text(ctx, leg.blurb, 640, 380, 20, '#aeb8c6', 'center', 600);
  text(ctx, `${leg.laps} laps · 8 cars · you start last — fight through`, 640, 440, 19, '#dfe6f0', 'center', 600);
  text(ctx, 'CLICK OR PRESS ENTER', 640, 540, 24, '#ffd23f', 'center');
}

export function drawGarage(ctx, view) {
  ctx.fillStyle = '#0a0e16';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  text(ctx, 'GARAGE', 40, 52, 44, '#ffffff');
  text(ctx, `CREDITS  ${view.credits}`, 1240, 52, 30, '#ffd23f', 'right');
  text(ctx, `After leg ${view.race.legIndex + 1} — spend winnings before the next start`, 40, 92, 17, '#aeb8c6', 'left', 600);

  // The car, large, with its current refit levels as stat bars.
  const big = { ...view.player, x: 248, y: 282, angle: -0.38, lateralSpeed: 0, forwardSpeed: 0, braking: false };
  drawCar(ctx, big, 4.3);
  text(ctx, 'MERIDIAN GT — YOUR CAR', 248, 424, 20, '#ffffff', 'center', 700);
  view.refitRows.forEach((row, i) => {
    const y = 448 + i * 22;
    text(ctx, row.name, 92, y, 14.5, '#aeb8c6', 'left', 700);
    for (let lv = 0; lv < 3; lv++) {
      ctx.fillStyle = lv < row.level ? '#39d98a' : 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.roundRect(212 + lv * 42, y - 7, 34, 14, 4); ctx.fill();
    }
  });

  // Refit rows with buy buttons.
  view.refitRows.forEach((row, i) => {
    const y = 150 + i * 96;
    panel(ctx, 520, y - 38, 720, 84, 'rgba(16,22,34,0.9)');
    text(ctx, row.name, 544, y - 8, 23, '#ffffff');
    text(ctx, row.desc, 544, y + 20, 14.5, '#aeb8c6', 'left', 600);
    for (let lv = 0; lv < 3; lv++) {
      ctx.fillStyle = lv < row.level ? '#39d98a' : 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.roundRect(800 + lv * 44, y - 16, 36, 18, 4); ctx.fill();
    }
    if (row.level >= 3) {
      text(ctx, 'MAX', 1090, y, 20, '#39d98a', 'center');
    } else {
      const afford = view.credits >= row.cost;
      ctx.fillStyle = afford ? '#e63946' : 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.roundRect(1010, y - 20, 150, 40, 8); ctx.fill();
      text(ctx, `BUY ${row.cost}`, 1085, y + 1, 18, '#ffffff', 'center');
    }
    row.button = { x: 1010, y: y - 20, w: 150, h: 40 };
  });

  // Feats: twelve cells, earned ones lit.
  text(ctx, 'FEATS', 40, 512, 22, '#ffffff');
  FEATS.forEach((f, i) => {
    const col = i % 4;
    const rowI = Math.floor(i / 4);
    const x = 40 + col * 300;
    const y = 548 + rowI * 62;
    const earned = view.feats.has(f.id);
    panel(ctx, x, y - 24, 284, 52, earned ? 'rgba(57,217,138,0.16)' : 'rgba(16,22,34,0.75)');
    text(ctx, earned ? `★ ${f.name}` : f.name, x + 14, y - 6, 15.5, earned ? '#39d98a' : '#8b96a6', 'left', 700);
    text(ctx, f.desc, x + 14, y + 15, 12.5, '#aeb8c6', 'left', 600);
  });

  // Tour standings so far, two rows of four so nothing runs off the edge.
  const names = view.standings.map((s, i) => `${i + 1}. ${s.name} — ${s.points} pts`);
  text(ctx, names.slice(0, 4).join('     '), 40, 736, 15.5, '#dfe6f0', 'left', 600);
  text(ctx, names.slice(4).join('     '), 40, 764, 15.5, '#dfe6f0', 'left', 600);
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.roundRect(1030, 700, 210, 52, 9); ctx.fill();
  text(ctx, view.lastLeg ? 'FINISH TOUR' : 'NEXT LEG →', 1135, 727, 20, '#ffffff', 'center');
  view.continueButton = { x: 1030, y: 700, w: 210, h: 52 };
}

export function drawLegResults(ctx, view) {
  backdrop(ctx, view.circuit, view.cars);
  const leg = CIRCUITS[view.race.legIndex];
  text(ctx, `${leg.name} — RESULTS`, 640, 108, 40, '#ffffff', 'center', 900);
  panel(ctx, 290, 150, 700, 8 * 52 + 30, 'rgba(8,12,20,0.85)');
  view.results.forEach((r, i) => {
    const y = 186 + i * 52;
    if (r.isPlayer) {
      ctx.fillStyle = 'rgba(230,57,70,0.3)';
      ctx.beginPath(); ctx.roundRect(306, y - 21, 668, 42, 7); ctx.fill();
    }
    ctx.fillStyle = r.driver.color;
    ctx.fillRect(322, y - 10, 18, 18);
    text(ctx, `${i + 1}`, 366, y, 21, '#ffffff');
    text(ctx, r.isPlayer ? 'YOU' : r.driver.name, 396, y, 19, '#eef1f6', 'left', 700);
    text(ctx, r.finished ? fmtTime(r.finishTime) : 'DNF', 700, y, 17, '#aeb8c6', 'left', 600);
    text(ctx, `+${r.points} pts`, 830, y, 17, '#ffd23f', 'left', 700);
    text(ctx, `+${r.credits} cr`, 916, y, 17, '#39d98a', 'left', 700);
  });
  text(ctx, `Your best lap ${fmtTime(view.player.bestLap)} · grid pays the garage`, 640, 640, 18, '#dfe6f0', 'center', 600);
  text(ctx, 'CLICK OR PRESS ENTER FOR THE GARAGE', 640, 690, 22, '#ffd23f', 'center');
}

export function drawTourEnd(ctx, view) {
  backdrop(ctx, view.circuit, view.cars);
  const won = view.standings[0]?.isPlayer;
  text(ctx, won ? 'TOUR CHAMPION' : 'TOUR COMPLETE', 640, 130, 58, won ? '#ffd23f' : '#ffffff', 'center', 900);
  text(ctx, won ? 'You outran the stormwall — the Meridian Coast is yours.' : `${view.standings[0]?.name ?? ''} takes the tour. The storm keeps the coast — this time.`, 640, 182, 20, '#dfe6f0', 'center', 600);
  panel(ctx, 340, 226, 600, 8 * 44 + 26, 'rgba(8,12,20,0.85)');
  view.standings.forEach((s, i) => {
    const y = 258 + i * 44;
    if (s.isPlayer) {
      ctx.fillStyle = 'rgba(230,57,70,0.3)';
      ctx.beginPath(); ctx.roundRect(354, y - 18, 572, 36, 7); ctx.fill();
    }
    text(ctx, `${i + 1}`, 386, y, 19, '#ffffff');
    text(ctx, s.isPlayer ? 'YOU' : s.name, 420, y, 18, '#eef1f6', 'left', 700);
    text(ctx, `${s.points} pts`, 890, y, 18, '#ffd23f', 'right', 700);
  });
  text(ctx, `Feats earned: ${view.feats.size} of ${FEATS.length}`, 640, 640, 20, '#39d98a', 'center', 700);
  text(ctx, 'CLICK OR PRESS ENTER TO RACE THE TOUR AGAIN', 640, 692, 21, '#ffd23f', 'center');
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4,6,10,0.6)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  text(ctx, 'PAUSED', 640, 380, 54, '#ffffff', 'center', 900);
  text(ctx, 'P or Esc to resume', 640, 436, 20, '#aeb8c6', 'center', 600);
}
