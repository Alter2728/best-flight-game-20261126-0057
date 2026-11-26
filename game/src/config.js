// Skylark Isles — world constants, flight tuning and the three sorties.
export const WORLD = {
  size: 5200,          // terrain spans -2600..2600 on x and z
  grid: 160,           // terrain mesh resolution
  waterY: 0,           // sea level
  ceiling: 900,        // soft altitude ceiling in metres
};

export const RUNWAY = {
  x: -1150, z: 620,    // centre of the strip on the south-west coast
  heading: 0.62,       // radians, strip direction
  length: 520,
  width: 34,
  y: 6,                // flattened strip height
};

export const PLANE = {
  minSpeed: 16,        // stall speed, m/s
  maxSpeed: 96,
  cruiseThrottle: 0.62,
  turnRate: 0.85,      // rad/s at full bank
  pitchRate: 0.62,
  rollRate: 2.4,
  fuelBurn: 0.55,      // percent per second at full throttle
};

export const MISSIONS = [
  {
    id: 'ring-run',
    name: 'Ring Run',
    brief: 'Thread all 8 sky rings around the island, then land back on the strip.',
    timeLimit: 240,
    rings: [
      [-1150, 90, -40], [-820, 150, -520], [-260, 210, -880], [420, 180, -820],
      [940, 230, -300], [1080, 160, 380], [520, 120, 900], [-180, 95, 1010],
    ],
    ringRadius: 26,
    landToFinish: true,
  },
  {
    id: 'canyon-dash',
    name: 'Canyon Dash',
    brief: 'Low and fast: 6 tight rings through the volcanic canyon. Watch the walls.',
    timeLimit: 150,
    rings: [
      [-1150, 70, -120], [-700, 85, -430], [-330, 120, -640], [60, 105, -560],
      [430, 80, -380], [760, 70, -90],
    ],
    ringRadius: 19,
    landToFinish: false,
  },
  {
    id: 'mail-run',
    name: 'Island Mail',
    brief: 'Deliver the post: fly the 5 beacon rings over the villages, then land.',
    timeLimit: 300,
    rings: [
      [-1150, 80, 120], [-520, 130, 520], [120, 170, 760], [700, 140, 420], [980, 110, -160],
    ],
    ringRadius: 30,
    landToFinish: true,
  },
];

export const SCORE = {
  ring: 250,
  ringCentred: 120,    // bonus for a dead-centre pass
  landingSmooth: 600,
  landingFirm: 300,
  timeBonusPerSecond: 4,
};
