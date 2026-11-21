// render.js — draws the whole night gallery on one canvas.
import { TILE, COLS, ROWS, VIEW_W, VIEW_H } from "./config.js";
import { guardConePolygon } from "./guards.js";

const FLOOR_A = "#2b2f3a";
const FLOOR_B = "#262a33";
const WALL_TOP = "#565e73";
const WALL_FACE = "#333947";
const BUSH = "#1d4a2c";
const BUSH_EDGE = "#2f7a44";

export function drawWorld(ctx, game) {
  const { level, player, guards, exit, time } = game;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);

  // --- floor: checker tiles with a faint moonlit sheen ---
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      ctx.fillStyle = (tx + ty) % 2 ? FLOOR_A : FLOOR_B;
      ctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
    }
  }
  // Moonlight shafts from the top windows.
  ctx.fillStyle = "rgba(150,180,255,0.045)";
  for (const sx of [120, 420, 720]) {
    ctx.beginPath();
    ctx.moveTo(sx, 0); ctx.lineTo(sx + 90, 0);
    ctx.lineTo(sx + 190, VIEW_H); ctx.lineTo(sx + 60, VIEW_H);
    ctx.closePath(); ctx.fill();
  }

  // --- shadow bushes (hiding cover) ---
  for (const key of level.bushes) {
    const [tx, ty] = key.split(",").map(Number);
    const cx = tx * TILE + TILE / 2, cy = ty * TILE + TILE / 2;
    ctx.fillStyle = BUSH;
    ctx.beginPath(); ctx.arc(cx, cy, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = BUSH_EDGE;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.5;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 11, cy + Math.sin(a) * 11, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // --- exit door: green glowing doorway ---
  const pulse = 0.55 + 0.25 * Math.sin(time * 3);
  ctx.save();
  ctx.shadowColor = "#39d98a";
  ctx.shadowBlur = 18 * pulse;
  ctx.fillStyle = "#123524";
  ctx.fillRect(exit.x - 17, exit.y - 17, 34, 34);
  ctx.fillStyle = `rgba(57,217,138,${pulse})`;
  ctx.font = "bold 15px sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("EXIT", exit.x, exit.y);
  ctx.restore();
  ctx.strokeStyle = "#39d98a";
  ctx.lineWidth = 2;
  ctx.strokeRect(exit.x - 17, exit.y - 17, 34, 34);

  // --- ember shards: glowing amber diamonds ---
  for (const s of level.shards) {
    if (s.taken) continue;
    const x = s.tx * TILE + 20, y = s.ty * TILE + 20;
    const bob = Math.sin(time * 2.4 + s.tx) * 3;
    const glow = 0.6 + 0.3 * Math.sin(time * 3 + s.ty);
    ctx.save();
    ctx.shadowColor = "#ffb020";
    ctx.shadowBlur = 16 * glow;
    ctx.fillStyle = "#ffb020";
    ctx.beginPath();
    ctx.moveTo(x, y - 13 + bob); ctx.lineTo(x + 9, y + bob);
    ctx.lineTo(x, y + 13 + bob); ctx.lineTo(x - 9, y + bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffe9a8";
    ctx.beginPath();
    ctx.moveTo(x, y - 7 + bob); ctx.lineTo(x + 4, y + bob);
    ctx.lineTo(x, y + 7 + bob); ctx.lineTo(x - 4, y + bob);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // --- walls: stone blocks with a lit top edge ---
  for (const key of level.walls) {
    const [tx, ty] = key.split(",").map(Number);
    ctx.fillStyle = WALL_FACE;
    ctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
    ctx.fillStyle = WALL_TOP;
    ctx.fillRect(tx * TILE, ty * TILE, TILE, 5);
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(tx * TILE, ty * TILE + TILE - 4, TILE, 4);
  }

  // --- guard vision cones (yellow calm, red when alerted) ---
  for (const g of guards) {
    const poly = guardConePolygon(g, level);
    const alerted = g.alerted || g.state === "chase";
    ctx.fillStyle = alerted ? "rgba(255,64,64,0.30)" : "rgba(255,214,64,0.20)";
    ctx.beginPath();
    ctx.moveTo(poly[0].x, poly[0].y);
    for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = alerted ? "rgba(255,80,80,0.55)" : "rgba(255,214,64,0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // --- guards: lantern wardens in crimson, facing their patrol ---
  for (const g of guards) {
    drawGuard(ctx, g, time);
  }

  // --- the player: Wren, the hooded thief in teal ---
  drawPlayer(ctx, player, time);

  // --- flying pebble ---
  if (player.pebble) {
    ctx.fillStyle = "#cfd6e4";
    ctx.beginPath(); ctx.arc(player.pebble.x, player.pebble.y, 4, 0, Math.PI * 2); ctx.fill();
  }

  // --- noise rings (footsteps / pebble clinks) ---
  for (const ring of game.noiseRings) {
    const a = Math.max(0, 1 - ring.age / 0.7);
    ctx.strokeStyle = `rgba(180,200,255,${0.5 * a})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.radius * (0.3 + 0.7 * (ring.age / 0.7)), 0, Math.PI * 2);
    ctx.stroke();
  }

  // --- night vignette: darkness, lit around the player ---
  const grad = ctx.createRadialGradient(
    player.x, player.y, 90, player.x, player.y, 420);
  grad.addColorStop(0, "rgba(4,6,16,0)");
  grad.addColorStop(1, "rgba(4,6,16,0.5)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawGuard(ctx, g, time) {
  const alerted = g.alerted || g.state === "chase";
  const suspicious = !alerted && (g.detect > 0.25 || g.state === "investigate" || g.state === "search");
  // Body: crimson cloak circle with a lantern dot at the facing side.
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.fillStyle = alerted ? "#e03131" : suspicious ? "#e8590c" : "#b3372f";
  ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffd43b";
  ctx.beginPath(); ctx.arc(Math.cos(g.dir) * 9, Math.sin(g.dir) * 9, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f8f9fa";
  ctx.beginPath(); ctx.arc(-2, -3, 2, 0, Math.PI * 2); ctx.arc(4, -3, 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // State marker: "?" when suspicious, "!" when chasing.
  ctx.font = "bold 20px sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "bottom";
  if (alerted) {
    ctx.fillStyle = "#ff6b6b";
    ctx.fillText("!", g.x, g.y - 16);
  } else if (suspicious) {
    ctx.fillStyle = "#ffd43b";
    ctx.fillText("?", g.x, g.y - 16);
  }
  // Detection meter arc above the guard.
  if (g.detect > 0.02 && !alerted) {
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(g.x, g.y, 18, -Math.PI / 2, Math.PI * 1.5); ctx.stroke();
    ctx.strokeStyle = "#ffd43b";
    ctx.beginPath();
    ctx.arc(g.x, g.y, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * g.detect);
    ctx.stroke();
  }
}

function drawPlayer(ctx, p, time) {
  const bob = p.moving ? Math.sin(p.stepPhase) * 1.5 : 0;
  ctx.save();
  ctx.translate(p.x, p.y + bob * 0.4);
  // Hooded cloak: teal triangle pointing where Wren faces.
  ctx.rotate(p.dir);
  ctx.fillStyle = p.inBush ? "#1f8a5b" : "#0ca678";
  ctx.beginPath();
  ctx.moveTo(15, 0); ctx.lineTo(-10, -10); ctx.lineTo(-6, 0); ctx.lineTo(-10, 10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#12b886";
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#0b7285";
  ctx.beginPath(); ctx.arc(4, 0, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // "Hidden" leaf marker while tucked in a bush.
  if (p.inBush) {
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "bottom";
    ctx.fillStyle = "#69db7c";
    ctx.fillText("HIDDEN", p.x, p.y - 16);
  }
}
