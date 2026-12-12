// Run state for one vault level: the delver, sun shards, the sealed exit gate,
// explored-map memory, timer, step counter and score.
import { DIFFICULTIES, LEVELS, PLAYER, SCORE } from './config.js';
import { distancesFrom, farthestCell, findPath, generateMaze, isFloor, spreadPrizes } from './maze.js';
import { hashSeed, makeRng } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_SHARD = 1;
export const EVENT_GATE_OPEN = 2;
export const EVENT_ESCAPED = 4;
export const EVENT_HURT = 8;
export const EVENT_DEAD = 16;

export function createWorld(seed, levelIndex = 0, difficultyIndex = 1) {
  const level = LEVELS[Math.min(levelIndex, LEVELS.length - 1)];
  const difficulty = DIFFICULTIES[difficultyIndex];
  const maze = generateMaze(level.cols, level.rows, level.braid, hashSeed(`${seed}:${levelIndex}`));
  const dist = distancesFrom(maze, 1, 1);
  const exit = farthestCell(maze, dist);
  const rng = makeRng(hashSeed(`prizes:${seed}:${levelIndex}`));
  const shardCells = spreadPrizes(maze, dist, level.shards, rng, [[1, 1], exit]);
  const world = {
    seed, levelIndex, level, difficulty, maze,
    player: { x: 1.5, y: 1.5, vx: 0, vy: 0, facing: 1, cellX: 1, cellY: 1, invuln: 0 },
    exit: { x: exit[0], y: exit[1] },
    shards: shardCells.map(([x, y], i) => ({ x, y, taken: false, phase: i * 1.7 })),
    explored: new Uint8Array(maze.cols * maze.rows),
    exploredCount: 0,
    hearts: difficulty.hearts,
    stamina: PLAYER.staminaMax,
    time: 0, steps: 0, score: 0, started: false, finished: false,
    message: 'Find the sun shards. The gate is sealed.',
    messageTime: 0,
    torches: placeTorches(maze, rng),
    decor: placeDecor(maze, rng),
    wardens: placeWardens(maze, dist, level.wardens, rng, exit),
    particles: [],
    rng: makeRng(hashSeed(`wardens:${seed}:${levelIndex}`)),
  };
  revealAround(world);
  return world;
}

/** Shadow wardens start far from the entry, spread over the deep corridors. */
function placeWardens(maze, dist, count, rng, exit) {
  const cells = spreadPrizes(maze, dist, count, rng, [[1, 1], exit]);
  return cells.map(([x, y], i) => ({
    x: x + 0.5, y: y + 0.5, cellX: x, cellY: y,
    path: [], pathIndex: 0, repath: i * 0.4, chasing: false, phase: i * 2.3,
  }));
}

/** Burst of ember particles at a cell — shard pickups, the gate, an escape. */
export function burst(world, cellX, cellY, color, count = 22) {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + world.rng() * 0.5;
    const speed = 0.8 + world.rng() * 2.2;
    world.particles.push({
      x: cellX + 0.5, y: cellY + 0.5,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.6,
      life: 0.55 + world.rng() * 0.5, age: 0, color,
    });
  }
}

function updateParticles(world, dt) {
  for (const particle of world.particles) {
    particle.age += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 2.4 * dt;
    particle.vx *= 1 - 1.8 * dt;
  }
  world.particles = world.particles.filter((p) => p.age < p.life);
}

/**
 * Wardens patrol distant corridors, but once the lantern is within scent range
 * they pathfind straight for the delver. Touching one costs a heart.
 */
function updateWardens(world, dt) {
  let events = EVENT_NONE;
  const player = world.player;
  for (const warden of world.wardens) {
    warden.cellX = Math.floor(warden.x);
    warden.cellY = Math.floor(warden.y);
    warden.repath -= dt;
    if (warden.repath <= 0) {
      warden.repath = 0.45;
      const toPlayer = findPath(world.maze, warden.cellX, warden.cellY, player.cellX, player.cellY);
      warden.chasing = toPlayer.length > 0 && toPlayer.length <= 11 && world.started;
      if (warden.chasing) {
        warden.path = toPlayer;
      } else if (!warden.path.length || warden.pathIndex >= warden.path.length) {
        const dist = distancesFrom(world.maze, warden.cellX, warden.cellY);
        const far = spreadPrizes(world.maze, dist, 1, world.rng, [[player.cellX, player.cellY]]);
        warden.path = far.length ? findPath(world.maze, warden.cellX, warden.cellY, far[0][0], far[0][1]) : [];
      }
      warden.pathIndex = 1;
    }
    const target = warden.path[warden.pathIndex];
    if (target) {
      const tx = target[0] + 0.5; const ty = target[1] + 0.5;
      const dx = tx - warden.x; const dy = ty - warden.y;
      const distance = Math.hypot(dx, dy);
      const speed = world.difficulty.wardenSpeed * (warden.chasing ? 1 : 0.52);
      if (distance < 0.06) warden.pathIndex += 1;
      else {
        warden.x += (dx / distance) * speed * dt;
        warden.y += (dy / distance) * speed * dt;
      }
    }
    const touch = Math.hypot(warden.x - player.x, warden.y - player.y);
    if (touch < 0.58 && player.invuln <= 0 && !world.finished) {
      world.hearts -= 1;
      player.invuln = 2.2;
      const awayX = player.x - warden.x; const awayY = player.y - warden.y;
      const awayLength = Math.hypot(awayX, awayY) || 1;
      const knockX = player.x + (awayX / awayLength) * 0.9;
      const knockY = player.y + (awayY / awayLength) * 0.9;
      if (!collides(world, knockX, player.y)) player.x = knockX;
      if (!collides(world, player.x, knockY)) player.y = knockY;
      burst(world, player.cellX, player.cellY, '#ff6b81', 16);
      if (world.hearts <= 0) {
        world.finished = true;
        events |= EVENT_DEAD;
      } else {
        world.message = 'A shadow warden strikes! Sprint away — Shift!';
        world.messageTime = 0;
        events |= EVENT_HURT;
      }
    }
  }
  return events;
}

