// Canvas rendering: the torch-lit vault, fog of war, HUD, filling minimap and screens.
import { BOARD, COLORS, DIFFICULTIES, PANEL, PLAYER, VIEW } from './config.js';
import { exploredPercent, formatTime, gateOpen, shardsTaken } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_HELP = 'help';
export const SCREEN_CLEAR = 'clear';
export const SCREEN_VICTORY = 'victory';
export const SCREEN_OVER = 'over';

export function cellSize(world) {
  return Math.min(BOARD.width / world.maze.cols, BOARD.height / world.maze.rows);
}
export function boardOrigin(world) {
  const cell = cellSize(world);
  return {
    x: BOARD.x + (BOARD.width - cell * world.maze.cols) / 2,
    y: BOARD.y + (BOARD.height - cell * world.maze.rows) / 2,
    cell,
  };
}
export function cellAtPoint(world, px, py) {
  const { x, y, cell } = boardOrigin(world);
  return { cx: Math.floor((px - x) / cell), cy: Math.floor((py - y) / cell) };
}

/** Clickable buttons for the current screen; main.js hit-tests pointer clicks. */
export function buttonsFor(screen) {
  if (screen === SCREEN_TITLE) {
    return [
      { id: 'start', x: 490, y: 470, w: 300, h: 56, label: '▶  Enter the Vault' },
      ...DIFFICULTIES.map((d, i) => ({
        id: `difficulty-${i}`, x: 340 + i * 210, y: 552, w: 190, h: 40, label: d.label,
      })),
      { id: 'help', x: 540, y: 616, w: 200, h: 40, label: 'How to play' },
    ];
  }
  if (screen === SCREEN_CLEAR) return [{ id: 'next', x: 490, y: 520, w: 300, h: 56, label: 'Descend deeper ▶' }];
  if (screen === SCREEN_VICTORY || screen === SCREEN_OVER) {
    return [{ id: 'again', x: 490, y: 540, w: 300, h: 56, label: '↻  New run' }];
  }
  if (screen === SCREEN_HELP || screen === SCREEN_PAUSE) {
    return [{ id: 'resume', x: 515, y: 600, w: 250, h: 48, label: screen === SCREEN_PAUSE ? 'Resume' : 'Back' }];
  }
  return [
    { id: 'pause', x: 1136, y: 18, w: 52, h: 40, label: '❚❚' },
    { id: 'mute', x: 1196, y: 18, w: 52, h: 40, label: '♪' },
  ];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function panel(ctx, x, y, w, h, fill = COLORS.panel) {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, value, x, y, size, color = COLORS.parchment, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px Georgia, "Times New Roman", serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

export function drawGame(ctx, world, ui, now) {
  ctx.fillStyle = COLORS.ink;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawBackdrop(ctx, now);
  drawHeader(ctx, world, ui);
  panel(ctx, BOARD.x - 8, BOARD.y - 8, BOARD.width + 16, BOARD.height + 16, '#101527');
  drawMaze(ctx, world, ui, now);
  drawPanel(ctx, world, ui, now);
  if (ui.screen !== SCREEN_PLAY) drawScreen(ctx, world, ui, now);
}

function drawBackdrop(ctx, now) {
  const gradient = ctx.createRadialGradient(640, 300, 80, 640, 360, 900);
  gradient.addColorStop(0, '#1a2140');
  gradient.addColorStop(1, COLORS.ink);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = 'rgba(255,200,87,0.5)';
  for (let i = 0; i < 70; i += 1) {
    const x = ((i * 173) % 1280) + Math.sin(now * 0.0004 + i) * 6;
    const y = ((i * 97) % 720) + Math.cos(now * 0.0003 + i * 2) * 4;
    ctx.globalAlpha = 0.12 + 0.12 * Math.sin(now * 0.001 + i * 1.7);
    ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHeader(ctx, world, ui) {
  text(ctx, '✦ EMBERLIGHT MAZE', 28, 38, 30, COLORS.gold, 'left', 700);
  text(ctx, `Level ${world.levelIndex + 1} · ${world.level.name} · ${world.difficulty.label}`,
    28, 68, 16, COLORS.muted);
  const stats = [
    ['⏱ TIME', formatTime(world.time)],
    ['👣 STEPS', String(world.steps)],
    ['◆ SHARDS', `${shardsTaken(world)}/${world.shards.length}`],
    ['★ SCORE', String(ui.screen === SCREEN_CLEAR || ui.screen === SCREEN_VICTORY ? ui.totalScore : ui.totalScore + world.score)],
  ];
  stats.forEach(([label, value], i) => {
    const x = 560 + i * 140;
    panel(ctx, x, 14, 128, 56, '#151a2b');
    text(ctx, label, x + 64, 32, 12, COLORS.muted, 'center', 700);
    text(ctx, value, x + 64, 54, 22, COLORS.parchment, 'center', 700);
  });
  for (const button of buttonsFor(SCREEN_PLAY)) drawButton(ctx, button, ui, false);
}

function drawButton(ctx, button, ui, active) {
  const hover = ui.mouse && ui.mouse.x >= button.x && ui.mouse.x <= button.x + button.w
    && ui.mouse.y >= button.y && ui.mouse.y <= button.y + button.h;
  roundRect(ctx, button.x, button.y, button.w, button.h, 12);
  ctx.fillStyle = active ? '#8a5a1d' : hover ? '#2c3760' : '#1d2440';
  ctx.fill();
  ctx.strokeStyle = active || hover ? COLORS.gold : COLORS.panelEdge;
  ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, button.label, button.x + button.w / 2, button.y + button.h / 2 + 1,
    button.h > 48 ? 22 : 17, COLORS.parchment, 'center', 700);
}

function drawMaze(ctx, world, ui, now) {
  const { x: ox, y: oy, cell } = boardOrigin(world);
  const { maze, player } = world;
  ctx.save();
  roundRect(ctx, ox, oy, cell * maze.cols, cell * maze.rows, 8);
  ctx.clip();
  ctx.fillStyle = COLORS.fog;
  ctx.fillRect(ox, oy, cell * maze.cols, cell * maze.rows);

  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const index = y * maze.cols + x;
      const explored = world.explored[index];
      const dx = x + 0.5 - player.x; const dy = y + 0.5 - player.y;
      const dist = Math.hypot(dx, dy);
      const lit = Math.max(0, 1 - dist / (world.difficulty.lantern + 0.6));
      if (!explored && lit <= 0) continue;
      const px = ox + x * cell; const py = oy + y * cell;
      if (maze.grid[index] === 1) {
        ctx.fillStyle = shade(COLORS.wall, 0.80 + 0.50 * lit);
        ctx.fillRect(px, py, cell, cell);
        ctx.fillStyle = shade(COLORS.wallTop, 0.80 + 0.50 * lit);
        ctx.fillRect(px + 1, py + 1, cell - 2, Math.max(3, cell * 0.22));
        ctx.fillStyle = shade(COLORS.wallDark, 0.80 + 0.50 * lit);
        ctx.fillRect(px + 1, py + cell - Math.max(3, cell * 0.18), cell - 2, Math.max(3, cell * 0.18) - 1);
      } else {
        ctx.fillStyle = shade((x + y) % 2 ? COLORS.floor : COLORS.floorAlt, 1.05 + 0.45 * lit);
        ctx.fillRect(px, py, cell, cell);
      }
    }
  }
  for (const item of world.decor) drawDecor(ctx, world, item, ox, oy, cell);
  drawExit(ctx, world, ox, oy, cell, now);
  for (const shard of world.shards) if (!shard.taken) drawShard(ctx, world, shard, ox, oy, cell, now);
  for (const torch of world.torches) drawTorch(ctx, world, torch, ox, oy, cell, now);
  if (ui.hoverPath && ui.hoverPath.length > 1) drawPath(ctx, ui.hoverPath, ox, oy, cell, 'rgba(63,208,201,0.55)');
  if (ui.walkPath && ui.walkPath.length) drawPath(ctx, ui.walkPath, ox, oy, cell, 'rgba(255,200,87,0.8)');
  for (const warden of world.wardens) drawWarden(ctx, world, warden, ox, oy, cell, now);
  drawPlayer(ctx, world, ox, oy, cell, now);
  drawParticles(ctx, world, ox, oy, cell);
  drawCompass(ctx, world, ox, oy, cell, now);
  // Lantern glow over everything nearby.
  const px = ox + player.x * cell; const py = oy + player.y * cell;
  const glow = ctx.createRadialGradient(px, py, cell * 0.4, px, py, cell * world.difficulty.lantern);
  glow.addColorStop(0, 'rgba(255,180,84,0.20)');
  glow.addColorStop(0.7, 'rgba(255,140,66,0.07)');
  glow.addColorStop(1, 'rgba(255,140,66,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(ox, oy, cell * maze.cols, cell * maze.rows);
  ctx.restore();
}

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * factor));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * factor));
  const b = Math.min(255, Math.round((n & 255) * factor));
  return `rgb(${r},${g},${b})`;
}

