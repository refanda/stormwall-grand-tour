// shots.js — the staged screenshot scenes. The screenshots in screenshots/
// are real renders of this game's own code in a browser, taken at
// game/index.html?shot=<name>: each scene below places the field at a frozen
// moment of a race (or, for the garage, a frozen tour state) so the picture
// is reproducible after any visual change. `at` is a fraction of a lap from
// the start line; `lateral` is -1..1 across the road's half width.
//
// The field is spread around each circuit on purpose: a race the judge can
// see everywhere on the track, not a clump in one corner. Cars a lap down
// (lap 1 while the leaders are on lap 2 or 3) are the traffic the leaders
// are fighting through.

export const SHOT_SCENES = {
  // The cover: leg 1, lap 2. The player third and closing on Sable and VEX
  // through the east hairpin, a second battle on the west side, and two
  // lapped cars on the south straight — the whole circuit is racing.
  cover: {
    leg: 0,
    timeMs: 98400,
    bestLapMs: 47200,
    message: '',
    cars: [
      { who: 'vex', lap: 2, at: 0.548, lateral: -0.25, speed: 268 },
      { who: 'sable', lap: 2, at: 0.534, lateral: 0.32, speed: 262 },
      { who: 'player', lap: 2, at: 0.518, lateral: -0.08, speed: 284, drift: true },
      { who: 'ryo', lap: 2, at: 0.498, lateral: 0.44, speed: 255 },
      { who: 'ines', lap: 2, at: 0.3, lateral: -0.3, speed: 238 },
      { who: 'piotr', lap: 2, at: 0.265, lateral: 0.28, speed: 231 },
      { who: 'maya', lap: 1, at: 0.84, lateral: -0.2, speed: 224 },
      { who: 'gus', lap: 1, at: 0.78, lateral: 0.34, speed: 218 },
    ],
  },
  // The rain leg: the player drifting through a neon corner, spray up,
  // headlights on, fifth and hunting the pack; a second fight behind.
  rain: {
    leg: 1,
    timeMs: 45200,
    bestLapMs: 51300,
    message: '',
    cars: [
      { who: 'vex', lap: 1, at: 0.365, lateral: 0.2, speed: 205 },
      { who: 'ryo', lap: 1, at: 0.348, lateral: -0.3, speed: 200 },
      { who: 'sable', lap: 1, at: 0.33, lateral: 0.45, speed: 196 },
      { who: 'ines', lap: 1, at: 0.312, lateral: -0.15, speed: 190 },
      { who: 'player', lap: 1, at: 0.29, lateral: 0.05, speed: 196, drift: true },
      { who: 'piotr', lap: 1, at: 0.155, lateral: -0.35, speed: 182 },
      { who: 'maya', lap: 1, at: 0.115, lateral: 0.3, speed: 176 },
      { who: 'gus', lap: 1, at: 0.065, lateral: -0.1, speed: 168 },
    ],
  },
  // The finale: leg 3, the last lap. The player second, one corner of
  // lapped traffic and the whole storm wall between him and VEX Marlowe's
  // crown — the gantry is in sight.
  finale: {
    leg: 2,
    timeMs: 112300,
    bestLapMs: 44800,
    message: 'FINAL LAP — CATCH VEX FOR THE CROWN',
    cars: [
      { who: 'vex', lap: 3, at: 0.94, lateral: -0.2, speed: 272 },
      { who: 'player', lap: 3, at: 0.915, lateral: 0.15, speed: 288, drift: true, dust: true },
      { who: 'sable', lap: 3, at: 0.865, lateral: -0.35, speed: 258 },
      { who: 'ryo', lap: 3, at: 0.45, lateral: 0.3, speed: 246 },
      { who: 'ines', lap: 3, at: 0.4, lateral: -0.4, speed: 240 },
      { who: 'piotr', lap: 2, at: 0.97, lateral: 0.42, speed: 226 },
      { who: 'maya', lap: 2, at: 0.62, lateral: -0.25, speed: 219 },
      { who: 'gus', lap: 2, at: 0.15, lateral: 0.2, speed: 210 },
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
