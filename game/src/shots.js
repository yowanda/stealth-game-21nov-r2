// shots.js — stages real in-game scenes for the maker's screenshots.
// Called only when the page opens with ?shot=<name>. Every scene is the
// live game itself: same renderer, same guards, just posed positions.
export function applyShot(name, game, api) {
  const { loadLevel, levelClear, hideOverlay } = api;
  hideOverlay();
  game.state = "playing";
  if (name === "cover") {
    loadLevel(0);
    game.state = "playing";
    // Wren tucked beside a shadow-bush while a warden's cone sweeps past.
    game.player.x = 262; game.player.y = 262;
    game.player.dir = 0;
    const g0 = game.guards[0];
    g0.x = 420; g0.y = 140; g0.dir = 0.3; g0.pauseTimer = 2;
    const g1 = game.guards[1];
    g1.x = 540; g1.y = 460; g1.dir = Math.PI; g1.pauseTimer = 2;
  } else if (name === "patrol") {
    loadLevel(1);
    game.state = "playing";
    game.player.x = 60; game.player.y = 60;
    const g0 = game.guards[0];
    g0.x = 500; g0.y = 260; g0.dir = 0; g0.pauseTimer = 2;
    const g1 = game.guards[1];
    g1.x = 820; g1.y = 300; g1.dir = Math.PI / 2; g1.pauseTimer = 2;
    const g2 = game.guards[2];
    g2.x = 420; g2.y = 420; g2.dir = -Math.PI / 2; g2.pauseTimer = 2;
  } else if (name === "alert") {
    loadLevel(0);
    game.state = "playing";
    // A warden has spotted Wren: full detection, red cone, chase on.
    // Frozen mid-chase so the screenshot catches the alarm in progress.
    game.shotFreeze = true;
    document.getElementById("hud-alarm").textContent = "⚠ ALARM — HIDE!";
    document.getElementById("hud-alarm").className = "alarm on";
    document.getElementById("banner").textContent = "Spotted! Break line of sight and hide in a bush!";
    game.player.x = 300; game.player.y = 260;
    game.player.dir = Math.PI / 2;
    const g0 = game.guards[0];
    g0.x = 300; g0.y = 140; g0.dir = Math.PI / 2;
    g0.state = "chase"; g0.alerted = true; g0.detect = 1;
    g0.target = { x: game.player.x, y: game.player.y };
    g0.path = [];
    const g1 = game.guards[1];
    g1.x = 700; g1.y = 460; g1.dir = Math.PI; g1.detect = 0.7;
    g1.state = "investigate"; g1.target = { x: 300, y: 260 }; g1.path = [];
  } else if (name === "win") {
    loadLevel(2);
    game.levelIndex = 2;
    game.score = 3850;
    game.level.shards.forEach((s) => { s.taken = true; });
    game.player.x = 840; game.player.y = 540;
    game.state = "playing";
    levelClear();
  }
}
