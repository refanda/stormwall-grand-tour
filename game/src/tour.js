// tour.js — the STORMWALL GRAND TOUR championship itself: three circuits,
// eight drivers, the garage's refits and the feats list, declared first so
// the game's data leads the file. Everything the other files need to know
// about the tour lives here as data, so the systems stay generic.

export const VIEW = { w: 1280, h: 800 };
export const LAPS_PER_LEG = 3;

// The three legs, in order. `points` are the spline control points of the
// circuit's centre line in the 1280x800 view; `halfWidth` is the road's half
// width in the same units; `grip` scales tyre grip for the surface; `theme`
// names the palette and props render.js paints for the leg.
export const CIRCUITS = [
  {
    id: 'coast',
    name: 'AZURE COAST RUN',
    place: 'Meridian Coast',
    laps: LAPS_PER_LEG,
    halfWidth: 47,
    grip: 1.0,
    theme: 'dusk',
    blurb: 'Wide sweepers above the sea. The calm before the wall.',
    points: [
      [238, 562], [178, 332], [298, 168], [560, 118], [832, 150], [1052, 118],
      [1132, 300], [1060, 468], [1122, 618], [880, 682], [598, 640], [420, 692],
    ],
  },
  {
    id: 'rain',
    name: 'NEON RAIN CITY',
    place: 'Porto Sombra, old town',
    laps: LAPS_PER_LEG,
    halfWidth: 37,
    grip: 0.78,
    theme: 'rain',
    blurb: 'Monsoon streets. Low grip, high spray, no mercy at the hairpin.',
    points: [
      [230, 602], [198, 382], [332, 300], [300, 148], [522, 190], [642, 108],
      [762, 230], [952, 158], [1102, 260], [1020, 420], [1132, 560], [950, 652],
      [760, 580], [620, 682], [428, 642],
    ],
  },
  {
    id: 'canyon',
    name: 'CANYON STORMWALL',
    place: 'Kestrel Canyon',
    laps: LAPS_PER_LEG,
    halfWidth: 33,
    grip: 0.94,
    theme: 'canyon',
    blurb: 'Narrow rock walls and the storm behind them. VEX starts on pole.',
    points: [
      [200, 622], [168, 402], [260, 220], [452, 138], [702, 180], [832, 118],
      [1082, 180], [1142, 360], [980, 432], [1062, 602], [840, 662], [640, 592],
      [468, 682], [318, 650],
    ],
  },
];

// The player: always the crimson Meridian GT, always starting last on the grid.
export const PLAYER = {
  name: 'YOU',
  car: 'Meridian GT',
  color: '#e63946',
  trim: '#ffd9dc',
  shape: 'wedge',
};

// The seven rivals. `skill` scales their top speed and cornering judgement,
// `nerve` how late they brake, `bias` the line they favour through a corner.
// VEX Marlowe is the tour champion: beat him in the canyon to take the crown.
export const RIVALS = [
  { name: 'VEX MARLOWE', car: 'Nightjar S', color: '#7b2ff7', trim: '#e6ccff', shape: 'wedge', skill: 0.995, nerve: 0.95, bias: -0.4 },
  { name: 'SABLE OKAFOR', car: 'Kestrel 4', color: '#12b5a5', trim: '#d2f5ef', shape: 'long', skill: 0.972, nerve: 0.8, bias: 0.3 },
  { name: 'RYO TANAKA', car: 'Tanaka R1', color: '#e8e8e8', trim: '#e63946', shape: 'wedge', skill: 0.965, nerve: 0.85, bias: 0.1 },
  { name: 'INES DUARTE', car: 'Duende V8', color: '#ff8c42', trim: '#4a2400', shape: 'hatch', skill: 0.958, nerve: 0.7, bias: -0.2 },
  { name: 'PIOTR NOWAK', car: 'Nowak Bora', color: '#3a86ff', trim: '#dceaff', shape: 'long', skill: 0.95, nerve: 0.65, bias: 0.45 },
  { name: 'MAYA LINDQVIST', car: 'Lindqvist Sol', color: '#ffd23f', trim: '#4d3d00', shape: 'hatch', skill: 0.943, nerve: 0.6, bias: -0.5 },
  { name: 'GUS FERREIRA', car: 'Ferreira Toro', color: '#52b788', trim: '#eafff3', shape: 'boxy', skill: 0.936, nerve: 0.55, bias: 0.2 },
];

// Garage refits: three systems, three levels each. Costs are per level;
// `apply` levels feed physics.js (top speed, grip, acceleration).
export const REFITS = [
  { id: 'engine', name: 'ENGINE', desc: '+ top speed on the straights', costs: [300, 550, 900] },
  { id: 'grip', name: 'GRIP', desc: '+ cornering bite, calmer drifts', costs: [300, 550, 900] },
  { id: 'chassis', name: 'CHASSIS', desc: '+ acceleration, faster off-track recovery', costs: [260, 500, 820] },
];

// The twelve feats. `id` is the key the race logic sets; the garage and the
// tour results read this list to show what the driving earned.
export const FEATS = [
  { id: 'first-win', name: 'FIRST BLOOD', desc: 'Win a leg' },
  { id: 'champion', name: 'TOUR CHAMPION', desc: 'Win the grand tour' },
  { id: 'drift', name: 'DRIFT ROYALTY', desc: 'Drift 400 m in one tour' },
  { id: 'overtaker', name: 'OVERTAKER', desc: 'Pass 12 cars in one tour' },
  { id: 'clean', name: 'CLEAN SHEET', desc: 'Finish a leg without leaving the road' },
  { id: 'storm', name: 'STORM SURVIVOR', desc: 'Finish the Canyon Stormwall' },
  { id: 'giant', name: 'GIANT KILLER', desc: 'Beat VEX Marlowe in a leg' },
  { id: 'photo', name: 'PHOTO FINISH', desc: 'Win a leg by under a second' },
  { id: 'lap-record', name: 'LAP RECORD', desc: 'Set the fastest lap of a leg' },
  { id: 'garage', name: 'FULL GARAGE', desc: 'Buy six refits' },
  { id: 'rain', name: 'RAIN DANCER', desc: 'Podium at Neon Rain City' },
  { id: 'comeback', name: 'COMEBACK', desc: 'Win a leg after running last' },
];

// Field size, and the points and credits a leg pays for 1st..8th.
export const FIELD_SIZE = 8;
export const LEG_POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
export const LEG_PAYOUT = [500, 380, 300, 240, 190, 150, 120, 100];
export const BEST_LAP_BONUS = 100;
