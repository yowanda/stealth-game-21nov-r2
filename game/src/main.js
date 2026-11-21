// main.js — game loop, states, input, scoring and level flow for Nightshade.
import {
  VIEW_W, VIEW_H, LIVES_START, SCORE_LEVEL_BASE, SCORE_SHARD,
  SCORE_GHOST_BONUS, SCORE_TIME_BONUS_PER_SEC, PEBBLES_PER_LEVEL,
} from "./config.js";
import { LEVELS, parseLevel } from "./levels.js";
import { makeGuard, updateGuard } from "./guards.js";
import { makePlayer, updatePlayer } from "./player.js";
import { makeAudio } from "./audio.js";
import { drawWorld } from "./render.js";
import { applyShot } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const el = (id) => document.getElementById(id);
const hud = {
  level: el("hud-level"), shards: el("hud-shards"), lives: el("hud-lives"),
  pebbles: el("hud-pebbles"), score: el("hud-score"), alarm: el("hud-alarm"),
  banner: el("banner"), hint: el("hint"), overlay: el("overlay"),
  overlayTitle: el("overlay-title"), overlayText: el("overlay-text"),
  overlayBtn: el("overlay-btn"),
};

const audio = makeAudio();

const game = {
  state: "title", // title | playing | paused | levelclear | gameover | win
  levelIndex: 0,
  level: null,
  levelDef: null,
  player: null,
  guards: [],
  exit: { x: 0, y: 0 },
  score: 0,
  lives: LIVES_START,
  time: 0,
  levelTime: 0,
  ghostSoFar: true, // no full detection yet on this level
  noiseEvents: [],
  noiseRings: [],
  lastGuardStep: 0,
  paused: false,
};

const input = {
  up: false, down: false, left: false, right: false,
  sneak: false, throwQueued: false,
  mouseX: VIEW_W / 2, mouseY: VIEW_H / 2,
  touchActive: false, touchX: 0, touchY: 0,
};

function loadLevel(index) {
  const def = LEVELS[index];
  game.levelDef = def;
  game.level = parseLevel(def);
  game.exit = game.level.exit;
  game.player = makePlayer(game.level.playerStart);
  game.player.pebbles = PEBBLES_PER_LEVEL;
  game.guards = def.guards.map((g, i) => makeGuard(g, i));
  game.levelTime = 0;
  game.ghostSoFar = true;
  game.noiseEvents = [];
  game.noiseRings = [];
  hud.hint.textContent = def.hint;
  hud.level.textContent = def.name;
  updateHud();
}

function updateHud() {
  const taken = game.level ? game.level.shards.filter((s) => s.taken).length : 0;
  const total = game.level ? game.level.shards.length : 0;
  hud.shards.textContent = `◆ ${taken}/${total}`;
  hud.lives.textContent = "♥".repeat(Math.max(0, game.lives));
  hud.pebbles.textContent = `● ${game.player ? game.player.pebbles : 0}`;
  hud.score.textContent = `Score ${game.score}`;
  const alarming = game.guards.some((g) => g.alerted);
  hud.alarm.textContent = alarming ? "⚠ ALARM — HIDE!" : "";
  hud.alarm.className = alarming ? "alarm on" : "alarm";
}

function showOverlay(title, text, btnLabel, onBtn) {
  hud.overlayTitle.textContent = title;
  hud.overlayText.innerHTML = text;
  hud.overlayBtn.textContent = btnLabel;
  hud.overlay.classList.remove("hidden");
  hud.overlayBtn.onclick = () => { audio.unlock(); audio.click(); onBtn(); };
}

function hideOverlay() { hud.overlay.classList.add("hidden"); }

function startGame() {
  game.score = 0;
  game.lives = LIVES_START;
  game.levelIndex = 0;
  loadLevel(0);
  game.state = "playing";
  hideOverlay();
  hud.banner.textContent = "";
}

