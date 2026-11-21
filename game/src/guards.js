// guards.js — guard patrol, vision, suspicion, chase and search AI.
import {
  GUARD_PATROL_SPEED, GUARD_INVESTIGATE_SPEED, GUARD_CHASE_SPEED,
  GUARD_VIEW_RANGE, GUARD_VIEW_HALF_ANGLE, GUARD_HEAR_RANGE,
  GUARD_CATCH_RADIUS, GUARD_BUSH_SPOT_RANGE,
  DETECT_FILL_RATE, DETECT_DECAY_RATE, ALARM_HOLD_TIME, SEARCH_TIME,
} from "./config.js";
import { findPath, hasLineOfSight, collideCircle, isBushTile } from "./levels.js";

export function makeGuard(def, index) {
  const start = def.waypoints[0];
  return {
    index,
    x: start[0] * 40 + 20,
    y: start[1] * 40 + 20,
    dir: 0, // facing angle, radians
    state: "patrol", // patrol | investigate | chase | search | return
    waypointIndex: 1 % def.waypoints.length,
    waypoints: def.waypoints.map(([tx, ty]) => ({ x: tx * 40 + 20, y: ty * 40 + 20 })),
    pause: def.pause || 1,
    pauseTimer: 0,
    path: [],
    pathIndex: 0,
    target: null, // investigation / last-seen point {x,y}
    detect: 0, // 0..1 suspicion meter toward the player
    alerted: false, // fully detected: chasing
    loseSightTimer: 0,
    searchTimer: 0,
    lookTimer: 0,
    lookDir: 0,
    stuckTimer: 0,
  };
}

// Can this guard see the player right now?
export function guardSeesPlayer(guard, player, level) {
  const dx = player.x - guard.x, dy = player.y - guard.y;
  const dist = Math.hypot(dx, dy);
  if (dist > GUARD_VIEW_RANGE) return false;
  const angleTo = Math.atan2(dy, dx);
  let diff = angleTo - guard.dir;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) > GUARD_VIEW_HALF_ANGLE) return false;
  if (!hasLineOfSight(level.walls, guard.x, guard.y, player.x, player.y)) return false;
  // Hidden in a shadow-bush unless the guard is right on top of you.
  if (player.inBush && dist > GUARD_BUSH_SPOT_RANGE) return false;
  return true;
}

function moveAlongPath(guard, level, speed, dt) {
  if (!guard.path.length || guard.pathIndex >= guard.path.length) return true;
  const wp = guard.path[guard.pathIndex];
  const dx = wp.x - guard.x, dy = wp.y - guard.y;
  const dist = Math.hypot(dx, dy);
  const step = speed * dt;
  if (dist <= Math.max(step, 3)) {
    guard.x = wp.x; guard.y = wp.y;
    guard.pathIndex++;
    return guard.pathIndex >= guard.path.length;
  }
  guard.x += (dx / dist) * step;
  guard.y += (dy / dist) * step;
  guard.dir = Math.atan2(dy, dx);
  return false;
}

function setPath(guard, level, tx, ty) {
  guard.path = findPath(level.walls, { x: guard.x, y: guard.y }, { x: tx, y: ty });
  guard.pathIndex = 0;
}

