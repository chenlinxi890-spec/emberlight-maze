// Emberlight Maze — entry point. Owns the screen state machine, the fixed-step
// loop, button handling and run bookkeeping; rules live in world.js, drawing in
// render.js, maze generation in maze.js.
import { createAudio } from './audio.js';
import { LEVELS, STEP, VIEW } from './config.js';
import { createInput } from './input.js';
import {
  SCREEN_CLEAR, SCREEN_HELP, SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY,
  SCREEN_TITLE, SCREEN_VICTORY, buttonsFor, cellAtPoint, drawGame,
} from './render.js';
import { findPath, isFloor } from './maze.js';
import { stageShot } from './shots.js';
import {
  EVENT_DEAD, EVENT_ESCAPED, EVENT_GATE_OPEN, EVENT_HURT, EVENT_SHARD,
  createWorld, updateWorld,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const audio = createAudio();
const params = new URLSearchParams(location.search);

const ui = {
  screen: SCREEN_TITLE,
  difficultyIndex: 1,
  totalScore: 0,
  runTime: 0,
  runSteps: 0,
  best: loadBest(),
  newBest: false,
  mouse: { x: 0, y: 0 },
  hoverPath: null,
  walkPath: null,
};
let seed = params.has('seed') ? Number(params.get('seed')) || 1 : Math.floor(Math.random() * 1e9);
let levelIndex = 0;
let world = createWorld(seed, levelIndex, ui.difficultyIndex);
let helpReturn = SCREEN_TITLE;
let stepSoundAt = 0;

function loadBest() {
  try { return localStorage.getItem('emberlight-best') || ''; } catch { return ''; }
}
function saveBest(value) {
  try { localStorage.setItem('emberlight-best', value); } catch { /* private mode */ }
}

function announce(message) {
  statusLine.textContent = message;
}

function startRun() {
  seed = params.has('seed') ? seed : Math.floor(Math.random() * 1e9);
  levelIndex = 0;
  ui.totalScore = 0;
  ui.runTime = 0;
  ui.runSteps = 0;
  ui.newBest = false;
  world = createWorld(seed, levelIndex, ui.difficultyIndex);
  ui.walkPath = null;
  ui.screen = SCREEN_PLAY;
  announce(`Level 1: ${world.level.name}. Find ${world.shards.length} sun shards.`);
}

function nextLevel() {
  levelIndex += 1;
  world = createWorld(seed, levelIndex, ui.difficultyIndex);
  ui.screen = SCREEN_PLAY;
  announce(`Level ${levelIndex + 1}: ${world.level.name}.`);
}

function finishLevel() {
  ui.totalScore += world.score;
  ui.runTime += world.time;
  ui.runSteps += world.steps;
  if (levelIndex >= LEVELS.length - 1) {
    ui.screen = SCREEN_VICTORY;
    const summary = `${ui.totalScore} pts`;
    const previous = parseInt(ui.best, 10) || 0;
    if (ui.totalScore > previous) {
      ui.best = summary;
      ui.newBest = true;
      saveBest(summary);
    }
    announce(`Victory. Final score ${ui.totalScore}.`);
  } else {
    ui.screen = SCREEN_CLEAR;
    announce(`Vault escaped. Score so far ${ui.totalScore}.`);
  }
}

function pressButton(id) {
  audio.unlock();
  audio.click();
  if (id === 'start' || id === 'again') startRun();
  else if (id === 'next') nextLevel();
  else if (id === 'help') { helpReturn = ui.screen; ui.screen = SCREEN_HELP; }
  else if (id === 'resume') ui.screen = helpReturn === SCREEN_HELP ? SCREEN_TITLE : helpReturn;
  else if (id === 'pause') ui.screen = SCREEN_PAUSE;
  else if (id === 'mute') announce(audio.toggleMute() ? 'Sound muted.' : 'Sound on.');
  else if (id.startsWith('difficulty-')) {
    ui.difficultyIndex = Number(id.split('-')[1]);
    world = createWorld(seed, levelIndex, ui.difficultyIndex);
  }
}

function onAction(key) {
  if (key === 'm') { audio.unlock(); announce(audio.toggleMute() ? 'Sound muted.' : 'Sound on.'); return; }
  if (key === 'pointer') return; // handled with coordinates in the frame loop
  audio.unlock();
  if (ui.screen === SCREEN_TITLE) {
    if (key === ' ' || key === 'enter') startRun();
    else if (key === 'h') { helpReturn = SCREEN_TITLE; ui.screen = SCREEN_HELP; }
    else if (['1', '2', '3'].includes(key)) pressButton(`difficulty-${Number(key) - 1}`);
  } else if (ui.screen === SCREEN_PLAY) {
    if (key === 'p' || key === 'escape') ui.screen = SCREEN_PAUSE;
    else if (key === 'h') { helpReturn = SCREEN_PLAY; ui.screen = SCREEN_HELP; }
    else if (key === 'r') { world = createWorld(seed, levelIndex, ui.difficultyIndex); announce('Vault restarted.'); }
  } else if (ui.screen === SCREEN_PAUSE) {
    if (key === 'p' || key === 'escape' || key === ' ') ui.screen = SCREEN_PLAY;
  } else if (ui.screen === SCREEN_HELP) {
    if (key === 'h' || key === 'escape' || key === ' ') ui.screen = helpReturn;
  } else if (ui.screen === SCREEN_CLEAR) {
    if (key === ' ' || key === 'enter') nextLevel();
  } else if (ui.screen === SCREEN_VICTORY || ui.screen === SCREEN_OVER) {
    if (key === ' ' || key === 'enter' || key === 'r') startRun();
  }
}

const input = createInput(canvas, VIEW, onAction);

function handleClick(click) {
  if (!click) return;
  if (ui.screen === SCREEN_PLAY) {
    const { cx, cy } = cellAtPoint(world, click.x, click.y);
    if (isFloor(world.maze, cx, cy) && world.explored[cy * world.maze.cols + cx]) {
      const path = findPath(world.maze, world.player.cellX, world.player.cellY, cx, cy);
      if (path.length > 1) {
        ui.walkPath = path.slice(1);
        audio.unlock();
        announce('Walking the dotted path. Any movement key takes over.');
        return;
      }
    }
  }
  for (const button of buttonsFor(ui.screen)) {
    if (click.x >= button.x && click.x <= button.x + button.w
      && click.y >= button.y && click.y <= button.y + button.h) {
      pressButton(button.id);
      return;
    }
  }
}

function resize() {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
}
window.addEventListener('resize', resize);
resize();

if (params.has('shot')) {
  ui.screen = stageShot(params.get('shot'), world);
  if (ui.screen === SCREEN_CLEAR) {
    ui.totalScore = world.score;
    ui.runTime = world.time;
    ui.runSteps = world.steps;
  }
}

let accumulator = 0;
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  ui.mouse = input.mouse;
  handleClick(input.takeClick());
  if (ui.screen === SCREEN_PLAY) {
    const { cx, cy } = cellAtPoint(world, ui.mouse.x, ui.mouse.y);
    ui.hoverPath = isFloor(world.maze, cx, cy) && world.explored[cy * world.maze.cols + cx]
      ? findPath(world.maze, world.player.cellX, world.player.cellY, cx, cy)
      : null;
  } else {
    ui.hoverPath = null;
  }

  if (ui.screen === SCREEN_PLAY) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const axis = input.axis();
      if ((axis.dx || axis.dy) && ui.walkPath) ui.walkPath = null;
      let steering = axis;
      if (ui.walkPath && ui.walkPath.length) {
        const [tx, ty] = ui.walkPath[0];
        const dx = tx + 0.5 - world.player.x;
        const dy = ty + 0.5 - world.player.y;
        if (Math.hypot(dx, dy) < 0.12) ui.walkPath.shift();
        else steering = { dx, dy, sprint: axis.sprint };
        if (!ui.walkPath.length) ui.walkPath = null;
      }
      const events = updateWorld(world, steering, STEP);
      if (events & EVENT_HURT) { audio.hurt(); announce(world.message); }
      if (events & EVENT_DEAD) {
        audio.gameOver();
        ui.screen = SCREEN_OVER;
        announce('The wardens caught you. Run over.');
        break;
      }
      if (events & EVENT_SHARD) { audio.shard(world.shards.filter((s) => s.taken).length); announce(world.message); }
      if (events & EVENT_GATE_OPEN) audio.gateOpen();
      if (events & EVENT_ESCAPED) { audio.escaped(); finishLevel(); break; }
    }
    const moving = Math.hypot(world.player.vx, world.player.vy) > 0.1;
    if (moving && now - stepSoundAt > 260) {
      stepSoundAt = now;
      audio.step(input.axis().sprint);
    }
  }

  const ratio = window.devicePixelRatio || 1;
  const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b0e17';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - VIEW.width * scale) / 2, (canvas.height - VIEW.height * scale) / 2);
  void ratio;
  drawGame(ctx, world, ui, now);
}
requestAnimationFrame(frame);
