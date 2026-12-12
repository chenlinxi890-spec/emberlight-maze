// Screenshot scenes behind ?shot=title|play|map|clear&seed=N. Each scene plays the
// real rules forward with a pathfinding autopilot, so every frame is a genuine
// moment of the game and the same seed always gives the same frame.
import { STEP } from './config.js';
import { findPath } from './maze.js';
import { SCREEN_CLEAR, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { gateOpen, updateWorld } from './world.js';

function steerToward(world, tx, ty) {
  const path = findPath(world.maze, world.player.cellX, world.player.cellY, tx, ty);
  const next = path[1] || path[0];
  if (!next) return { dx: 0, dy: 0, sprint: false };
  const dx = next[0] + 0.5 - world.player.x;
  const dy = next[1] + 0.5 - world.player.y;
  return { dx, dy, sprint: false };
}

function walkTo(world, tx, ty, maxSeconds) {
  for (let i = 0; i < maxSeconds / STEP; i += 1) {
    if (world.player.cellX === tx && world.player.cellY === ty) return true;
    updateWorld(world, steerToward(world, tx, ty), STEP);
    if (world.finished) return true;
  }
  return world.player.cellX === tx && world.player.cellY === ty;
}

function collectShards(world, count) {
  let collected = 0;
  for (const shard of world.shards) {
    if (collected >= count) break;
    if (!shard.taken && walkTo(world, shard.x, shard.y, 90)) collected += 1;
  }
  return collected;
}

/** Stage `world` for a screenshot; returns the screen to show over it. */
export function stageShot(name, world) {
  if (name === 'play') {
    collectShards(world, 1);
    const next = world.shards.find((s) => !s.taken);
    if (next) walkTo(world, next.x, next.y, 6);
    return SCREEN_PLAY;
  }
  if (name === 'map') {
    collectShards(world, world.shards.length);
    if (gateOpen(world)) walkTo(world, world.exit.x, world.exit.y, 5);
    return SCREEN_PLAY;
  }
  if (name === 'clear') {
    collectShards(world, world.shards.length);
    walkTo(world, world.exit.x, world.exit.y, 120);
    return SCREEN_CLEAR;
  }
  // Title: let the lantern reveal the entry corner behind the menu.
  walkTo(world, 3, 1, 4);
  walkTo(world, 1, 3, 4);
  walkTo(world, 1, 1, 4);
  world.hearts = world.difficulty.hearts;
  world.message = 'Find the sun shards. The gate is sealed.';
  return SCREEN_TITLE;
}
