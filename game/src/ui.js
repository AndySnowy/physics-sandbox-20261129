// Tumbleworks UI: toolbar, challenge chips, HUD readouts, banners.
import { PARTS, CHALLENGES } from './config.js';

const TOOL_BUTTONS = [
  ['beam', 'Beam'], ['steel', 'Steel'], ['block', 'Block'], ['wheel', 'Wheel'],
  ['ball', 'Ball'], ['rope', 'Rope'], ['spring', 'Spring'], ['wrecker', 'Wrecker'],
  ['|'],
  ['select', 'Select'], ['delete', 'Delete'], ['hammer', 'Hammer'],
  ['|'],
  ['pause', 'Pause'], ['roll', 'Roll ball'], ['drive', 'Drive: off'],
  ['clear', 'Clear'], ['gravity', 'Gravity: on'], ['help', 'Help'],
];

export class UI {
  constructor(world, onTool) {
    this.world = world;
    this.onTool = onTool;
    this.buildToolbar();
    this.buildChallenges();
    this.scoreEl = document.getElementById('score');
    this.goalEl = document.getElementById('goal');
  }

  buildToolbar() {
    const bar = document.getElementById('toolbar');
    for (const [id, label] of TOOL_BUTTONS) {
      if (id === '|') {
        const sep = document.createElement('span');
        sep.className = 'tool sep';
        bar.appendChild(sep);
        continue;
      }
      const b = document.createElement('button');
      b.className = 'tool';
      b.id = `tool-${id}`;
      b.textContent = label;
      b.addEventListener('click', () => this.handle(id));
      bar.appendChild(b);
    }
    this.markTool('beam');
  }

  buildChallenges() {
    const row = document.getElementById('challenges');
    for (const [name, def] of Object.entries(CHALLENGES)) {
      const b = document.createElement('button');
      b.className = 'chip' + (name === 'sandbox' ? ' active' : '');
      b.id = `challenge-${name}`;
      b.textContent = def.label;
      b.addEventListener('click', () => {
        this.world.setChallenge(name);
        row.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
        b.classList.add('active');
        this.goalEl.textContent = def.goal;
        this.scoreEl.textContent = '0';
      });
      row.appendChild(b);
    }
  }

  handle(id) {
    const { world } = this;
    if (id === 'pause') {
      world.paused = !world.paused;
      this.markPause(world.paused);
    } else if (id === 'roll') {
      world.rollBall();
    } else if (id === 'drive') {
      world.drive = !world.drive;
      document.getElementById('tool-drive').textContent = world.drive ? 'Drive: on' : 'Drive: off';
      document.getElementById('tool-drive').classList.toggle('active', world.drive);
    } else if (id === 'clear') {
      world.clear();
    } else if (id === 'gravity') {
      world.gravityOn = !world.gravityOn;
      this.markGravity(world.gravityOn);
    } else if (id === 'help') {
      document.getElementById('help').classList.toggle('show');
    } else {
      this.onTool(id);
    }
  }

  markTool(tool) {
    document.querySelectorAll('#toolbar .tool').forEach((b) => {
      const id = b.id.replace('tool-', '');
      b.classList.toggle('active', id === tool);
    });
  }

  markPause(paused) {
    const b = document.getElementById('tool-pause');
    if (b) { b.textContent = paused ? 'Play' : 'Pause'; b.classList.toggle('active', paused); }
  }

  markGravity(on) {
    const b = document.getElementById('tool-gravity');
    if (b) { b.textContent = on ? 'Gravity: on' : 'Gravity: off'; b.classList.toggle('active', !on); }
  }

  tick() {
    this.scoreEl.textContent = String(this.world.score);
    if (this.world.mode === 'tower') {
      this.goalEl.textContent = `Tower — height ${this.world.towerHeight()} (best ${this.world.best})`;
    } else if (this.world.mode === 'bridge' && this.world.bridgeDone) {
      // Keep the win visible after the banner fades.
      this.goalEl.textContent = `Bridge held — ball crossed! (+${CHALLENGES.bridge.reward})`;
    } else if (this.world.mode === 'vehicle' && this.world.vehicleDone) {
      this.goalEl.textContent = `Finished — machine crossed the flag! (+${CHALLENGES.vehicle.reward})`;
    }
  }
}
