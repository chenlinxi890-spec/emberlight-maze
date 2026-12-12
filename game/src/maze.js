// Maze generation (recursive backtracker + braiding) and grid pathfinding.
import { makeRng, shuffled } from './random.js';

export const WALL = 1;
export const FLOOR = 0;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function generateMaze(cols, rows, braid, seed) {
  const rng = makeRng(seed);
  const grid = new Uint8Array(cols * rows).fill(WALL);
  const at = (x, y) => y * cols + x;
  const stack = [[1, 1]];
  grid[at(1, 1)] = FLOOR;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = DIRS
      .map(([dx, dy]) => [cx + dx * 2, cy + dy * 2, cx + dx, cy + dy])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[at(nx, ny)] === WALL);
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, wx, wy] = options[Math.floor(rng() * options.length)];
    grid[at(wx, wy)] = FLOOR;
    grid[at(nx, ny)] = FLOOR;
    stack.push([nx, ny]);
  }
  // Braiding: knock through some dead-end walls so the vault has loops to flee through.
  for (let y = 1; y < rows - 1; y += 1) {
    for (let x = 1; x < cols - 1; x += 1) {
      if (grid[at(x, y)] !== WALL) continue;
      const horizontal = grid[at(x - 1, y)] === FLOOR && grid[at(x + 1, y)] === FLOOR;
      const vertical = grid[at(x, y - 1)] === FLOOR && grid[at(x, y + 1)] === FLOOR;
      if ((horizontal || vertical) && rng() < braid) grid[at(x, y)] = FLOOR;
    }
  }
  return { cols, rows, grid, rng };
}

export function isFloor(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows && maze.grid[y * maze.cols + x] === FLOOR;
}

/** Breadth-first distances from (sx, sy); -1 where unreachable. */
export function distancesFrom(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [[sx, sy]];
  dist[sy * maze.cols + sx] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const [x, y] = queue[head];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx; const ny = y + dy;
      if (isFloor(maze, nx, ny) && dist[ny * maze.cols + nx] === -1) {
        dist[ny * maze.cols + nx] = dist[y * maze.cols + x] + 1;
        queue.push([nx, ny]);
      }
    }
  }
  return dist;
}

/** Shortest cell path from (sx, sy) to (tx, ty), inclusive; empty when unreachable. */
export function findPath(maze, sx, sy, tx, ty) {
  if (!isFloor(maze, tx, ty)) return [];
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [[sx, sy]];
  prev[sy * maze.cols + sx] = -1;
  for (let head = 0; head < queue.length; head += 1) {
    const [x, y] = queue[head];
    if (x === tx && y === ty) break;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx; const ny = y + dy;
      if (isFloor(maze, nx, ny) && prev[ny * maze.cols + nx] === -2) {
        prev[ny * maze.cols + nx] = y * maze.cols + x;
        queue.push([nx, ny]);
      }
    }
  }
  if (prev[ty * maze.cols + tx] === -2) return [];
  const path = [];
  let cursor = ty * maze.cols + tx;
  while (cursor !== -1) {
    path.push([cursor % maze.cols, Math.floor(cursor / maze.cols)]);
    cursor = prev[cursor];
  }
  return path.reverse();
}

/** Floor cells that are dead ends (one open neighbour), farthest first. */
export function deadEnds(maze, dist) {
  const ends = [];
  for (let y = 1; y < maze.rows - 1; y += 1) {
    for (let x = 1; x < maze.cols - 1; x += 1) {
      if (!isFloor(maze, x, y)) continue;
      const open = DIRS.filter(([dx, dy]) => isFloor(maze, x + dx, y + dy)).length;
      if (open === 1 && dist[y * maze.cols + x] > 4) ends.push([x, y]);
    }
  }
  return ends.sort((a, b) => dist[b[1] * maze.cols + b[0]] - dist[a[1] * maze.cols + a[0]]);
}

export function farthestCell(maze, dist) {
  let best = [1, 1]; let bestDist = -1;
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const d = dist[y * maze.cols + x];
      if (d > bestDist) { bestDist = d; best = [x, y]; }
    }
  }
  return best;
}

/** Spread `count` prize cells over far dead ends, keeping them apart from each other. */
export function spreadPrizes(maze, dist, count, rng, avoid) {
  const candidates = shuffled(rng, deadEnds(maze, dist).slice(0, 24));
  const chosen = [];
  for (const cell of candidates) {
    if (chosen.length >= count) break;
    const far = chosen.every(([x, y]) => Math.abs(x - cell[0]) + Math.abs(y - cell[1]) >= 6)
      && avoid.every(([x, y]) => Math.abs(x - cell[0]) + Math.abs(y - cell[1]) >= 4);
    if (far) chosen.push(cell);
  }
  // Top up from any distant floor cell if dead ends ran short.
  if (chosen.length < count) {
    const floors = [];
    for (let y = 1; y < maze.rows - 1; y += 1) {
      for (let x = 1; x < maze.cols - 1; x += 1) {
        if (isFloor(maze, x, y) && dist[y * maze.cols + x] > 10) floors.push([x, y]);
      }
    }
    for (const cell of shuffled(rng, floors)) {
      if (chosen.length >= count) break;
      if (chosen.every(([x, y]) => Math.abs(x - cell[0]) + Math.abs(y - cell[1]) >= 5)
        && avoid.every(([x, y]) => x !== cell[0] || y !== cell[1])) chosen.push(cell);
    }
  }
  return chosen;
}
