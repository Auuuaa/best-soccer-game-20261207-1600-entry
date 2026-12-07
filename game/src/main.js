// Neon Strikers — the game loop. A fixed-step simulation at 60 Hz, rendered
// every animation frame, with the scoreboard, crowd and sound wired up.
// ?shot=kickoff|play|goal|fulltime&seed=N stages a deterministic screenshot
// scene instead of the title screen.

import { STEP, VIEW } from './config.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, startMatch, step } from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') ?? '1', 10) || 1;

const audio = makeAudio();
const input = makeInput(canvas);

let world;
if (shotName) {
  world = stageShot(shotName, seed);
} else {
  world = createWorld(1);
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale * window.devicePixelRatio);
  canvas.height = Math.round(VIEW.height * scale * window.devicePixelRatio);
  canvas.style.width = `${Math.round(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.round(VIEW.height * scale)}px`;
  ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function announce() {
  const phase = world.phase;
  const text = phase === 'title'
    ? 'Neon Strikers. Press Enter to kick off.'
    : phase === 'fulltime'
      ? `Full time. Neon Strikers ${world.score.home}, Shadow FC ${world.score.away}. Press R to play again.`
      : phase === 'goal'
        ? `Goal! ${world.scorer ? world.scorer.name : ''}. ${world.score.home} to ${world.score.away}.`
        : `Neon Strikers ${world.score.home}, Shadow FC ${world.score.away}.`;
  if (status.textContent !== text) status.textContent = text;
}

function handleEvents() {
  for (const event of world.events) {
    if (event === 'kick') audio.kick(0.8);
    else if (event === 'pass') audio.pass();
    else if (event === 'bounce') audio.bounce();
    else if (event === 'goal') audio.cheer();
    else if (event === 'whistle1') audio.whistle(1);
    else if (event === 'whistle3') audio.whistle(3);
  }
}

let last = performance.now();
let accumulator = 0;
let time = 0;

function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  time += elapsed;

  if (!shotName) {
    // Menu keys.
    if (world.phase === 'title' && input.consume('Enter')) {
      audio.unlock();
      audio.startCrowd();
      startMatch(world);
    }
    if (world.phase === 'fulltime' && input.consume('r')) {
      audio.unlock();
      startMatch(world);
    }
    if (input.consume('m')) {
      const muted = audio.toggleMute();
      if (!muted) audio.startCrowd();
    }
    if (world.phase === 'play' || world.phase === 'kickoff' || world.phase === 'goal') {
      audio.setCrowdLevel(world.crowd);
    }
  }

  const intent = shotName ? null : input.read();
  if (!shotName) {
    // A staged screenshot scene is already frozen at its best frame: render
    // it as-is and never step it forward.
    accumulator += elapsed;
    let guard = 0;
    while (accumulator >= STEP && guard < 8) {
      step(world, intent, STEP);
      handleEvents();
      accumulator -= STEP;
      guard += 1;
    }
    if (guard >= 8) accumulator = 0;
  }

  render(ctx, world, shotName ? null : intent, time);
  announce();
  requestAnimationFrame(frame);
}

// In shot mode the world is already staged; draw one frame immediately so a
// headless screenshot catches the scene even on a short virtual-time budget.
render(ctx, world, null, 0);
announce();
requestAnimationFrame(frame);
