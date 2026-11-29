// Tumbleworks world: the sim state, challenges, scoring and particles.
import { WORLD, CHALLENGES, mulberry32 } from './config.js';
import { Engine, setGap, groundYAt } from './physics.js';
import { makeBall, makeWheel, removePart } from './parts.js';

export class World {
  constructor() {
    this.engine = new Engine();
    this.parts = [];
    this.particles = [];
    this.mode = 'sandbox';
    this.score = 0;
    this.best = 0;          // tower best height
    this.paused = false;
    this.gravityOn = true;
    this.drive = false;     // vehicle motors on
    this.time = 0;
    this.banner = null;
    this.bannerUntil = 0;
    this.bridgeDone = false;
    this.vehicleDone = false;
    this.rng = mulberry32(20261129);
    setGap(null);
    this.decor = this.makeDecor();
  }

  makeDecor() {
    const rng = mulberry32(99);
    const speckles = [];
    for (let i = 0; i < 220; i++) {
      speckles.push({ x: rng() * WORLD.width, y: WORLD.groundY + 8 + rng() * 88,
                      r: 1 + rng() * 2.4, shade: rng() });
    }
    const clouds = [];
    for (let i = 0; i < 6; i++) {
      clouds.push({ x: rng() * WORLD.width, y: 40 + rng() * 120,
                    s: 0.6 + rng() * 0.9, v: 0.08 + rng() * 0.12 });
    }
    return { speckles, clouds };
  }

  setChallenge(name) {
    this.mode = name;
    this.clear();
    const def = CHALLENGES[name];
    if (name === 'bridge') {
      setGap(def.gap);
      this.goalText = def.goal;
    } else {
      setGap(null);
      this.goalText = def.goal;
    }
    this.bridgeDone = false;
    this.vehicleDone = false;
  }

  clear() {
    this.engine = new Engine();
    this.parts = [];
    this.particles = [];
    this.score = 0;
    this.best = 0;
    this.banner = null;
    // Clearing the world resets goal completion too, so the HUD
    // never shows a stale "held/finished" line on a fresh build.
    this.bridgeDone = false;
    this.vehicleDone = false;
  }

  addPart(part) {
    if (part) this.parts.push(part);
    return part;
  }

  deletePart(part) {
    removePart(this.engine, part);
    this.parts = this.parts.filter((p) => p !== part);
  }

  // A ball rolls in from the left platform (bridge challenge).
  rollBall() {
    const def = CHALLENGES.bridge;
    const ball = makeBall(this.engine, def.ballStart.x, def.ballStart.y, 3.4);
    this.parts.push(ball);
    return ball;
  }

  showBanner(text, sub = '') {
    this.banner = { text, sub };
    this.bannerUntil = this.time + 180; // 3 seconds at 60fps
  }

  spawnDust(x, y, n = 6, kind = 'dust') {
    for (let i = 0; i < n; i++) {
      if (this.particles.length >= WORLD.maxParticles) return;
      const a = this.rng() * Math.PI * 2;
      const v = 0.5 + this.rng() * 2;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6,
        life: 30 + this.rng() * 30, kind });
    }
  }

  step() {
    if (this.paused) return;
    this.time++;
    WORLD.gravityOn = this.gravityOn;
    // Solid-block descriptors from the current parts, for the engine.
    const blocks = [];
    for (const part of this.parts) {
      if (part.kind !== 'block' || part.points.length < 4) continue;
      const [a, b] = part.points; // corners 0,1 (midpoints sit at indices 4..7)
      const cx = (part.points[0].x + part.points[1].x + part.points[2].x + part.points[3].x) / 4;
      const cy = (part.points[0].y + part.points[1].y + part.points[2].y + part.points[3].y) / 4;
      blocks.push({ cx, cy, angle: Math.atan2(b.y - a.y, b.x - a.x),
                    half: 29, part });
    }
    this.engine.setBlocks(blocks);
    // Drive: motors push wheels to the right (gentle: terminal ~5 px/frame).
    if (this.drive) {
      for (const part of this.parts) {
        if (part.kind !== 'wheel') continue;
        for (const p of part.points) {
          if (p.inv === 0) continue;
          p.ox -= 0.05; // inject rightward velocity
          part.spin = (part.spin || 0) + 0.12;
        }
      }
    }
    this.engine.step();
    // Breaks make debris and dust; hard hits puff dust and thud.
    for (const b of this.engine.broken) {
      this.spawnDust(b.x, b.y, 10, 'splinter');
      this.spawnDust(b.x, b.y, 6, 'dust');
    }
    for (const hit of this.engine.impacts) this.spawnDust(hit.x, hit.y, 3, 'dust');
    // Particles drift and fade.
    for (const pt of this.particles) {
      pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.06; pt.life--;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    if (this.banner && this.time > this.bannerUntil) this.banner = null;
    this.checkGoals();
  }

  checkGoals() {
    if (this.mode === 'bridge' && !this.bridgeDone) {
      for (const part of this.parts) {
        if (part.kind !== 'ball') continue;
        const p = part.points[0];
        if (p.x > CHALLENGES.bridge.finishX && p.y > WORLD.groundY - 80) {
          this.bridgeDone = true;
          this.score += CHALLENGES.bridge.reward;
          this.showBanner('BRIDGE HELD!', `+${CHALLENGES.bridge.reward} — the ball crossed!`);
        }
      }
    }
    if (this.mode === 'tower') {
      // Height counts structural parts only (blocks/beams), not ropes or balls.
      let top = WORLD.groundY;
      for (const part of this.parts) {
        if (!['block', 'beam', 'steel'].includes(part.kind)) continue;
        for (const p of part.points) top = Math.min(top, p.y);
      }
      const height = Math.max(0, WORLD.groundY - top);
      if (height > this.best) this.best = Math.round(height);
    }
    if (this.mode === 'vehicle' && !this.vehicleDone) {
      for (const part of this.parts) {
        if (part.kind !== 'wheel') continue;
        if (part.points[0].x > CHALLENGES.vehicle.finishX) {
          this.vehicleDone = true;
          this.score += CHALLENGES.vehicle.reward;
          this.showBanner('FINISH!', `+${CHALLENGES.vehicle.reward} — your machine crossed!`);
          break; // one crossing pays once, however many wheels are past the line
        }
      }
    }
  }

  // Tallest structure height (tower mode) for the HUD.
  towerHeight() {
    let top = WORLD.groundY;
    for (const part of this.parts) {
      if (!['block', 'beam', 'steel'].includes(part.kind)) continue;
      for (const p of part.points) top = Math.min(top, p.y);
    }
    return Math.max(0, Math.round(WORLD.groundY - top));
  }

  groundYAt(x) { return groundYAt(x); }
}