function levelClear() {
  const timeBonus = Math.max(0, Math.round((120 - game.levelTime) * SCORE_TIME_BONUS_PER_SEC));
  const ghost = game.ghostSoFar ? SCORE_GHOST_BONUS : 0;
  const gained = SCORE_LEVEL_BASE + timeBonus + ghost;
  game.score += gained;
  audio.levelClear();
  game.state = "levelclear";
  updateHud();
  const last = game.levelIndex >= LEVELS.length - 1;
  showOverlay(
    last ? "🏆 THE EMBER VAULT IS YOURS" : "✓ Level clear — unseen!",
    `Level bonus ${SCORE_LEVEL_BASE} + time ${timeBonus}` +
    (ghost ? ` + ghost ${ghost} (never spotted!)` : "") +
    `<br>Total score: <b>${game.score}</b>`,
    last ? "See your score" : "Next level →",
    () => {
      if (last) {
        game.state = "win";
        audio.win();
        showOverlay(
          "🏆 NIGHTSHADE — YOU WIN",
          `You stole every ember shard and vanished into the night.<br>` +
          `Final score: <b>${game.score}</b> · Lives left: ${game.lives}<br>` +
          `Play again to chase a ghost run (never spotted: +${SCORE_GHOST_BONUS} per level).`,
          "Play again",
          startGame,
        );
      } else {
        game.levelIndex++;
        loadLevel(game.levelIndex);
        game.state = "playing";
        hideOverlay();
      }
    },
  );
}

function caught(guard) {
  if (game.state !== "playing") return;
  game.lives--;
  audio.caught();
  updateHud();
  if (game.lives <= 0) {
    game.state = "gameover";
    showOverlay(
      "💀 CAUGHT!",
      `The wardens found Wren on ${game.levelDef.name}.<br>Final score: <b>${game.score}</b>`,
      "Try again",
      startGame,
    );
  } else {
    hud.banner.textContent = `Caught! ${game.lives} ${game.lives === 1 ? "life" : "lives"} left — the level resets.`;
    loadLevel(game.levelIndex);
  }
}

function spotted(guard) {
  game.ghostSoFar = false;
  audio.spotted();
  hud.banner.textContent = "Spotted! Break line of sight and hide in a bush!";
}

function emitNoise(n) {
  game.noiseEvents.push(n);
  game.noiseRings.push({ x: n.x, y: n.y, radius: n.radius, age: 0 });
}

function update(dt) {
  game.time += dt;
  if (game.shotFreeze) return; // staged screenshot: hold the scene still
  if (game.state !== "playing") return;
  game.levelTime += dt;

  updatePlayer(game.player, dt, input, game.level, audio, emitNoise);

  // Nearest-guard footsteps: you hear a warden closing in.
  let nearest = Infinity;
  for (const g of game.guards) {
    nearest = Math.min(nearest, Math.hypot(g.x - game.player.x, g.y - game.player.y));
  }
  game.lastGuardStep -= dt;
  if (nearest < 260 && game.lastGuardStep <= 0) {
    game.lastGuardStep = 0.35 + nearest / 700;
    audio.guardStep(1 - nearest / 300);
  }

  for (const g of game.guards) {
    updateGuard(g, dt, {
      player: game.player, level: game.level,
      onCaught: caught, onSpotted: spotted, noiseEvents: game.noiseEvents,
    });
  }
  game.noiseEvents = [];

  for (const r of game.noiseRings) r.age += dt;
  game.noiseRings = game.noiseRings.filter((r) => r.age < 0.7);

  // Shard pickup.
  for (const s of game.level.shards) {
    if (s.taken) continue;
    const sx = s.tx * 40 + 20, sy = s.ty * 40 + 20;
    if (Math.hypot(game.player.x - sx, game.player.y - sy) < 26) {
      s.taken = true;
      game.score += SCORE_SHARD;
      audio.pickup();
      hud.banner.textContent = `Ember shard ${game.level.shards.filter((q) => q.taken).length}/${game.level.shards.length} — ${game.level.shards.every((q) => q.taken) ? "now reach the EXIT!" : "keep going, stay low."}`;
    }
  }

  // Exit: only once every shard is taken.
  const allTaken = game.level.shards.every((s) => s.taken);
  if (allTaken && Math.hypot(game.player.x - game.exit.x, game.player.y - game.exit.y) < 28) {
    levelClear();
    return;
  }
  if (!allTaken && Math.hypot(game.player.x - game.exit.x, game.player.y - game.exit.y) < 28) {
    hud.banner.textContent = "The exit is locked until every ember shard is yours.";
  }

  updateHud();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawWorld(ctx, game);
  requestAnimationFrame(frame);
}

