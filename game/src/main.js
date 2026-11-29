// Tumbleworks bootstrap: wire world, renderer, input, UI and audio together,
// run the fixed-timestep loop, and support deterministic screenshot scenes.
import { World } from './world.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { Audio } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const world = new World();
const renderer = new Renderer(canvas);
const audio = new Audio();
const ui = new UI(world, (tool) => input.setTool(tool));
const input = new Input(canvas, world, ui, audio);
const fpsEl = document.getElementById('fps');

// Screenshot mode: ?shot=cover|collapse|toolbar|result&seed=N
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') || '1');
  applyShot(world, shot, seed);
  document.getElementById('toolbar').style.display = 'none';
  document.getElementById('challenges').style.display = 'none';
  document.getElementById('goal').textContent =
    { sandbox: 'Free play — build anything',
      bridge: 'Span the gap — roll a ball across!',
      tower: 'Build as tall as you can — don\'t let it fall',
      vehicle: 'Build a wheeled machine — drive past the flag!' }[world.mode] || '';
  document.getElementById('score').textContent = String(world.score);
  if (shot === 'toolbar') {
    // The toolbar shot needs the toolbar visible: show it again.
    document.getElementById('toolbar').style.display = 'flex';
  }
  // Keep the ghost preview visible for the cover/toolbar shots.
  if (world.shotGhost) input.ghost = world.shotGhost;
}

// Sound on sim events (only after a user gesture created the context).
let lastBreaks = 0;
let lastImpacts = 0;

let last = performance.now();
let acc = 0;
const STEP = 1000 / 60;
let frames = 0;
let fpsTime = last;

function frame(now) {
  requestAnimationFrame(frame);
  acc += Math.min(100, now - last);
  last = now;
  while (acc >= STEP) {
    acc -= STEP;
    world.step();
    if (world.engine.broken.length > lastBreaks) audio.snap();
    lastBreaks = world.engine.broken.length;
    if (world.engine.impacts.length > lastImpacts) audio.thud(world.engine.impacts[0].v);
    lastImpacts = world.engine.impacts.length;
  }
  renderer.draw(world, input);
  ui.tick();
  frames++;
  if (now - fpsTime >= 1000) {
    fpsEl.textContent = `${frames} fps · ${world.parts.length} parts`;
    frames = 0;
    fpsTime = now;
  }
}

// First gesture unlocks audio.
window.addEventListener('pointerdown', () => audio.ensure(), { once: true });
requestAnimationFrame(frame);
