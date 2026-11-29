// Tumbleworks part factory: every placeable part is built from engine points
// and constraints, so the whole game is one consistent physics sim.
import { PARTS } from './config.js';
import { makePoint, makeConstraint } from './physics.js';

let nextId = 1;

// Attach a point to the nearest existing free joint (snap), else a fresh point.
// Rollers (balls/wheels) are skipped unless allowRollers: a beam end should not
// accidentally weld itself to a rolling ball, but a vehicle chassis must attach.
function jointAt(engine, x, y, snapR, allowRollers = false) {
  let best = null, bestD = snapR;
  for (const p of engine.points) {
    if ((p.kind === 'ball' || p.kind === 'wheel') && !allowRollers) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { best = p; bestD = d; }
  }
  return best;
}

function newPart(kind) {
  return { id: nextId++, kind, points: [], constraints: [], angle: 0, spin: 0 };
}

// A beam (wood or steel): two joints joined by one strong rod.
export function makeBeam(engine, x1, y1, x2, y2, kind = 'beam', snapR = 0, allowRollers = false) {
  const def = PARTS[kind];
  const part = newPart(kind);
  let a = snapR ? jointAt(engine, x1, y1, snapR, allowRollers) : null;
  let b = snapR ? jointAt(engine, x2, y2, snapR, allowRollers) : null;
  if (!a) a = engine.addPoint(makePoint(x1, y1, { mass: def.mass, r: 6, part, kind }));
  if (!b) b = engine.addPoint(makePoint(x2, y2, { mass: def.mass, r: 6, part, kind }));
  if (a === b) return null;
  const c = engine.addConstraint(makeConstraint(a, b, {
    rest: Math.hypot(x2 - x1, y2 - y1), stiff: 1, breakAt: def.breakAt, kind }));
  part.points.push(a, b);
  part.constraints.push(c);
  return part;
}

// A block: four joints, edges plus both diagonals — near-rigid.
export function makeBlock(engine, cx, cy, size = PARTS.block.size, angle = 0) {
  const def = PARTS.block;
  const part = newPart('block');
  const h = size / 2;
  const cs = Math.cos(angle), sn = Math.sin(angle);
  const corners = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([dx, dy]) =>
    engine.addPoint(makePoint(cx + dx * cs - dy * sn, cy + dx * sn + dy * cs,
      { mass: def.mass, part, kind: 'block' })));
  part.points.push(...corners);
  const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
  for (const [i, j] of edges) {
    part.constraints.push(engine.addConstraint(makeConstraint(corners[i], corners[j], {
      stiff: 1, breakAt: def.breakAt, kind: 'block' })));
  }
  // Edge midpoints: extra contact points so a block resting slightly
  // off-centre still sits on its face instead of tipping on one corner.
  const mids = [[0, 1], [1, 2], [2, 3], [3, 0]].map(([i, j]) => {
    const p = engine.addPoint(makePoint((corners[i].x + corners[j].x) / 2,
      (corners[i].y + corners[j].y) / 2, { mass: def.mass, part, kind: 'block' }));
    part.constraints.push(engine.addConstraint(makeConstraint(corners[i], p, {
      stiff: 1, breakAt: def.breakAt, kind: 'block' })));
    part.constraints.push(engine.addConstraint(makeConstraint(corners[j], p, {
      stiff: 1, breakAt: def.breakAt, kind: 'block' })));
    return p;
  });
  part.points.push(...mids);
  return part;
}

// A wheel: one rolling point with a motor flag and a visual spin angle.
export function makeWheel(engine, x, y) {
  const def = PARTS.wheel;
  const part = newPart('wheel');
  const p = engine.addPoint(makePoint(x, y, { mass: def.mass, r: def.r, part, kind: 'wheel' }));
  part.points.push(p);
  part.motor = false;
  return part;
}

// A ball: one bouncing point.
export function makeBall(engine, x, y, vx = 0) {
  const def = PARTS.ball;
  const part = newPart('ball');
  const p = engine.addPoint(makePoint(x, y, { mass: def.mass, r: def.r, part, kind: 'ball' }));
  p.ox = x - vx;
  part.points.push(p);
  return part;
}

// A rope: a chain of light points from a pinned nail to a free end.
export function makeRope(engine, x1, y1, x2, y2) {
  const def = PARTS.rope;
  const part = newPart('rope');
  const n = def.segs;
  let prev = engine.addPoint(makePoint(x1, y1, { fixed: true, part, kind: 'nail' }));
  part.points.push(prev);
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const p = engine.addPoint(makePoint(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t,
      { mass: def.mass, part, kind: 'rope' }));
    part.points.push(p);
    part.constraints.push(engine.addConstraint(makeConstraint(prev, p, {
      rest: def.seg, stiff: 1, breakAt: def.breakAt, kind: 'rope' })));
    prev = p;
  }
  return part;
}

// A spring: two joints joined by a stretchy, bouncy rod.
export function makeSpring(engine, x1, y1, x2, y2, snapR = 0) {
  const part = newPart('spring');
  let a = snapR ? jointAt(engine, x1, y1, snapR) : null;
  let b = snapR ? jointAt(engine, x2, y2, snapR) : null;
  if (!a) a = engine.addPoint(makePoint(x1, y1, { mass: PARTS.spring.mass, part, kind: 'spring' }));
  if (!b) b = engine.addPoint(makePoint(x2, y2, { mass: PARTS.spring.mass, part, kind: 'spring' }));
  if (a === b) return null;
  const c = engine.addConstraint(makeConstraint(a, b, {
    rest: Math.hypot(x2 - x1, y2 - y1) * 0.9, stiff: 0.08, breakAt: 0.99, kind: 'spring' }));
  part.points.push(a, b);
  part.constraints.push(c);
  return part;
}

// A wrecker: a heavy ball hung from a pinned rope — the demolition tool.
export function makeWrecker(engine, x, y) {
  const def = PARTS.wrecker;
  const part = newPart('wrecker');
  const anchor = engine.addPoint(makePoint(x, y - 150, { fixed: true, part, kind: 'nail' }));
  const ball = engine.addPoint(makePoint(x, y, { mass: def.mass, r: def.r, part, kind: 'wrecker' }));
  let prev = anchor;
  const segs = 5;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const p = engine.addPoint(makePoint(x, y - 150 + 150 * t, { mass: 0.3, part, kind: 'rope' }));
    part.constraints.push(engine.addConstraint(makeConstraint(prev, p, {
      rest: 30, stiff: 1, breakAt: 0.99, kind: 'rope' })));
    part.points.push(p);
    prev = p;
  }
  part.constraints.push(engine.addConstraint(makeConstraint(prev, ball, {
    rest: 30, stiff: 1, breakAt: 0.99, kind: 'rope' })));
  part.points.push(anchor, ball);
  return part;
}

// Remove a whole part from the engine.
export function removePart(engine, part) {
  engine.constraints = engine.constraints.filter((c) => !part.constraints.includes(c));
  engine.points = engine.points.filter((p) => !part.points.includes(p));
}

// Find the part whose joint or body is nearest to (x, y) within radius r.
export function partAt(parts, x, y, r = 26) {
  let best = null, bestD = r;
  for (const part of parts) {
    for (const p of part.points) {
      const d = Math.hypot(p.x - x, p.y - y) - (p.r || 0);
      if (d < bestD) { best = part; bestD = d; }
    }
  }
  return best;
}