// --- input: keyboard + mouse + touch ---
const KEYS = {
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
};
window.addEventListener("keydown", (e) => {
  if (KEYS[e.code]) { input[KEYS[e.code]] = true; e.preventDefault(); }
  if (e.code === "ShiftLeft" || e.code === "ShiftRight") input.sneak = true;
  if (e.code === "Space") {
    input.throwQueued = true;
    if (game.state === "title") startGame();
    e.preventDefault();
  }
  if (e.code === "KeyM") { const m = audio.toggleMute(); hud.banner.textContent = m ? "Sound muted (M to unmute)" : "Sound on"; }
  if (e.code === "KeyP" || e.code === "Escape") {
    if (game.state === "playing") { game.state = "paused"; showOverlay("⏸ Paused", "Take a breath. The wardens wait.", "Resume", () => { game.state = "playing"; hideOverlay(); }); }
  }
  if (e.code === "KeyR" && game.state === "playing") loadLevel(game.levelIndex);
  if (e.code === "Enter" && game.state === "title") startGame();
});
window.addEventListener("keyup", (e) => {
  if (KEYS[e.code]) input[KEYS[e.code]] = false;
  if (e.code === "ShiftLeft" || e.code === "ShiftRight") input.sneak = false;
});
canvas.addEventListener("mousemove", (e) => {
  const r = canvas.getBoundingClientRect();
  input.mouseX = ((e.clientX - r.left) / r.width) * VIEW_W;
  input.mouseY = ((e.clientY - r.top) / r.height) * VIEW_H;
});
canvas.addEventListener("mousedown", (e) => {
  audio.unlock();
  const r = canvas.getBoundingClientRect();
  input.mouseX = ((e.clientX - r.left) / r.width) * VIEW_W;
  input.mouseY = ((e.clientY - r.top) / r.height) * VIEW_H;
  if (game.state === "playing") input.throwQueued = true;
});
canvas.addEventListener("touchstart", (e) => {
  audio.unlock();
  const t = e.touches[0];
  const r = canvas.getBoundingClientRect();
  input.touchActive = true;
  input.touchX = ((t.clientX - r.left) / r.width) * VIEW_W;
  input.touchY = ((t.clientY - r.top) / r.height) * VIEW_H;
  e.preventDefault();
}, { passive: false });
canvas.addEventListener("touchmove", (e) => {
  const t = e.touches[0];
  const r = canvas.getBoundingClientRect();
  input.touchX = ((t.clientX - r.left) / r.width) * VIEW_W;
  input.touchY = ((t.clientY - r.top) / r.height) * VIEW_H;
  e.preventDefault();
}, { passive: false });
canvas.addEventListener("touchend", () => { input.touchActive = false; });

// --- boot ---
loadLevel(0);
showOverlay(
  "🌙 NIGHTSHADE",
  `<b>The Ember Gallery Heist</b> — you are Wren, a thief in the moonlit gallery.<br>` +
  `Steal every <b>ember shard ◆</b>, dodge the wardens' <b>vision cones</b>, and reach the <b>green EXIT</b> unseen.<br><br>` +
  `<b>Move</b> WASD / arrows &nbsp;·&nbsp; <b>Sneak</b> hold Shift (silent, slow) &nbsp;·&nbsp; ` +
  `<b>Throw pebble</b> click / Space (lures guards) &nbsp;·&nbsp; <b>Hide</b> in dark bushes &nbsp;·&nbsp; ` +
  `<b>Pause</b> P &nbsp;·&nbsp; <b>Restart level</b> R &nbsp;·&nbsp; <b>Mute</b> M<br><br>` +
  `Running is loud — guards hear footsteps. If a warden's eye fills, run and break line of sight!`,
  "▶ Start the heist",
  startGame,
);

// Screenshot staging (?shot=cover|patrol|alert|win) — real renders of this game.
const params = new URLSearchParams(location.search);
if (params.has("shot")) {
  applyShot(params.get("shot"), game, { startGame, loadLevel, levelClear, showOverlay, hideOverlay });
}

// Debug handle for automated play-testing (read-only state inspection).
window.__nightshade = { game, input, loadLevel, startGame };

requestAnimationFrame(frame);
