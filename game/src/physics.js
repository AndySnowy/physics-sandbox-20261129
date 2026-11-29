// Tumbleworks verlet engine: points, distance constraints, circle collisions.
// No external library — the whole sim is written here so the dossier stays ours.
import { WORLD } from './config.js';

// A point: position now, position last step, inverse mass, collision radius.
export function makePoint(x, y, opts = {}) {
  const mass = opts.mass ?? 1;
  return {
    x, y, ox: x, oy: y,
    inv: opts.fixed ? 0 : 1 / mass,
    r: opts.r ?? 0,
    fixed: !!opts.fixed,
    part: opts.part ?? null,
    kind: opts.kind ?? 'point',
  };
}

// A distance constraint between two points. stress is recomputed every solve.
export function makeConstraint(a, b, opts = {}) {
  const rest = opts.rest ?? Math.hypot(b.x - a.x, b.y - a.y);
  return { a, b, rest, stiff: opts.stiff ?? 1, breakAt: opts.breakAt ?? 0.99,
           kind: opts.kind ?? 'rod', stress: 0, dead: false };
}

export class Engine {
  constructor() {
    this.points = [];
    this.constraints = [];
    this.blocks = [];    // solid boxes: {cx, cy, angle, half, part}
    this.broken = [];   // constraints snapped this step: {x, y, kind}
    this.impacts = [];  // hard ground hits this step: {x, y, v}
  }

  addPoint(p) { this.points.push(p); return p; }
  addConstraint(c) { this.constraints.push(c); return c; }

  // Register the solid blocks for this step (called by the world each step).
  setBlocks(blocks) { this.blocks = blocks; }

  step() {
    this.broken.length = 0;
    this.impacts.length = 0;
    const g = WORLD.gravityOn === false ? 0 : WORLD.gravity;
    for (let s = 0; s < WORLD.substeps; s++) {
      // Integrate: verlet with damping and gravity.
      for (const p of this.points) {
        if (p.inv === 0) continue;
        const vx = (p.x - p.ox) * WORLD.damping;
        const vy = (p.y - p.oy) * WORLD.damping;
        p.ox = p.x; p.oy = p.y;
        p.x += vx;
        p.y += vy + g;
      }
      // Solve constraints several times for a stiff, stable structure.
      for (let i = 0; i < WORLD.iterations; i++) this.solveConstraints();
      this.collide();
    }
    // Snap constraints stretched past their breaking point.
    for (const c of this.constraints) {
      if (c.dead) continue;
      if (c.stress > c.breakAt) {
        c.dead = true;
        this.broken.push({ x: (c.a.x + c.b.x) / 2, y: (c.a.y + c.b.y) / 2, kind: c.kind });
      }
    }
    if (this.constraints.some((c) => c.dead)) {
      this.constraints = this.constraints.filter((c) => !c.dead);
    }
  }

  solveConstraints() {
    for (const c of this.constraints) {
      if (c.dead) continue;
      const { a, b } = c;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.0001;
      const w = a.inv + b.inv;
      if (w === 0) continue;
      const diff = (d - c.rest) / d;
      const corr = diff * c.stiff / w;
      a.x += dx * corr * a.inv;
      a.y += dy * corr * a.inv;
      b.x -= dx * corr * b.inv;
      b.y -= dy * corr * b.inv;
      c.stress = Math.abs(d - c.rest) / c.rest;
    }
  }

