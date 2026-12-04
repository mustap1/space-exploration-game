// Screenshot staging: ?shot=start|flight|scan|chart with &seed=N puts the
// game into a fixed, readable scene and paints it, so the screenshots are
// real renders of the game's own code, not composites. Each scene shows a
// different part of the game: the title, mid-flight exploration, a scan in
// progress, and a log full of discoveries.
import { STEP } from './config.js';
import { createShip, updateShip } from './ship.js';
import { updateSystem, chartedCount } from './system.js';
import { logAdd } from './log.js';
import { SCREEN_TITLE, SCREEN_PLAY } from './render.js';

function settleWorld(game, seconds) {
  // Advance the world (orbits, nothing else) so bodies sit where a live
  // game would have them a little way into a voyage.
  let left = seconds;
  while (left > 0) {
    const dt = Math.min(STEP, left);
    updateSystem(game.system, dt);
    left -= dt;
  }
}

function placeShipNear(game, body, dx, dy) {
  game.ship.x = body.x + dx;
  game.ship.y = body.y + dy;
  game.ship.vx = 0;
  game.ship.vy = 0;
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
}

export function stageShot(game, shot, startGame, renderer, audio) {
  const system = game.system;
  if (shot === 'start') {
    game.screen = SCREEN_TITLE;
    settleWorld(game, 6);
    game.camera.x = Math.cos(0.3) * 900;
    game.camera.y = Math.sin(0.3) * 900;
    return;
  }

  startGame();
  game.screen = SCREEN_PLAY;
  audio.setMuted(true);

  if (shot === 'flight') {
    settleWorld(game, 20);
    // Park the ship between Brine and Cinder, thrusting toward Cinder.
    const brine = system.planets[1];
    const cinder = system.planets[2];
    game.ship.x = (brine.x + cinder.x) / 2;
    game.ship.y = (brine.y + cinder.y) / 2;
    game.ship.autopilot = { x: cinder.x, y: cinder.y };
    game.camera.x = game.ship.x;
    game.camera.y = game.ship.y;
    // A few seconds of flight: drift, sparks, and a log already begun.
    game.missionTime = 245;
    system.planets[0].scanned = true;
    system.planets[1].scanned = true;
    logAdd(game.log, 132, 'scan', 'Tethys surveyed — Iron ore. Rust-red highlands, rich in iron.');
    logAdd(game.log, 238, 'scan', 'Brine surveyed — Water ice. A world-ocean under thin ice.');
    game.ship.credits = 80;
    game.ship.data = 24;
    game.score = 128;
    // Simulate thrust toward Cinder so the flame and particles show.
    const fakeInput = { thrustX: 0, thrustY: 0, brake: false, scan: false, waypoint: null };
    for (let i = 0; i < 150; i++) {
      updateSystem(game.system, STEP);
      updateShip(game.ship, fakeInput, STEP, game.camera, 1280, 720);
      game.camera.x = game.ship.x;
      game.camera.y = game.ship.y;
    }
    game.ship.thrusting = true;
    return;
  }

  if (shot === 'scan') {
    settleWorld(game, 12);
    const cinder = system.planets[2];
    placeShipNear(game, cinder, -cinder.radius - 90, 60);
    game.ship.angle = Math.atan2(cinder.y - game.ship.y, cinder.x - game.ship.x);
    game.missionTime = 512;
    system.planets[0].scanned = true;
    system.planets[0].mined = 14;
    system.planets[1].scanned = true;
    game.scanTarget = cinder;
    game.scanProgress = 0.62;
    game.ship.credits = 80;
    game.ship.data = 24;
    game.ship.ore = 14;
    game.score = 128;
    logAdd(game.log, 132, 'scan', 'Tethys surveyed — Iron ore. Rust-red highlands, rich in iron.');
    logAdd(game.log, 238, 'scan', 'Brine surveyed — Water ice. A world-ocean under thin ice.');
    logAdd(game.log, 441, 'mine', 'Mined 14 iron ore on Tethys — hold full of ore.');
    game.objective = 'Scan the Reach — chart every world';
    return;
  }

  if (shot === 'chart') {
    settleWorld(game, 30);
    // A late voyage: six bodies charted, the ship near ringed Ferrum with a
    // full log and a cargo of ore, heading home.
    const charted = [...system.planets.slice(0, 5), system.sites[0]];
    for (const body of charted) {
      body.scanned = true;
      body.mined = body.yield;
    }
    const ferrum = system.planets[5];
    placeShipNear(game, ferrum, -ferrum.radius - 170, 120);
    game.ship.angle = Math.atan2(ferrum.y - game.ship.y, ferrum.x - game.ship.x);
    game.ship.autopilot = { x: system.station.x, y: system.station.y };
    game.missionTime = 1184;
    game.ship.credits = 486;
    game.ship.data = 72;
    game.ship.ore = 41;
    game.ship.fuel = 58;
    game.score = 742;
    logAdd(game.log, 132, 'scan', 'Tethys surveyed — Iron ore. Rust-red highlands, rich in iron.');
    logAdd(game.log, 238, 'scan', 'Brine surveyed — Water ice. A world-ocean under thin ice.');
    logAdd(game.log, 441, 'mine', 'Mined 14 iron ore on Tethys — hold full of ore.');
    logAdd(game.log, 690, 'scan', 'Cinder surveyed — Ember crystals. Volcanoes bleed light.');
    logAdd(game.log, 902, 'scan', 'Wayfarer Wreck surveyed — Salvage. Its manifest is still aboard.');
    logAdd(game.log, 1105, 'scan', 'Vireo surveyed — Bio samples. Something sings in the forests.');
    game.objective = `Chart ${chartedCount(system)}/10 — four bodies left`;
    game.toasts.push({ text: 'Vireo charted! +40 CR', kind: 'scan', life: 3.2 });
    return;
  }

  // Unknown ?shot=: fall back to the title.
  game.screen = SCREEN_TITLE;
}
