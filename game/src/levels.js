// levels.js — the three gallery floors of Nightshade.
// '#' wall, '.' floor, 'B' shadow-bush (hiding cover), 'S' ember shard,
// 'P' player start, 'E' exit door. Guards patrol between tile waypoints.
import { COLS, ROWS } from "./config.js";

export const LEVELS = [
  {
    name: "Level 1 — The Ember Gallery",
    hint: "Sneak (hold Shift) to move silently. Grab all 3 ember shards, then slip out the green exit.",
    grid: [
      "########################",
      "#P...................S.#",
      "#....##.....B....##....#",
      "#......................#",
      "#..#......##......#....#",
      "#..#..............#....#",
      "#.....B......##........#",
      "#............S.........#",
      "#..##.....#......##....#",
      "#........#.....B.......#",
      "#..#..............#....#",
      "#....##......#.........#",
      "#...................#..#",
      "#S.......B......#...E..#",
      "########################",
    ],
    guards: [
      { waypoints: [[6, 3], [17, 3]], pause: 1.2 },
      { waypoints: [[6, 9], [17, 9]], pause: 1.2 },
    ],
  },
  {
    name: "Level 2 — The Vault Wing",
    hint: "More guards, tighter patrols. Throw a pebble (click / Space) to lure a guard away.",
    grid: [
      "########################",
      "#P..................S..#",
      "#....##....B....##.....#",
      "#......................#",
      "#..#....##....##...#...#",
      "#..#................#..#",
      "#.....B......##........#",
      "#..........S...........#",
      "#..##....#......##.....#",
      "#.......#.....B........#",
      "#..#.........S.....#...#",
      "#....##....#..........##",
      "#......................#",
      "#S.......B......#....E.#",
      "########################",
    ],
    guards: [
      { waypoints: [[4, 3], [19, 3]], pause: 0.9 },
      { waypoints: [[19, 12], [4, 12]], pause: 0.9 },
      { waypoints: [[8, 6], [15, 9]], pause: 1.4 },
    ],
  },
  {
    name: "Level 3 — The Ember Vault",
    hint: "The vault itself. Four guards, five shards. Stay in the shadows — a ghost run pays best.",
    grid: [
      "########################",
      "#P...#.....B....#....S.#",
      "#....#..##.....#.......#",
      "#....#.........#..##...#",
      "#..##.....#..........#.#",
      "#.........#..B...S#....#",
      "#..#...##.....#........#",
      "#......S......#...##...#",
      "#..##.....#........#...#",
      "#.....B......##........#",
      "#..#.....#......#..##..#",
      "#.......#...S.....#....#",
      "#..##.......#..........#",
      "#S....#..B.....#....#E.#",
      "########################",
    ],
    guards: [
      { waypoints: [[4, 7], [17, 7]], pause: 0.8 },
      { waypoints: [[11, 3], [11, 11]], pause: 0.8 },
      { waypoints: [[18, 9], [5, 9]], pause: 1.0 },
      { waypoints: [[16, 4], [16, 11]], pause: 1.2 },
    ],
  },
];

// Parse a level grid into walls, bushes, shards, player start and exit.
export function parseLevel(level) {
  const walls = new Set();
  const bushes = new Set();
  const shards = [];
  let playerStart = { x: 60, y: 60 };
  let exit = { x: 900, y: 540 };
  for (let y = 0; y < ROWS; y++) {
    const row = level.grid[y] || "";
    for (let x = 0; x < COLS; x++) {
      const c = row[x] || "#";
      const key = x + "," + y;
      if (c === "#") walls.add(key);
      else if (c === "B") bushes.add(key);
      else if (c === "S") shards.push({ tx: x, ty: y, taken: false });
      else if (c === "P") playerStart = { x: x * 40 + 20, y: y * 40 + 20 };
      else if (c === "E") exit = { x: x * 40 + 20, y: y * 40 + 20 };
    }
  }
  return { walls, bushes, shards, playerStart, exit };
}

export function isWallTile(walls, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return true;
  return walls.has(tx + "," + ty);
}

export function isBushTile(bushes, tx, ty) {
  return bushes.has(tx + "," + ty);
}

// Grid A* over floor tiles, for guard navigation. Returns pixel waypoints.
export function findPath(walls, fromPx, toPx) {
  const start = { x: Math.floor(fromPx.x / 40), y: Math.floor(fromPx.y / 40) };
  const goal = { x: Math.floor(toPx.x / 40), y: Math.floor(toPx.y / 40) };
  if (isWallTile(walls, goal.x, goal.y)) return [];
  const key = (x, y) => x + "," + y;
  const open = [{ x: start.x, y: start.y, g: 0, f: 0, parent: null }];
  const best = new Map([[key(start.x, start.y), 0]]);
  const closed = new Set();
  const heur = (x, y) => Math.abs(x - goal.x) + Math.abs(y - goal.y);
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const cur = open.splice(bi, 1)[0];
    const ck = key(cur.x, cur.y);
    if (closed.has(ck)) continue;
    closed.add(ck);
    if (cur.x === goal.x && cur.y === goal.y) {
      const cells = [];
      let n = cur;
      while (n) { cells.push(n); n = n.parent; }
      cells.reverse();
      return cells.map((c) => ({ x: c.x * 40 + 20, y: c.y * 40 + 20 }));
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (isWallTile(walls, nx, ny) || closed.has(key(nx, ny))) continue;
      const g = cur.g + 1;
      if (best.has(key(nx, ny)) && best.get(key(nx, ny)) <= g) continue;
      best.set(key(nx, ny), g);
      open.push({ x: nx, y: ny, g, f: g + heur(nx, ny), parent: cur });
    }
  }
  return [];
}

// Ray march from (x0,y0) to (x1,y1): true when no wall blocks the line.
export function hasLineOfSight(walls, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(dist / 8));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (isWallTile(walls, Math.floor((x0 + dx * t) / 40), Math.floor((y0 + dy * t) / 40))) return false;
  }
  return true;
}

// Circle-vs-wall collision: slide the circle out of solid tiles.
export function collideCircle(walls, x, y, r) {
  let nx = x, ny = y;
  for (let pass = 0; pass < 2; pass++) {
    const minTx = Math.floor((nx - r) / 40), maxTx = Math.floor((nx + r) / 40);
    const minTy = Math.floor((ny - r) / 40), maxTy = Math.floor((ny + r) / 40);
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (!isWallTile(walls, tx, ty)) continue;
        const cx = Math.max(tx * 40, Math.min(nx, tx * 40 + 40));
        const cy = Math.max(ty * 40, Math.min(ny, ty * 40 + 40));
        const ddx = nx - cx, ddy = ny - cy;
        const d2 = ddx * ddx + ddy * ddy;
        if (d2 < r * r) {
          if (d2 > 0.0001) {
            const d = Math.sqrt(d2);
            nx = cx + (ddx / d) * r;
            ny = cy + (ddy / d) * r;
          } else {
            ny = ty * 40 - r;
          }
        }
      }
    }
  }
  return { x: nx, y: ny };
}
