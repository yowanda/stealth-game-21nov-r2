// player.js — the thief Wren: movement, sneaking, noise and pebble throws.
import {
  PLAYER_RADIUS, PLAYER_WALK_SPEED, PLAYER_SNEAK_SPEED,
  PLAYER_NOISE_RADIUS, PLAYER_NOISE_INTERVAL,
  PEBBLE_COOLDOWN, PEBBLE_THROW_RANGE,
} from "./config.js";
import { collideCircle, isBushTile } from "./levels.js";

export function makePlayer(start) {
  return {
    x: start.x, y: start.y,
    dir: 0, // facing angle
    moving: false,
    sneaking: false,
    noiseTimer: 0,
    pebbles: 5,
    pebbleCooldown: 0,
    pebble: null, // flying pebble {x,y,tx,ty} or null
    inBush: false,
    stepPhase: 0,
  };
}

export function updatePlayer(player, dt, input, level, audio, emitNoise) {
  let mx = 0, my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  if (input.touchActive) {
    const dx = input.touchX - player.x, dy = input.touchY - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 14) { mx = dx / d; my = dy / d; }
  }
  const len = Math.hypot(mx, my);
  player.moving = len > 0.01;
  player.sneaking = !!input.sneak;
  if (player.moving) {
    const speed = player.sneaking ? PLAYER_SNEAK_SPEED : PLAYER_WALK_SPEED;
    const nx = player.x + (mx / len) * speed * dt;
    const ny = player.y + (my / len) * speed * dt;
    const fixed = collideCircle(level.walls, nx, ny, PLAYER_RADIUS);
    player.x = fixed.x; player.y = fixed.y;
    player.dir = Math.atan2(my, mx);
    player.stepPhase += dt * (player.sneaking ? 5 : 9);
    // Loud footsteps while running: guards can hear them.
    if (!player.sneaking) {
      player.noiseTimer -= dt;
      if (player.noiseTimer <= 0) {
        player.noiseTimer = PLAYER_NOISE_INTERVAL;
        emitNoise({ x: player.x, y: player.y, radius: PLAYER_NOISE_RADIUS, kind: "step" });
        audio.footstep(1.0);
      }
    }
  }

  player.inBush = isBushTile(level.bushes, Math.floor(player.x / 40), Math.floor(player.y / 40));

  // Pebble throw: click / Space lobs a pebble toward the mouse.
  player.pebbleCooldown = Math.max(0, player.pebbleCooldown - dt);
  if (input.throwQueued && player.pebbleCooldown <= 0 && player.pebbles > 0 && !player.pebble) {
    input.throwQueued = false;
    player.pebbles--;
    player.pebbleCooldown = PEBBLE_COOLDOWN;
    const tx = input.mouseX, ty = input.mouseY;
    const dx = tx - player.x, dy = ty - player.y;
    const d = Math.hypot(dx, dy);
    const cl = Math.min(d, PEBBLE_THROW_RANGE);
    player.pebble = {
      x: player.x, y: player.y,
      tx: player.x + (d > 0 ? (dx / d) * cl : 0),
      ty: player.y + (d > 0 ? (dy / d) * cl : 0),
      t: 0,
    };
    audio.throwPebble();
  } else {
    input.throwQueued = false;
  }

  if (player.pebble) {
    const p = player.pebble;
    p.t += dt * 2.4;
    if (p.t >= 1) {
      emitNoise({ x: p.tx, y: p.ty, radius: 130, kind: "pebble" });
      audio.pebbleLand();
      player.pebble = null;
    } else {
      p.x = player.x + (p.tx - player.x) * p.t;
      p.y = player.y + (p.ty - player.y) * p.t;
    }
  }
}