function visible(world, x, y) {
  const dx = x + 0.5 - world.player.x; const dy = y + 0.5 - world.player.y;
  return Math.hypot(dx, dy) <= world.difficulty.lantern + 0.6
    || world.explored[y * world.maze.cols + x];
}

function drawDecor(ctx, world, item, ox, oy, cell) {
  if (!visible(world, item.x, item.y)) return;
  const px = ox + item.x * cell; const py = oy + item.y * cell;
  if (item.kind === 'moss') {
    ctx.fillStyle = 'rgba(127,176,105,0.35)';
    ctx.beginPath();
    ctx.ellipse(px + cell * 0.3, py + cell * 0.72, cell * 0.22, cell * 0.10, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(10,12,22,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(px + cell * 0.2, py + cell * 0.8);
    ctx.lineTo(px + cell * 0.45, py + cell * 0.55);
    ctx.lineTo(px + cell * 0.7, py + cell * 0.66);
    ctx.stroke();
  }
}

function drawExit(ctx, world, ox, oy, cell, now) {
  const open = gateOpen(world);
  if (!visible(world, world.exit.x, world.exit.y) && !open) return;
  const px = ox + world.exit.x * cell; const py = oy + world.exit.y * cell;
  const cx = px + cell / 2; const cy = py + cell / 2;
  ctx.fillStyle = open ? '#123c3a' : '#2a2038';
  roundRect(ctx, px + 2, py + 2, cell - 4, cell - 4, 6); ctx.fill();
  ctx.strokeStyle = open ? COLORS.teal : '#8b7bb8';
  ctx.lineWidth = 2.5; ctx.stroke();
  if (open) {
    for (let i = 0; i < 3; i += 1) {
      ctx.strokeStyle = `rgba(63,208,201,${0.75 - i * 0.2})`;
      ctx.lineWidth = 2.4 - i * 0.5;
      ctx.beginPath();
      ctx.arc(cx, cy, cell * (0.34 - i * 0.09), now * 0.003 + i * 2.1, now * 0.003 + i * 2.1 + 4.2);
      ctx.stroke();
    }
    text(ctx, 'EXIT', cx, py - 9, 13, COLORS.teal, 'center', 800);
  } else {
    text(ctx, '🔒', cx, cy + 1, cell * 0.52, COLORS.parchment, 'center');
    text(ctx, 'SEALED', cx, py - 9, 11, '#b7a6dd', 'center', 800);
  }
}

function drawShard(ctx, world, shard, ox, oy, cell, now) {
  if (!visible(world, shard.x, shard.y)) return;
  const cx = ox + (shard.x + 0.5) * cell;
  const cy = oy + (shard.y + 0.5) * cell + Math.sin(now * 0.004 + shard.phase) * cell * 0.07;
  const r = cell * 0.30;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 2.4);
  glow.addColorStop(0, 'rgba(255,200,87,0.55)');
  glow.addColorStop(1, 'rgba(255,200,87,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, r * 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.62, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.62, cy);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.55); ctx.lineTo(cx + r * 0.3, cy); ctx.lineTo(cx, cy + r * 0.55); ctx.lineTo(cx - r * 0.3, cy);
  ctx.closePath(); ctx.fill();
}

function drawTorch(ctx, world, torch, ox, oy, cell, now) {
  if (!visible(world, torch.x, torch.y)) return;
  const cx = ox + (torch.x + 0.5) * cell;
  const cy = oy + (torch.y + 0.78) * cell;
  const flicker = 1 + Math.sin(now * 0.02 + torch.phase) * 0.16;
  ctx.fillStyle = '#5a3a22';
  ctx.fillRect(cx - 2, cy, 4, cell * 0.3);
  const flame = ctx.createRadialGradient(cx, cy - cell * 0.12, 1, cx, cy - cell * 0.12, cell * 0.27 * flicker);
  flame.addColorStop(0, 'rgba(255,230,160,0.95)');
  flame.addColorStop(0.45, 'rgba(255,140,66,0.75)');
  flame.addColorStop(1, 'rgba(255,90,40,0)');
  ctx.fillStyle = flame;
  ctx.beginPath(); ctx.arc(cx, cy - cell * 0.12, cell * 0.27 * flicker, 0, Math.PI * 2); ctx.fill();
}

function drawPath(ctx, path, ox, oy, cell, color) {
  ctx.fillStyle = color;
  for (const [x, y] of path.slice(1)) {
    ctx.beginPath();
    ctx.arc(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, Math.max(2.4, cell * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, world, ox, oy, cell, now) {
  const player = world.player;
  const px = ox + player.x * cell; const py = oy + player.y * cell;
  const bob = Math.hypot(player.vx, player.vy) > 0.1 ? Math.sin(now * 0.02) * cell * 0.045 : 0;
  const blink = player.invuln > 0 && Math.floor(now / 90) % 2 === 0;
  ctx.globalAlpha = blink ? 0.35 : 1;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(px, py + cell * 0.30, cell * 0.26, cell * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak
  ctx.fillStyle = '#c75146';
  ctx.beginPath();
  ctx.moveTo(px, py - cell * 0.34 + bob);
  ctx.quadraticCurveTo(px + cell * 0.30, py + cell * 0.05 + bob, px + cell * 0.24, py + cell * 0.32);
  ctx.lineTo(px - cell * 0.24, py + cell * 0.32);
  ctx.quadraticCurveTo(px - cell * 0.30, py + cell * 0.05 + bob, px, py - cell * 0.34 + bob);
  ctx.fill();
  // Hood and face
  ctx.fillStyle = '#8f352e';
  ctx.beginPath(); ctx.arc(px, py - cell * 0.20 + bob, cell * 0.21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath(); ctx.arc(px + player.facing * cell * 0.03, py - cell * 0.17 + bob, cell * 0.135, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath();
  ctx.arc(px + player.facing * cell * 0.08, py - cell * 0.19 + bob, cell * 0.028, 0, Math.PI * 2);
  ctx.fill();
  // Lantern in hand
  const lx = px + player.facing * cell * 0.34;
  const ly = py + cell * 0.08 + bob;
  ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(px + player.facing * cell * 0.16, py + bob); ctx.lineTo(lx, ly - cell * 0.12); ctx.stroke();
  ctx.fillStyle = '#2e2a3a';
  roundRect(ctx, lx - cell * 0.10, ly - cell * 0.12, cell * 0.20, cell * 0.26, 3); ctx.fill();
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath(); ctx.arc(lx, ly + cell * 0.01, cell * 0.065, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawWarden(ctx, world, warden, ox, oy, cell, now) {
  const cellX = Math.floor(warden.x); const cellY = Math.floor(warden.y);
  if (!visible(world, cellX, cellY)) return;
  const px = ox + warden.x * cell;
  const py = oy + warden.y * cell + Math.sin(now * 0.005 + warden.phase) * cell * 0.05;
  const glow = ctx.createRadialGradient(px, py, 1, px, py, cell * 0.85);
  glow.addColorStop(0, warden.chasing ? 'rgba(255,80,100,0.35)' : 'rgba(120,90,200,0.28)');
  glow.addColorStop(1, 'rgba(120,90,200,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(px, py, cell * 0.85, 0, Math.PI * 2); ctx.fill();
  // Tattered shadow body with a wavy hem.
  ctx.fillStyle = '#17122b';
  ctx.strokeStyle = warden.chasing ? '#ff6b81' : '#8b7bb8';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(px - cell * 0.26, py + cell * 0.34);
  ctx.quadraticCurveTo(px - cell * 0.34, py - cell * 0.30, px, py - cell * 0.38);
  ctx.quadraticCurveTo(px + cell * 0.34, py - cell * 0.30, px + cell * 0.26, py + cell * 0.34);
  for (let i = 0; i < 4; i += 1) {
    const hx = px + cell * (0.26 - i * 0.17);
    ctx.lineTo(hx - cell * 0.085, py + cell * (0.34 - (i % 2) * 0.12));
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Hollow eyes that flare when it has your scent.
  ctx.fillStyle = warden.chasing ? '#ff4757' : '#c9b8ff';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(px + side * cell * 0.11, py - cell * 0.12, cell * 0.045, cell * 0.075, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (warden.chasing) text(ctx, '!', px, py - cell * 0.58, cell * 0.42, '#ff6b81', 'center', 800);
}

function drawParticles(ctx, world, ox, oy, cell) {
  for (const particle of world.particles) {
    ctx.globalAlpha = Math.max(0, 1 - particle.age / particle.life);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(ox + particle.x * cell, oy + particle.y * cell, Math.max(1.6, cell * 0.055), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** A small ember arrow at the delver's shoulder pointing to the next objective. */
function drawCompass(ctx, world, ox, oy, cell, now) {
  const target = gateOpen(world)
    ? { x: world.exit.x + 0.5, y: world.exit.y + 0.5, color: COLORS.teal }
    : (() => {
      const remaining = world.shards.filter((s) => !s.taken);
      if (!remaining.length) return null;
      const nearest = remaining.reduce((best, shard) => {
        const d = Math.hypot(shard.x + 0.5 - world.player.x, shard.y + 0.5 - world.player.y);
        return !best || d < best.d ? { shard, d } : best;
      }, null).shard;
      return { x: nearest.x + 0.5, y: nearest.y + 0.5, color: COLORS.gold };
    })();
  if (!target) return;
  const angle = Math.atan2(target.y - world.player.y, target.x - world.player.x);
  const px = ox + world.player.x * cell + Math.cos(angle) * cell * 0.62;
  const py = oy + world.player.y * cell + Math.sin(angle) * cell * 0.62
    + Math.sin(now * 0.006) * 2;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(angle);
  ctx.fillStyle = target.color;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.moveTo(cell * 0.16, 0);
  ctx.lineTo(-cell * 0.10, cell * 0.10);
  ctx.lineTo(-cell * 0.04, 0);
  ctx.lineTo(-cell * 0.10, -cell * 0.10);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawPanel(ctx, world, ui, now) {
  panel(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height);
  text(ctx, '🗺  VAULT MAP', PANEL.x + 22, PANEL.y + 30, 19, COLORS.gold, 'left', 700);
  text(ctx, `${exploredPercent(world)}% explored`, PANEL.x + PANEL.width - 22, PANEL.y + 30, 15, COLORS.muted, 'right');
  drawMinimap(ctx, world, now);
  let y = PANEL.y + 330;
  text(ctx, '♥'.repeat(world.hearts) + '♡'.repeat(Math.max(0, world.difficulty.hearts - world.hearts)),
    PANEL.x + 22, y, 24, COLORS.rose);
  text(ctx, 'SPRINT', PANEL.x + 150, y, 12, COLORS.muted, 'left', 700);
  roundRect(ctx, PANEL.x + 150, y + 14, 168, 10, 5);
  ctx.fillStyle = '#0e1222'; ctx.fill();
  roundRect(ctx, PANEL.x + 150, y + 14, 168 * (world.stamina / PLAYER.staminaMax), 10, 5);
  ctx.fillStyle = COLORS.teal; ctx.fill();
  y += 52;
  panel(ctx, PANEL.x + 16, y - 22, PANEL.width - 32, 74, '#101527');
  wrapText(ctx, world.message, PANEL.x + 30, y - 2, PANEL.width - 60, 17, COLORS.parchment);
  y += 70;
  const legend = [
    ['◆', COLORS.gold, `Sun shards  ${shardsTaken(world)}/${world.shards.length} — they unseal the gate`],
    ['◎', COLORS.teal, gateOpen(world) ? 'Exit gate OPEN — reach it!' : 'Exit gate sealed until every shard is yours'],
    ['✦', '#c75146', 'You, and your lantern light'],
    ['●', '#8b7bb8', 'Shadow wardens hunt by lantern-light'],
  ];
  for (const [glyph, color, label] of legend) {
    text(ctx, glyph, PANEL.x + 30, y, 18, color, 'center', 800);
    text(ctx, label, PANEL.x + 52, y, 14.5, COLORS.muted);
    y += 27;
  }
  y += 4;
  text(ctx, 'WASD / arrows · Shift sprint · click to walk', PANEL.x + 22, y, 14, COLORS.muted); y += 23;
  text(ctx, 'P pause · R restart · M mute · H help', PANEL.x + 22, y, 14, COLORS.muted);
  if (ui.best) {
    text(ctx, `Best vault run: ${ui.best}`, PANEL.x + 22, PANEL.y + PANEL.height - 24, 14, COLORS.gold);
  }
}

function drawMinimap(ctx, world, now) {
  const { maze } = world;
  const boxW = PANEL.width - 44; const boxH = 248;
  const cell = Math.min(boxW / maze.cols, boxH / maze.rows);
  const ox = PANEL.x + (PANEL.width - cell * maze.cols) / 2;
  const oy = PANEL.y + 52;
  roundRect(ctx, ox - 6, oy - 6, cell * maze.cols + 12, cell * maze.rows + 12, 10);
  ctx.fillStyle = '#0a0e1c'; ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge; ctx.stroke();
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const index = y * maze.cols + x;
      if (!world.explored[index]) continue;
      ctx.fillStyle = maze.grid[index] === 1 ? '#39466f' : '#a8b6dd';
      ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  for (const shard of world.shards) {
    if (shard.taken || !world.explored[shard.y * maze.cols + shard.x]) continue;
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath(); ctx.arc(ox + (shard.x + 0.5) * cell, oy + (shard.y + 0.5) * cell, cell * 0.42, 0, Math.PI * 2); ctx.fill();
  }
  if (world.explored[world.exit.y * maze.cols + world.exit.x] || gateOpen(world)) {
    ctx.strokeStyle = gateOpen(world) ? COLORS.teal : '#b7a6dd';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + world.exit.x * cell + 1, oy + world.exit.y * cell + 1, cell - 2, cell - 2);
    if (gateOpen(world) && Math.floor(now / 400) % 2 === 0) {
      text(ctx, 'EXIT', ox + (world.exit.x + 0.5) * cell, oy + world.exit.y * cell - 8, 11, COLORS.teal, 'center', 800);
    }
  }
  for (const warden of world.wardens) {
    const wx = Math.floor(warden.x); const wy = Math.floor(warden.y);
    if (!world.explored[wy * maze.cols + wx]) continue;
    ctx.fillStyle = warden.chasing ? '#ff4757' : '#8b7bb8';
    ctx.beginPath();
    ctx.arc(ox + warden.x * cell, oy + warden.y * cell, Math.max(2.8, cell * 0.34), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ff5a4e';
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(ox + world.player.x * cell, oy + world.player.y * cell, Math.max(3.4, cell * 0.42), 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
}

function wrapText(ctx, value, x, y, maxWidth, size, color) {
  ctx.font = `600 ${size}px Georgia, serif`;
  const words = value.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxWidth && line) { lines.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  lines.slice(0, 3).forEach((entry, i) => text(ctx, entry, x, y + i * (size + 5), size, color));
}

function drawScreen(ctx, world, ui, now) {
  ctx.fillStyle = ui.screen === SCREEN_TITLE ? 'rgba(6,8,16,0.55)' : 'rgba(6,8,16,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (ui.screen === SCREEN_TITLE) {
    text(ctx, '✦', 640, 118, 44, COLORS.gold, 'center');
    text(ctx, 'EMBERLIGHT MAZE', 640, 188, 72, COLORS.parchment, 'center', 800);
    text(ctx, 'Five torch-lit vaults. Every sun shard, then the gate — before the wardens find you.',
      640, 242, 21, COLORS.muted, 'center');
    const cards = [
      ['◆', 'Gather shards', 'Dead ends hide them;\nyour map remembers.'],
      ['◎', 'Unseal the gate', 'The exit opens only\nwhen every shard is yours.'],
      ['⏱', 'Race the dark', 'Timed, step-counted runs\nacross five vaults.'],
    ];
    cards.forEach(([glyph, title, body], i) => {
      const x = 250 + i * 275;
      panel(ctx, x, 286, 255, 140, 'rgba(21,26,43,0.94)');
      text(ctx, glyph, x + 127, 322, 34, COLORS.gold, 'center', 800);
      text(ctx, title, x + 127, 360, 21, COLORS.parchment, 'center', 700);
      body.split('\n').forEach((line, j) => text(ctx, line, x + 127, 388 + j * 22, 15, COLORS.muted, 'center'));
    });
  } else if (ui.screen === SCREEN_HELP) {
    panel(ctx, 340, 110, 600, 470, 'rgba(21,26,43,0.97)');
    text(ctx, 'How to play', 640, 158, 40, COLORS.gold, 'center', 800);
    const lines = [
      'Move with WASD or the arrow keys. Hold Shift to sprint (watch the teal bar).',
      'Or click any corridor you have explored — a dotted path previews, then you walk it.',
      'Your lantern reveals the vault; explored corridors fill in on the map at right.',
      'Sun shards ◆ hide at dead ends. Collect them all to unseal the exit gate ◎.',
      'Shadow wardens patrol the halls — touching one costs a heart. Sprint away!',
      'Each vault is timed and step-counted. Fewer steps and a faster escape score more.',
      'Clear all five vaults for a full run. P pauses, R restarts the vault, M mutes.',
    ];
    lines.forEach((line, i) => wrapText(ctx, `•  ${line}`, 386, 214 + i * 50, 508, 17, COLORS.parchment));
  } else if (ui.screen === SCREEN_PAUSE) {
    text(ctx, 'Paused', 640, 300, 64, COLORS.parchment, 'center', 800);
    text(ctx, 'The lantern waits. So do the wardens.', 640, 356, 20, COLORS.muted, 'center');
  } else if (ui.screen === SCREEN_CLEAR) {
    text(ctx, '◎  Vault escaped!', 640, 250, 60, COLORS.teal, 'center', 800);
    text(ctx, `${world.level.name} cleared in ${formatTime(world.time)} · ${world.steps} steps · ${exploredPercent(world)}% mapped`,
      640, 316, 22, COLORS.parchment, 'center');
    text(ctx, `Score so far: ${ui.totalScore}`, 640, 362, 24, COLORS.gold, 'center', 700);
    text(ctx, 'A deeper, darker vault waits below…', 640, 410, 19, COLORS.muted, 'center');
  } else if (ui.screen === SCREEN_VICTORY) {
    text(ctx, '✦  Heart of the Vault claimed!', 640, 230, 54, COLORS.gold, 'center', 800);
    text(ctx, `Full run: ${formatTime(ui.runTime)} · ${ui.runSteps} steps`, 640, 300, 24, COLORS.parchment, 'center');
    text(ctx, `Final score: ${ui.totalScore}`, 640, 352, 34, COLORS.gold, 'center', 800);
    text(ctx, ui.newBest ? '★ A new best run for this vault!' : 'The vault resets. The lantern is lit again.',
      640, 410, 19, COLORS.muted, 'center');
  } else if (ui.screen === SCREEN_OVER) {
    text(ctx, 'The dark keeps this one', 640, 260, 56, COLORS.rose, 'center', 800);
    text(ctx, `You reached ${world.level.name} · score ${ui.totalScore + world.score}`, 640, 330, 22, COLORS.parchment, 'center');
    text(ctx, 'Relight the lantern and try a new seed.', 640, 380, 19, COLORS.muted, 'center');
  }
  for (const button of buttonsFor(ui.screen)) {
    const active = button.id.startsWith('difficulty-')
      && Number(button.id.split('-')[1]) === ui.difficultyIndex;
    drawButton(ctx, button, ui, active);
  }
  if (ui.screen === SCREEN_TITLE) {
    text(ctx, 'Keyboard + mouse · sound on first click · M to mute', 640, 692, 14, COLORS.muted, 'center');
  }
}
