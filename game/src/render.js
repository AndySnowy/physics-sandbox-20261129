// Tumbleworks renderer: every pixel is drawn from code — textured materials,
// stress glow, dust and debris. No image assets, so the game loads offline.
import { WORLD, CHALLENGES } from './config.js';

// Stress colour: calm wood green-brown -> warning amber -> snapping red.
function stressColor(stress, base) {
  const t = Math.min(1, stress / 0.14);
  if (t < 0.45) return base;
  if (t < 0.8) return '#e0a13c';
  return '#e03c2e';
}

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
  }

  draw(world, view) {
    const ctx = this.ctx;
    const { width, height, groundY } = WORLD;
    // Sky.
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#6fa8dc');
    sky.addColorStop(0.55, '#a8c8e8');
    sky.addColorStop(1, '#e8d9a8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    // Sun.
    ctx.fillStyle = '#ffe9a3';
    ctx.beginPath(); ctx.arc(1080, 92, 44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,233,163,0.35)';
    ctx.beginPath(); ctx.arc(1080, 92, 62, 0, Math.PI * 2); ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const c of world.decor.clouds) {
      const x = ((c.x + world.time * c.v) % (width + 220)) - 110;
      ctx.beginPath();
      ctx.ellipse(x, c.y, 52 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 34 * c.s, c.y + 6, 34 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant hills.
    ctx.fillStyle = '#7ba05b';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let x = 0; x <= width; x += 16) {
      ctx.lineTo(x, groundY - 46 - Math.sin(x * 0.008 + 1.2) * 26 - Math.sin(x * 0.021) * 12);
    }
    ctx.lineTo(width, groundY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d8a48';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let x = 0; x <= width; x += 16) {
      ctx.lineTo(x, groundY - 18 - Math.sin(x * 0.011 + 4) * 14);
    }
    ctx.lineTo(width, groundY);
    ctx.closePath(); ctx.fill();

    this.drawGround(ctx, world);
    this.drawParts(ctx, world);
    this.drawParticles(ctx, world);
    if (view.ghost) this.drawGhost(ctx, view.ghost);
    if (world.mode === 'tower') this.drawHeightMarker(ctx, world);
    if (world.mode === 'vehicle') this.drawFinishFlag(ctx);
    if (world.banner) this.drawBanner(ctx, world);
  }

  drawGround(ctx, world) {
    const { width, groundY } = WORLD;
    const gap = world.mode === 'bridge' ? CHALLENGES.bridge.gap : null;
    ctx.fillStyle = '#8a6a42';
    if (gap) {
      ctx.fillRect(0, groundY, gap.x0, 100);
      ctx.fillRect(gap.x1, groundY, width - gap.x1, 100);
      // Pit interior: dark hole so the gap reads as a drop, not sky.
      ctx.fillStyle = '#4a3419';
      ctx.fillRect(gap.x0, groundY, gap.x1 - gap.x0, 100);
      // Pit walls and floor.
      ctx.fillStyle = '#5d4426';
      ctx.fillRect(gap.x0 - 8, groundY, 8, 100);
      ctx.fillRect(gap.x1, groundY, 8, 100);
      ctx.fillRect(gap.x0, groundY + 96, gap.x1 - gap.x0, 4);
    } else {
      ctx.fillRect(0, groundY, width, 100);
    }
    // Grass strip.
    ctx.fillStyle = '#4e8a3c';
    if (gap) {
      ctx.fillRect(0, groundY, gap.x0, 10);
      ctx.fillRect(gap.x1, groundY, width - gap.x1, 10);
    } else {
      ctx.fillRect(0, groundY, width, 10);
    }
    // Dirt speckles.
    for (const s of world.decor.speckles) {
      if (gap && s.x > gap.x0 && s.x < gap.x1 && s.y < groundY + 100) continue;
      ctx.fillStyle = s.shade > 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    // Start platform marker (bridge) and base pad (tower).
    if (world.mode === 'bridge') {
      ctx.fillStyle = 'rgba(255,215,106,0.9)';
      ctx.fillRect(96, groundY - 6, 120, 6);
      ctx.font = 'bold 13px sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText('START', 128, groundY - 14);
    }
    if (world.mode === 'tower') {
      ctx.fillStyle = 'rgba(255,215,106,0.9)';
      ctx.fillRect(CHALLENGES.tower.base.x0, groundY - 6,
        CHALLENGES.tower.base.x1 - CHALLENGES.tower.base.x0, 6);
      ctx.font = 'bold 13px sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText('BUILD HERE', 560, groundY - 14);
    }
  }

  drawParts(ctx, world) {
    for (const part of world.parts) {
      for (const c of part.constraints) this.drawConstraint(ctx, c, part);
      for (const p of part.points) {
        if (p.kind === 'wheel' || p.kind === 'ball' || p.kind === 'wrecker') {
          this.drawRoller(ctx, p, part);
        } else if (p.kind === 'nail') {
          ctx.fillStyle = '#3a3f47';
          ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (part.kind === 'block') this.drawBlock(ctx, part);
    }
    // Selected part highlight.
    if (world.selected) {
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      for (const p of world.selected.points) {
        ctx.beginPath(); ctx.arc(p.x, p.y, (p.r || 8) + 6, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.setLineDash([]);
    }
  }

  drawConstraint(ctx, c, part) {
    const { a, b } = c;
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    if (c.kind === 'rope') {
      ctx.strokeStyle = '#d8c49a';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      return;
    }
    if (c.kind === 'spring') {
      // Zigzag coil between the joints.
      const coils = 6;
      ctx.strokeStyle = '#7fc4ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      for (let i = 1; i < coils; i++) {
        const t = i / coils;
        const px = a.x + dx * t;
        const py = a.y + dy * t;
        const off = (i % 2 === 0 ? 7 : -7);
        ctx.lineTo(px - Math.sin(ang) * off, py + Math.cos(ang) * off);
      }
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      return;
    }
    // Beam / block edge: thick plank with grain and stress colour.
    const color = stressColor(c.stress, c.kind === 'steel' ? '#9aa5b1' : '#b57e3e');
    ctx.save();
    ctx.translate((a.x + b.x) / 2, (a.y + b.y) / 2);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    const w = c.kind === 'steel' ? 8 : 10;
    ctx.fillRect(-len / 2, -w / 2, len, w);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(-len / 2, w / 2 - 2, len, 2);
    if (c.kind === 'beam') {
      ctx.fillStyle = 'rgba(255,235,190,0.5)';
      ctx.fillRect(-len / 2 + 4, -w / 2 + 2, len - 8, 1.5);
    }
    if (c.kind === 'steel') {
      ctx.fillStyle = '#5d6874';
      ctx.beginPath(); ctx.arc(-len / 2 + 6, 0, 2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(len / 2 - 6, 0, 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // Joints.
    ctx.fillStyle = '#3a2a14';
    ctx.beginPath(); ctx.arc(a.x, a.y, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2); ctx.fill();
  }

  drawBlock(ctx, part) {
    const pts = part.points;
    if (pts.length < 4) return;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = '#c98f4e';
    ctx.fill();
    ctx.strokeStyle = '#8a5f2c';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Rivets at the corners.
    ctx.fillStyle = '#8a5f2c';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.arc(pts[i].x, pts[i].y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  drawRoller(ctx, p, part) {
    if (p.kind === 'wheel') {
      ctx.fillStyle = '#2e3440';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#151a22';
      ctx.lineWidth = 3;
      ctx.stroke();
      // Spokes rotate with the spin angle.
      const spin = part.spin || 0;
      ctx.strokeStyle = '#d8dee9';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const a = spin + (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * (p.r - 3), p.y + Math.sin(a) * (p.r - 3));
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
    } else {
      // Ball / wrecker: shaded sphere with a highlight.
      const grad = ctx.createRadialGradient(p.x - 5, p.y - 6, 2, p.x, p.y, p.r);
      grad.addColorStop(0, '#ff8a7a');
      grad.addColorStop(1, p.kind === 'wrecker' ? '#23272e' : '#c23a3a');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  drawParticles(ctx, world) {
    for (const pt of world.particles) {
      const a = Math.max(0, pt.life / 50);
      if (pt.kind === 'splinter') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.life);
        ctx.fillStyle = `rgba(150,100,50,${a})`;
        ctx.fillRect(-4, -1.5, 8, 3);
        ctx.restore();
      } else {
        ctx.fillStyle = `rgba(220,205,170,${a * 0.8})`;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  drawGhost(ctx, ghost) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 5]);
    if (ghost.kind === 'beam' || ghost.kind === 'steel' || ghost.kind === 'spring') {
      ctx.beginPath(); ctx.moveTo(ghost.x1, ghost.y1); ctx.lineTo(ghost.x2, ghost.y2); ctx.stroke();
      ctx.beginPath(); ctx.arc(ghost.x1, ghost.y1, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ghost.x2, ghost.y2, 5, 0, Math.PI * 2); ctx.fill();
    } else if (ghost.kind === 'block') {
      ctx.strokeRect(ghost.x - 29, ghost.y - 29, 58, 58);
    } else if (ghost.kind === 'wheel' || ghost.kind === 'ball' || ghost.kind === 'wrecker') {
      ctx.beginPath(); ctx.arc(ghost.x, ghost.y, ghost.r, 0, Math.PI * 2); ctx.stroke();
    } else if (ghost.kind === 'rope') {
      ctx.beginPath(); ctx.moveTo(ghost.x1, ghost.y1); ctx.lineTo(ghost.x2, ghost.y2); ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  drawHeightMarker(ctx, world) {
    const h = world.towerHeight();
    if (h <= 0) return;
    const y = WORLD.groundY - h;
    ctx.strokeStyle = 'rgba(255,215,106,0.9)';
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(80, y); ctx.lineTo(1200, y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(`HEIGHT ${h}  •  BEST ${world.best}`, 90, y - 8);
  }

  drawFinishFlag(ctx) {
    const x = CHALLENGES.vehicle.finishX;
    ctx.strokeStyle = '#3a2a14';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, WORLD.groundY - 90); ctx.lineTo(x, WORLD.groundY); ctx.stroke();
    ctx.fillStyle = '#e05252';
    ctx.beginPath();
    ctx.moveTo(x, WORLD.groundY - 90);
    ctx.lineTo(x + 42, WORLD.groundY - 78);
    ctx.lineTo(x, WORLD.groundY - 66);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('FINISH', x - 18, WORLD.groundY - 100);
  }

  drawBanner(ctx, world) {
    const el = document.getElementById('banner');
    if (!el) return;
    el.innerHTML = `${world.banner.text}<small>${world.banner.sub}</small>`;
    el.classList.add('show');
    clearTimeout(this._bannerTimer);
    // In shot mode the world is paused: keep the banner up for the capture.
    if (!world.paused) {
      this._bannerTimer = setTimeout(() => el.classList.remove('show'), 2600);
    }
  }
}
