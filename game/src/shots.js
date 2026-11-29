// Tumbleworks screenshot scenes: deterministic seeded setups for the 4 shots.
// Each scene builds a fixed world, runs a fixed number of physics steps, then
// freezes — so every capture of the same shot is the same image.
import { mulberry32 } from './config.js';
import { makeBeam, makeBlock, makeWheel, makeBall, makeRope, makeWrecker } from './parts.js';

function jitter(rng, v) { return (rng() - 0.5) * v; }

// 1-cover: a busy build scene — steel truss bridge, tower, balls rolling.
function cover(world) {
  const rng = mulberry32(7);
  world.setChallenge('bridge');
  // Steel truss bridge: 40px deck segments across the gap, diagonals to a top chord.
  const deck = [520, 560, 600, 640, 680, 720, 760, 800];
  for (let i = 0; i < deck.length - 1; i++) {
    world.addPart(makeBeam(world.engine, deck[i], 620, deck[i + 1], 620, 'steel', 25));
  }
  world.addPart(makeBeam(world.engine, 520, 620, 600, 565, 'steel', 25));
  world.addPart(makeBeam(world.engine, 600, 565, 640, 620, 'steel', 25));
  world.addPart(makeBeam(world.engine, 640, 620, 720, 565, 'steel', 25));
  world.addPart(makeBeam(world.engine, 720, 565, 800, 620, 'steel', 25));
  world.addPart(makeBeam(world.engine, 600, 565, 720, 565, 'steel', 25));
  // A small tower on the left platform, beam across its top corners.
  world.addPart(makeBlock(world.engine, 300 + jitter(rng, 6), 590));
  world.addPart(makeBlock(world.engine, 300 + jitter(rng, 6), 532));
  world.addPart(makeBeam(world.engine, 271, 503, 329, 503, 'beam', 25));
  // Balls in motion.
  world.addPart(makeBall(world.engine, 180, 480, 2.2));
  world.addPart(makeBall(world.engine, 420, 420, 1.4));
  world.addPart(makeWheel(world.engine, 880, 560));
  world.addPart(makeWrecker(world.engine, 1060, 300));
  // A ghost beam being placed, mid-air.
  world.shotGhost = { kind: 'beam', x1: 760, y1: 520, x2: 860, y2: 470 };
  return 150;
}

// 2-collapse: a tall tower mid-fall — beams snapping, debris, dust.
function collapse(world) {
  const rng = mulberry32(21);
  world.setChallenge('tower');
  // A tower of four blocks with a beam across the third, leaning slightly.
  let y = 620;
  for (let i = 0; i < 4; i++) {
    world.addPart(makeBlock(world.engine, 640 + jitter(rng, 8) + i * 3, y - 29));
    y -= 58;
  }
  // Beam across the top corners of the third block.
  world.addPart(makeBeam(world.engine, 611, 446, 669, 446, 'beam', 25));
  // A wrecking ball swings in from the right and hits the tower mid-height.
  world.addPart(makeWrecker(world.engine, 900, 260));
  const ball = makeBall(world.engine, 820, 250, -5);
  world.addPart(ball);
  return 40;
}

// 3-toolbar: the build tools on show — parts laid out, ghost preview placing.
function toolbar(world) {
  const rng = mulberry32(42);
  world.setChallenge('sandbox');
  // Two blocks side by side, a beam resting across their top corners.
  world.addPart(makeBlock(world.engine, 540 + jitter(rng, 4), 590));
  world.addPart(makeBlock(world.engine, 620 + jitter(rng, 4), 590));
  world.addPart(makeBeam(world.engine, 511, 561, 649, 561, 'beam', 25));
  world.addPart(makeWheel(world.engine, 760, 590));
  world.addPart(makeBall(world.engine, 880, 560));
  world.addPart(makeRope(world.engine, 1020, 120, 1020, 300));
  world.shotGhost = { kind: 'beam', x1: 540, y1: 470, x2: 660, y2: 420 };
  return 60;
}

// 4-result: the payoff — a vehicle just past the finish flag, goal banner,
// score up. The machine is frozen mid-celebration, wheels past the line.
function result(world) {
  world.setChallenge('vehicle');
  // A little wheeled machine: two wheels, a steel chassis, a block on top,
  // parked just past the flag. Beams snap onto the wheel points and the
  // block's bottom corners, so the machine holds together as one.
  const w1 = makeWheel(world.engine, 1150, 592);
  const w2 = makeWheel(world.engine, 1240, 592);
  world.addPart(w1);
  world.addPart(w2);
  world.addPart(makeBlock(world.engine, 1195, 500));
  world.addPart(makeBeam(world.engine, 1150, 592, 1166, 529, 'steel', 30, true));
  world.addPart(makeBeam(world.engine, 1240, 592, 1224, 529, 'steel', 30, true));
  world.addPart(makeBeam(world.engine, 1150, 592, 1240, 592, 'steel', 30, true));
  world.score = 150;
  world.vehicleDone = true; // already crossed: checkGoals must not pay again
  world.showBanner('FINISH!', '+150 — your machine crossed!');
  world.bannerUntil = 1e9; // keep the banner up for the shot
  return 40;
}

const SCENES = { cover, collapse, toolbar, result };

// Build the scene, run a fixed number of steps, freeze the sim.
export function applyShot(world, name, seed = 1) {
  const setup = SCENES[name] || SCENES.cover;
  const steps = setup(world, seed);
  world.rng = mulberry32(seed * 1000 + 7);
  for (let i = 0; i < steps; i++) world.step();
  world.paused = true;
  return steps;
}