function placeTorches(maze, rng) {
  const torches = [];
  for (let y = 1; y < maze.rows - 1; y += 1) {
    for (let x = 1; x < maze.cols - 1; x += 1) {
      if (!isFloor(maze, x, y) && isFloor(maze, x, y + 1) && rng() < 0.16) {
        torches.push({ x, y, phase: rng() * Math.PI * 2 });
      }
    }
  }
  return torches;
}

function placeDecor(maze, rng) {
  const decor = [];
  for (let y = 1; y < maze.rows - 1; y += 1) {
    for (let x = 1; x < maze.cols - 1; x += 1) {
      if (isFloor(maze, x, y) && rng() < 0.10) {
        decor.push({ x, y, kind: rng() < 0.5 ? 'moss' : 'crack', phase: rng() * Math.PI * 2 });
      }
    }
  }
  return decor;
}

export function shardsTaken(world) {
  return world.shards.filter((s) => s.taken).length;
}

export function gateOpen(world) {
  return shardsTaken(world) >= world.shards.length;
}

export function exploredPercent(world) {
  let floors = 0;
  for (let i = 0; i < world.maze.grid.length; i += 1) if (world.maze.grid[i] === 0) floors += 1;
  return floors ? Math.round((100 * world.exploredCount) / floors) : 0;
}

/** Mark every cell inside lantern range as explored; the map fills in as you walk. */
export function revealAround(world) {
  const { maze, player, difficulty } = world;
  const radius = difficulty.lantern;
  const minX = Math.max(0, Math.floor(player.x - radius - 1));
  const maxX = Math.min(maze.cols - 1, Math.ceil(player.x + radius + 1));
  const minY = Math.max(0, Math.floor(player.y - radius - 1));
  const maxY = Math.min(maze.rows - 1, Math.ceil(player.y + radius + 1));
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const dx = x + 0.5 - player.x; const dy = y + 0.5 - player.y;
      if (dx * dx + dy * dy <= radius * radius) {
        const index = y * maze.cols + x;
        if (!world.explored[index] && maze.grid[index] === 0) world.exploredCount += 1;
        world.explored[index] = 1;
      }
    }
  }
}

function collides(world, x, y) {
  const r = PLAYER.radius;
  const corners = [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]];
  return corners.some(([cx, cy]) => !isFloor(world.maze, Math.floor(cx), Math.floor(cy)));
}

/** Advance the run. input: {dx, dy, sprint} with dx/dy in -1..1. Returns event flags. */
export function updateWorld(world, input, dt) {
  updateParticles(world, dt);
  if (world.finished) return EVENT_NONE;
  let events = EVENT_NONE;
  const player = world.player;
  player.invuln = Math.max(0, player.invuln - dt);
  world.messageTime += dt;

  const length = Math.hypot(input.dx, input.dy);
  const moving = length > 0.01;
  const sprinting = moving && input.sprint && world.stamina > 1;
  world.stamina = Math.max(0, Math.min(PLAYER.staminaMax,
    world.stamina + (sprinting ? -34 : 22) * dt));
  if (moving) {
    world.started = true;
    const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.speed;
    const vx = (input.dx / length) * speed;
    const vy = (input.dy / length) * speed;
    if (!collides(world, player.x + vx * dt, player.y)) player.x += vx * dt;
    if (!collides(world, player.x, player.y + vy * dt)) player.y += vy * dt;
    if (Math.abs(input.dx) > 0.1) player.facing = Math.sign(input.dx);
    player.vx = vx; player.vy = vy;
  } else {
    player.vx = 0; player.vy = 0;
  }

  const cellX = Math.floor(player.x); const cellY = Math.floor(player.y);
  if (cellX !== player.cellX || cellY !== player.cellY) {
    player.cellX = cellX; player.cellY = cellY;
    world.steps += 1;
    world.score = Math.max(0, world.score - SCORE.stepPenalty);
    revealAround(world);
  }
  if (world.started) world.time += dt;

  for (const shard of world.shards) {
    if (!shard.taken && shard.x === cellX && shard.y === cellY) {
      shard.taken = true;
      world.score += SCORE.shard;
      burst(world, shard.x, shard.y, '#ffc857', 26);
      events |= EVENT_SHARD;
      if (gateOpen(world)) {
        burst(world, world.exit.x, world.exit.y, '#3fd0c9', 34);
        events |= EVENT_GATE_OPEN;
        world.message = 'The exit gate swings open — run for the light!';
      } else {
        world.message = `Sun shard ${shardsTaken(world)} of ${world.shards.length}. The gate still holds.`;
      }
      world.messageTime = 0;
    }
  }

  events |= updateWardens(world, dt);

  if (gateOpen(world) && cellX === world.exit.x && cellY === world.exit.y) {
    world.finished = true;
    burst(world, world.exit.x, world.exit.y, '#3fd0c9', 42);
    const timeBonus = Math.max(0, 900 - Math.floor(world.time) * 3);
    world.score += Math.round((SCORE.levelBase + timeBonus + world.hearts * SCORE.perHeart)
      * world.difficulty.scoreMul);
    events |= EVENT_ESCAPED;
  }
  return events;
}

export function formatTime(seconds) {
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}
