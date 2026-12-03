// shots.js — the staged screenshot scenes. The screenshots in screenshots/
// are real renders of this game's own code in a browser, taken at
// game/index.html?shot=<name>: each scene below places the field at a frozen
// moment of a race (or, for the garage, a frozen tour state) so the picture
// is reproducible after any visual change. `at` is a fraction of a lap from
// the start line; `lateral` is -1..1 across the road's half width.

export const SHOT_SCENES = {
  // The cover: leg 1, lap 2, the player third and closing on Sable and VEX
  // through the east hairpin, the whole circuit in frame.
  cover: {
    leg: 0,
    timeMs: 98400,
    bestLapMs: 47200,
    message: '',
    cars: [
      { who: 'vex', lap: 2, at: 0.548, lateral: -0.25, speed: 268 },
      { who: 'sable', lap: 2, at: 0.534, lateral: 0.32, speed: 262 },
      { who: 'player', lap: 2, at: 0.518, lateral: -0.08, speed: 284 },
      { who: 'ryo', lap: 2, at: 0.5, lateral: 0.44, speed: 255 },
      { who: 'ines', lap: 2, at: 0.484, lateral: -0.42, speed: 248 },
      { who: 'piotr', lap: 2, at: 0.466, lateral: 0.12, speed: 240 },
      { who: 'maya', lap: 2, at: 0.446, lateral: -0.22, speed: 233 },
      { who: 'gus', lap: 2, at: 0.424, lateral: 0.36, speed: 226 },
    ],
  },
  // The start: leg 3, the canyon grid under the storm wall, lights out.
  start: {
    leg: 2,
    grid: true,
    timeMs: 0,
    message: '',
    cars: [],
  },
  // The rain leg: the player drifting through a neon corner, spray up,
  // headlights on, fifth and hunting the pack.
  rain: {
    leg: 1,
    timeMs: 45200,
    bestLapMs: 51300,
    message: '',
    cars: [
      { who: 'vex', lap: 1, at: 0.362, lateral: 0.2, speed: 205 },
      { who: 'ryo', lap: 1, at: 0.344, lateral: -0.3, speed: 200 },
      { who: 'sable', lap: 1, at: 0.326, lateral: 0.45, speed: 196 },
      { who: 'ines', lap: 1, at: 0.308, lateral: -0.15, speed: 190 },
      { who: 'player', lap: 1, at: 0.288, lateral: 0.05, speed: 196, drift: true },
      { who: 'piotr', lap: 1, at: 0.264, lateral: -0.42, speed: 184 },
      { who: 'maya', lap: 1, at: 0.24, lateral: 0.3, speed: 178 },
      { who: 'gus', lap: 1, at: 0.214, lateral: -0.05, speed: 170 },
    ],
  },
  // The garage after leg 2: two engine refits, one grip, one chassis,
  // four feats lit, the tour still open.
  garage: {
    screen: 'garage',
    afterLeg: 1,
    credits: 640,
    refits: { engine: 2, grip: 1, chassis: 1 },
    feats: ['first-win', 'drift', 'overtaker', 'lap-record'],
  },
};

// Rival lookup by the short keys the scenes use.
export const SHOT_KEYS = {
  vex: 0, sable: 1, ryo: 2, ines: 3, piotr: 4, maya: 5, gus: 6,
};
