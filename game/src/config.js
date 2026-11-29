// Tumbleworks tuning: every magic number lives here so the sim stays tunable.
export const WORLD = {
  width: 1280,
  height: 720,
  groundY: 620,
  gravity: 0.34,
  damping: 0.995,
  substeps: 2,
  iterations: 5,
  snapRadius: 22,
  maxParticles: 320,
};

// Part catalogue: mass, strength and look per part kind.
export const PARTS = {
  beam:   { label: 'Beam',   key: '1', len: 92,  mass: 1.0, breakAt: 0.14, color: '#b57e3e', edge: '#7d5423' },
  steel:  { label: 'Steel',  key: '2', len: 92,  mass: 2.1, breakAt: 0.34, color: '#9aa5b1', edge: '#5d6874' },
  block:  { label: 'Block',  key: '3', size: 58, mass: 2.0, breakAt: 0.22, color: '#c98f4e', edge: '#8a5f2c' },
  wheel:  { label: 'Wheel',  key: '4', r: 27,    mass: 2.6, breakAt: 0.99, color: '#2e3440', edge: '#151a22' },
  ball:   { label: 'Ball',   key: '5', r: 16,    mass: 1.0, breakAt: 0.99, color: '#e05252', edge: '#8f2a2a' },
  rope:   { label: 'Rope',   key: '6', seg: 17,  segs: 6,   mass: 0.25, breakAt: 0.20, color: '#d8c49a', edge: '#a68f5f' },
  spring: { label: 'Spring', key: '7', len: 110, mass: 0.6, breakAt: 0.99, color: '#7fc4ff', edge: '#3f7fb8' },
  wrecker:{ label: 'Wrecker',key: '8', r: 30,    mass: 9.0, breakAt: 0.99, color: '#3a3f47', edge: '#1c2026' },
};

// Challenge definitions: what the player must do and what it pays.
export const CHALLENGES = {
  sandbox: { label: 'Sandbox', goal: 'Free play — build anything', reward: 0 },
  bridge:  { label: 'Bridge',  goal: 'Span the gap — roll a ball across!', reward: 100,
             gap: { x0: 560, x1: 768 }, ballStart: { x: 120, y: 540 }, finishX: 800 },
  tower:   { label: 'Tower',   goal: 'Build as tall as you can — don\'t let it fall', reward: 50,
             base: { x0: 540, x1: 740 } },
  vehicle: { label: 'Vehicle', goal: 'Build a wheeled machine — drive past the flag!', reward: 150,
             startX: 120, finishX: 1130 },
};

// Deterministic RNG (mulberry32) for seeded scenes and decor.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