export function updateGuard(guard, dt, ctx) {
  const { player, level, onCaught, onSpotted, noiseEvents } = ctx;
  const sees = guardSeesPlayer(guard, player, level);

  // --- detection meter ---
  if (sees) {
    const dist = Math.hypot(player.x - guard.x, player.y - guard.y);
    const closeness = 1 - dist / (GUARD_VIEW_RANGE + 60);
    guard.detect = Math.min(1, guard.detect + DETECT_FILL_RATE * (0.45 + closeness) * dt);
    guard.target = { x: player.x, y: player.y };
    if (guard.detect >= 1 && !guard.alerted) {
      guard.alerted = true;
      guard.state = "chase";
      guard.loseSightTimer = 0;
      onSpotted(guard);
    }
  } else if (!guard.alerted) {
    guard.detect = Math.max(0, guard.detect - DETECT_DECAY_RATE * dt);
  }

  // --- hearing: a noise ping inside earshot draws an investigation ---
  if (!guard.alerted) {
    for (const n of noiseEvents) {
      const d = Math.hypot(n.x - guard.x, n.y - guard.y);
      if (d <= Math.min(n.radius, GUARD_HEAR_RANGE + 60)) {
        if (guard.state === "patrol" || guard.state === "return") {
          guard.state = "investigate";
          guard.target = { x: n.x, y: n.y };
          setPath(guard, level, n.x, n.y);
        }
        break;
      }
    }
  }

  // --- state machine ---
  if (guard.state === "patrol") {
    if (guard.pauseTimer > 0) {
      guard.pauseTimer -= dt;
      guard.lookTimer -= dt;
      if (guard.lookTimer <= 0) {
        guard.lookTimer = 0.9 + Math.random() * 0.8;
        guard.lookDir = guard.dir + (Math.random() - 0.5) * 2.2;
      }
      guard.dir += (guard.lookDir - guard.dir) * Math.min(1, dt * 3);
    } else {
      const wp = guard.waypoints[guard.waypointIndex];
      if (!guard.path.length) setPath(guard, level, wp.x, wp.y);
      if (moveAlongPath(guard, level, GUARD_PATROL_SPEED, dt)) {
        guard.path = [];
        guard.waypointIndex = (guard.waypointIndex + 1) % guard.waypoints.length;
        guard.pauseTimer = guard.pause;
        guard.lookTimer = 0;
      }
    }
  } else if (guard.state === "investigate") {
    if (!guard.path.length) setPath(guard, level, guard.target.x, guard.target.y);
    if (moveAlongPath(guard, level, GUARD_INVESTIGATE_SPEED, dt)) {
      guard.path = [];
      guard.state = "search";
      guard.searchTimer = 2.2;
      guard.lookTimer = 0;
    }
  } else if (guard.state === "chase") {
    if (sees) {
      guard.loseSightTimer = 0;
      guard.target = { x: player.x, y: player.y };
      // Re-path only twice a second: rebuilding every frame strands the
      // guard on its own tile (path[0] is where it already stands).
      guard.repathTimer = (guard.repathTimer || 0) - dt;
      if (!guard.path.length || guard.repathTimer <= 0) {
        setPath(guard, level, player.x, player.y);
        guard.repathTimer = 0.5;
      }
    } else {
      guard.loseSightTimer += dt;
      if (guard.loseSightTimer > ALARM_HOLD_TIME) {
        guard.alerted = false;
        guard.detect = 0.55;
        guard.state = "search";
        guard.searchTimer = SEARCH_TIME;
        guard.lookTimer = 0;
      }
    }
    if (guard.path.length) moveAlongPath(guard, level, GUARD_CHASE_SPEED, dt);
    else {
      // Head straight at the last-seen point if pathing failed.
      const dx = guard.target.x - guard.x, dy = guard.target.y - guard.y;
      const d = Math.hypot(dx, dy);
      if (d > 4) {
        guard.x += (dx / d) * GUARD_CHASE_SPEED * dt;
        guard.y += (dy / d) * GUARD_CHASE_SPEED * dt;
        guard.dir = Math.atan2(dy, dx);
      }
    }
    const cd = Math.hypot(player.x - guard.x, player.y - guard.y);
    if (cd <= GUARD_CATCH_RADIUS) onCaught(guard);
  } else if (guard.state === "search") {
    guard.searchTimer -= dt;
    guard.lookTimer -= dt;
    if (guard.lookTimer <= 0) {
      guard.lookTimer = 0.7 + Math.random() * 0.7;
      guard.lookDir = Math.random() * Math.PI * 2;
    }
    guard.dir += (guard.lookDir - guard.dir) * Math.min(1, dt * 4);
    if (guard.searchTimer <= 0) {
      guard.state = "return";
      const wp = guard.waypoints[guard.waypointIndex];
      setPath(guard, level, wp.x, wp.y);
    }
  } else if (guard.state === "return") {
    if (!guard.path.length) {
      const wp = guard.waypoints[guard.waypointIndex];
      setPath(guard, level, wp.x, wp.y);
    }
    if (moveAlongPath(guard, level, GUARD_PATROL_SPEED, dt)) {
      guard.path = [];
      guard.state = "patrol";
      guard.pauseTimer = 0.4;
    }
  }

  // Keep guards out of walls and inside the floor.
  const fixed = collideCircle(level.walls, guard.x, guard.y, 13);
  guard.x = fixed.x; guard.y = fixed.y;
  guard.inBush = isBushTile(level.bushes, Math.floor(guard.x / 40), Math.floor(guard.y / 40));
}

// Vision cone polygon (for rendering): ray-cast across the cone.
export function guardConePolygon(guard, level) {
  const pts = [{ x: guard.x, y: guard.y }];
  const rays = 18;
  for (let i = 0; i <= rays; i++) {
    const a = guard.dir - GUARD_VIEW_HALF_ANGLE + (2 * GUARD_VIEW_HALF_ANGLE * i) / rays;
    let rx = guard.x, ry = guard.y;
    let range = GUARD_VIEW_RANGE;
    const step = 8;
    for (let d = step; d <= GUARD_VIEW_RANGE; d += step) {
      const px = guard.x + Math.cos(a) * d, py = guard.y + Math.sin(a) * d;
      if (px < 0 || py < 0 || px >= 960 || py >= 600) { range = d; break; }
      if (isWallTileFromLevel(level, px, py)) { range = d; break; }
      rx = px; ry = py;
    }
    pts.push({ x: rx, y: ry });
  }
  return pts;
}

function isWallTileFromLevel(level, px, py) {
  return level.walls.has(Math.floor(px / 40) + "," + Math.floor(py / 40));
}
