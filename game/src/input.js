// Tumbleworks input: mouse placement with ghost preview, snap, keyboard shortcuts.
import { WORLD, PARTS } from './config.js';
import { makeBeam, makeBlock, makeWheel, makeBall, makeRope, makeSpring,
         makeWrecker, partAt } from './parts.js';

const TOOL_KEYS = { beam: 'beam', steel: 'steel', block: 'block', wheel: 'wheel',
  ball: 'ball', rope: 'rope', spring: 'spring', wrecker: 'wrecker',
  select: 'select', delete: 'delete', hammer: 'hammer' };

export class Input {
  constructor(canvas, world, ui, audio) {
    this.cv = canvas;
    this.world = world;
    this.ui = ui;
    this.audio = audio;
    this.tool = 'beam';
    this.drag = null;      // {x1, y1, x2, y2} while dragging a two-point part
    this.ghost = null;     // preview shown by the renderer
    this.ghostAngle = 0;
    this.mouse = { x: 0, y: 0, down: false };
    this.bind();
  }

  setTool(tool) {
    this.tool = tool;
    this.drag = null;
    this.ghost = null;
    this.ui.markTool(tool);
  }

  pos(e) {
    const r = this.cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (this.cv.width / r.width),
             y: (e.clientY - r.top) * (this.cv.height / r.height) };
  }

  bind() {
    this.cv.addEventListener('pointerdown', (e) => {
      const p = this.pos(e);
      this.mouse.down = true;
      this.mouse.x = p.x; this.mouse.y = p.y;
      this.onDown(p);
    });
    this.cv.addEventListener('pointermove', (e) => {
      const p = this.pos(e);
      this.mouse.x = p.x; this.mouse.y = p.y;
      this.onMove(p);
    });
    window.addEventListener('pointerup', (e) => {
      if (!this.mouse.down) return;
      this.mouse.down = false;
      this.onUp(this.pos(e));
    });
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  onDown(p) {
    const { world } = this;
    if (this.tool === 'select') {
      const part = partAt(world.parts, p.x, p.y, 30);
      world.selected = part || null;
      if (part) this.drag = { kind: 'move', part, x: p.x, y: p.y };
      return;
    }
    if (this.tool === 'delete') {
      const part = partAt(world.parts, p.x, p.y, 30);
      if (part) { world.deletePart(part); this.audio.click(); }
      return;
    }
    if (this.tool === 'hammer') {
      // Smash every joint near the click: constraints snap with debris.
      let smashed = 0;
      for (const c of [...world.engine.constraints]) {
        const mx = (c.a.x + c.b.x) / 2, my = (c.a.y + c.b.y) / 2;
        if (Math.hypot(mx - p.x, my - p.y) < 34) {
          c.dead = true; smashed++;
          world.spawnDust(mx, my, 5, 'splinter');
        }
      }
      if (smashed) {
        world.engine.constraints = world.engine.constraints.filter((c) => !c.dead);
        this.audio.snap();
      }
      return;
    }
    // Two-point parts start a drag; single parts place on click.
    if (['beam', 'steel', 'spring', 'rope'].includes(this.tool)) {
      this.drag = { kind: this.tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y };
    } else if (this.tool === 'block') {
      this.place(makeBlock(this.world.engine, p.x, p.y, PARTS.block.size, this.ghostAngle));
    } else if (this.tool === 'wheel') {
      this.place(makeWheel(this.world.engine, p.x, p.y));
    } else if (this.tool === 'ball') {
      this.place(makeBall(this.world.engine, p.x, p.y));
    } else if (this.tool === 'wrecker') {
      this.place(makeWrecker(this.world.engine, p.x, p.y));
    }
  }

  onMove(p) {
    const { world } = this;
    if (this.drag && this.drag.kind === 'move') {
      const dx = p.x - this.drag.x, dy = p.y - this.drag.y;
      for (const pt of this.drag.part.points) {
        pt.x += dx; pt.y += dy; pt.ox += dx; pt.oy += dy;
      }
      this.drag.x = p.x; this.drag.y = p.y;
      return;
    }
    if (this.drag && ['beam', 'steel', 'spring', 'rope'].includes(this.drag.kind)) {
      this.drag.x2 = p.x; this.drag.y2 = p.y;
      this.ghost = { kind: this.drag.kind, x1: this.drag.x1, y1: this.drag.y1, x2: p.x, y2: p.y };
      return;
    }
    // Hover ghost for single-point parts.
    if (['block', 'wheel', 'ball', 'wrecker'].includes(this.tool)) {
      const r = this.tool === 'wheel' ? PARTS.wheel.r
        : this.tool === 'wrecker' ? PARTS.wrecker.r : PARTS.ball.r;
      this.ghost = { kind: this.tool, x: p.x, y: p.y, r };
    } else {
      this.ghost = null;
    }
  }

  onUp(p) {
    if (!this.drag) return;
    const d = this.drag;
    this.drag = null;
    this.ghost = null;
    if (d.kind === 'move') { this.world.selected = null; return; }
    const len = Math.hypot(d.x2 - d.x1, d.y2 - d.y1);
    if (len < 12) return; // accidental click, not a drag
    let part = null;
    if (d.kind === 'beam') part = makeBeam(this.world.engine, d.x1, d.y1, d.x2, d.y2, 'beam', WORLD.snapRadius);
    if (d.kind === 'steel') part = makeBeam(this.world.engine, d.x1, d.y1, d.x2, d.y2, 'steel', WORLD.snapRadius);
    if (d.kind === 'spring') part = makeSpring(this.world.engine, d.x1, d.y1, d.x2, d.y2, WORLD.snapRadius);
    if (d.kind === 'rope') part = makeRope(this.world.engine, d.x1, d.y1, d.x2, d.y2);
    this.place(part);
  }

  place(part) {
    if (!part) return;
    this.world.addPart(part);
    this.audio.place();
  }

  onKey(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    const k = e.key.toLowerCase();
    for (const [name, def] of Object.entries(PARTS)) {
      if (def.key === k) { this.setTool(name); return; }
    }
    if (k === ' ') { e.preventDefault(); this.world.paused = !this.world.paused; this.ui.markPause(this.world.paused); }
    else if (k === 'c') { this.world.clear(); }
    else if (k === 'g') { this.world.gravityOn = !this.world.gravityOn; this.ui.markGravity(this.world.gravityOn); }
    else if (k === 'r') { this.ghostAngle += Math.PI / 12; }
    else if (k === 'h') { document.getElementById('help').classList.toggle('show'); }
    else if (k === 'escape') { this.world.selected = null; }
    else if (k === 's') { this.setTool('select'); }
    else if (k === 'x') { this.setTool('delete'); }
  }
}