  collide() {
    const { width, groundY } = WORLD;
    for (const p of this.points) {
      if (p.inv === 0) continue;
      const r = p.r;
      // Ground (the pit is handled by the world: points over the gap keep falling).
      const gy = groundYAt(p.x);
      if (p.y + r > gy) {
        const vy = p.y - p.oy;
        if (vy > 3.2) this.impacts.push({ x: p.x, y: gy, v: vy });
        p.y = gy - r;
        p.ox = p.x - (p.x - p.ox) * 0.55; // ground friction
      }
      if (p.x - r < 0) { p.x = r; }
      if (p.x + r > width) { p.x = width - r; }
      if (p.y - r < 0) { p.y = r; p.oy = p.y; }
    }
    // Circle-circle collisions between points with a radius.
    const pts = this.points;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      if (a.r <= 0 || a.inv === 0) continue;
      for (let j = i + 1; j < pts.length; j++) {
        const b = pts[j];
        if (b.r <= 0 || b.inv === 0) continue;
        if (a.part === b.part) continue; // same part never self-collides
        const dx = b.x - a.x, dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const push = (min - d) / d;
        const w = a.inv + b.inv;
        a.x -= dx * push * (a.inv / w);
        a.y -= dy * push * (a.inv / w);
        b.x += dx * push * (b.inv / w);
        b.y += dy * push * (b.inv / w);
      }
    }
    // Solid blocks: foreign points are pushed out of each block's box, so
    // blocks stack, balls roll on them and beams rest on them. The push is
    // applied to the WHOLE foreign part — a rigid body must move as one, or
    // its own constraints fight the correction and it sinks through. The push
    // is split two ways by inverse mass, gated by the point's speed: a resting
    // corner stacks quietly, a fast wrecking ball shoves the whole tower.
    for (const b of this.blocks) {
      const cos = Math.cos(-b.angle), sin = Math.sin(-b.angle);
      const cosA = Math.cos(b.angle), sinA = Math.sin(b.angle);
      let blockInv = 0;
      for (const q of b.part.points) blockInv += q.inv;
      // Deepest push per foreign part (several of its points may be inside).
      const best = new Map();
      for (const p of pts) {
        if (p.part === b.part || p.inv === 0) continue;
        const dx = p.x - b.cx, dy = p.y - b.cy;
        const lx = dx * cos - dy * sin;
        const ly = dx * sin + dy * cos;
        const h = b.half + p.r;
        // A point exactly ON a face counts as contact (strict >): with >= a
        // stacked corner at lx == +-29 was skipped forever and fell through.
        if (Math.abs(lx) > h || Math.abs(ly) > h) continue;
        const px = h - Math.abs(lx);
        const py = h - Math.abs(ly);
        let ox = 0, oy = 0;
        // A point exactly on a side face has px == 0: pushing along x does
        // nothing and it slides through the box — push along y instead.
        if (px <= 0.01 || py < px) { oy = (ly < 0 ? -py : py); }
        else { ox = (lx < 0 ? -px : px); }
        if (ox === 0 && oy === 0) continue;
        // Rotate the push-out back to world space.
        const wx = ox * cosA - oy * sinA;
        const wy = ox * sinA + oy * cosA;
        const mag = Math.abs(wx) + Math.abs(wy);
        const cur = best.get(p.part);
        if (!cur || mag > cur.mag) best.set(p.part, { wx, wy, mag, p });
      }
      for (const { wx, wy, p } of best.values()) {
        const wSum = p.inv + blockInv;
        const speed = Math.hypot(p.x - p.ox, p.y - p.oy);
        const k = Math.max(0, Math.min(1, (speed - 0.5) / 6));
        const pMove = 1 - k * (blockInv / wSum);
        for (const q of p.part.points) {
          if (q.inv === 0) continue; // never drag a pinned nail along
          q.x += wx * pMove;
          q.y += wy * pMove;
        }
        for (const q of b.part.points) {
          q.x -= wx * k * q.inv / wSum;
          q.y -= wy * k * q.inv / wSum;
        }
      }
    }
  }
}

// Ground height at x: the bridge gap is a pit (points fall through to the pit floor).
let gap = null;
export function setGap(g) { gap = g; }
export function groundYAt(x) {
  if (gap && x > gap.x0 && x < gap.x1) return WORLD.groundY + 100; // pit floor
  return WORLD.groundY;
}
