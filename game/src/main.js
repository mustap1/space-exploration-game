// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and game over.
//
// ?seed=N fixes the Reach. ?shot=start|flight|scan|chart (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { VIEW_W, VIEW_H, SHIP, ECONOMY, HAZARDS, BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createSystem, updateSystem, scannables, chartedCount, chartTotal } from './system.js';
import { createShip, updateShip, shipHit, shipSpeed } from './ship.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createLog, logAdd } from './log.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const input = createInput(canvas);
const renderer = createRenderer(canvas);

const game = {
  screen: SCREEN_TITLE,
  time: 0,
  missionTime: 0,
  system: createSystem(createRandom(seed)),
  ship: null,
  camera: { x: 0, y: 0 },
  log: createLog(),
  toasts: [],
  score: 0,
  best: 0,
  overReason: null,
  scanTarget: null,
  scanProgress: 0,
  mineAccum: 0,
  flare: { timer: HAZARDS.flarePeriod, warn: false, active: false, left: 0 },
  audioMuted: false,
  objective: 'Scan the Reach — chart every world',
};

try {
  game.best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
} catch {
  game.best = 0;
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function startGame() {
  game.ship = createShip(game.system.station.x + 90, game.system.station.y + 60);
  game.missionTime = 0;
  game.log = createLog();
  game.toasts = [];
  game.score = 0;
  game.overReason = null;
  game.scanTarget = null;
  game.scanProgress = 0;
  game.flare = { timer: HAZARDS.flarePeriod, warn: false, active: false, left: 0 };
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
  game.screen = SCREEN_PLAY;
  game.objective = 'Scan the Reach — chart every world';
  logAdd(game.log, 0, 'info', 'Launched from Port Meridian. The Kestrel Reach awaits.');
  logAdd(game.log, 0, 'info', 'Objective: scan 7 planets and 3 anomalies, then come home.');
  audio.unlock();
}

function toast(text, kind = 'info') {
  game.toasts.push({ text, kind, life: 3.2 });
  if (game.toasts.length > 3) game.toasts.shift();
}

function nearestScannable() {
  let bestBody = null;
  let bestDist = Infinity;
  for (const body of scannables(game.system)) {
    const d = Math.hypot(body.x - game.ship.x, body.y - game.ship.y) - body.radius;
    if (d < bestDist) {
      bestDist = d;
      bestBody = body;
    }
  }
  return bestDist <= SHIP.scanRange ? bestBody : null;
}

function finishScan(body) {
  body.scanned = true;
  game.ship.credits += ECONOMY.scanCredit;
  game.ship.data += ECONOMY.dataPerScan;
  game.score += ECONOMY.scanCredit + ECONOMY.dataPerScan * 2;
  logAdd(game.log, game.missionTime, 'scan', `${body.name} surveyed — ${body.resource}. ${body.blurb}`);
  toast(`${body.name} charted! +${ECONOMY.scanCredit} CR`, 'scan');
  audio.discovery();
  if (chartedCount(game.system) === chartTotal(game.system)) {
    game.objective = 'Chart complete — return to Port Meridian';
    logAdd(game.log, game.missionTime, 'info', 'Every world charted. Bring the survey home to Port Meridian.');
    toast('Chart complete! Return to Port Meridian', 'scan');
  }
}

function mineTick(body, dt) {
  const rate = SHIP.mineRate;
  if (body.name === 'Brine' || body.resource === 'Comet ice') {
    // Ice cracks into fuel: the Reach refuels its own surveyors.
    const gained = Math.min(rate * dt * 1.4, SHIP.fuelMax - game.ship.fuel);
    game.ship.fuel += gained;
    if (gained > 0) body.mined += rate * dt;
    game.mineAccum += dt;
    if (game.mineAccum > 0.5) {
      game.mineAccum = 0;
      audio.mineTick();
    }
    if (body.mined >= body.yield) {
      logAdd(game.log, game.missionTime, 'mine', `${body.name} ice exhausted — tanks full, for now.`);
    }
    return;
  }
  const room = SHIP.oreMax - game.ship.ore;
  if (room <= 0) return;
  const gained = Math.min(rate * dt, room, body.yield - body.mined);
  if (gained <= 0) return;
  game.ship.ore += gained;
  body.mined += gained;
  game.mineAccum += dt;
  if (game.mineAccum > 0.5) {
    game.mineAccum = 0;
    audio.mineTick();
  }
  if (body.mined >= body.yield) {
    logAdd(game.log, game.missionTime, 'mine', `${body.name} ${body.resource} exhausted — hold full of ore.`);
    toast(`${body.name} mined out`, 'info');
  }
}

function dockTick(dt) {
  const ship = game.ship;
  ship.docked = true;
  const fuelBefore = ship.fuel;
  ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + ECONOMY.refuelRate * dt);
  ship.hull = Math.min(SHIP.hullMax, ship.hull + ECONOMY.repairRate * dt);
  if (ship.ore >= 1) {
    const sold = Math.floor(ship.ore);
    ship.ore -= sold;
    const paid = sold * ECONOMY.orePrice;
    ship.credits += paid;
    game.score += paid;
    logAdd(game.log, game.missionTime, 'dock', `Sold ${sold} ore at Port Meridian for ${paid} CR.`);
    toast(`Sold ${sold} ore — +${paid} CR`, 'dock');
  }
  if (fuelBefore < SHIP.fuelMax - 5 && ship.fuel >= SHIP.fuelMax) {
    logAdd(game.log, game.missionTime, 'dock', 'Tanks full at Port Meridian.');
  }
  // The win: a complete chart, brought home.
  if (chartedCount(game.system) === chartTotal(game.system)) {
    game.score += ECONOMY.winBonus;
    endGame('win');
  }
}

function endGame(reason) {
  game.screen = SCREEN_OVER;
  game.overReason = reason;
  game.ship.thrusting = false;
  audio.setThrust(false);
  if (reason === 'win') {
    logAdd(game.log, game.missionTime, 'win', 'Chart complete. The Kestrel Reach is mapped — mission accomplished.');
    audio.win();
  } else {
    audio.lose();
  }
  if (game.score > game.best) {
    game.best = game.score;
    saveBest(game.best);
  }
}

function updateFlare(dt) {
  const flare = game.flare;
  if (flare.active) {
    flare.left -= dt;
    if (flare.left <= 0) {
      flare.active = false;
      flare.timer = HAZARDS.flarePeriod;
      toast('Solar flare passed', 'info');
    }
    const d = Math.hypot(game.ship.x, game.ship.y);
    if (d < HAZARDS.flareRange && !game.ship.docked) {
      game.ship.hull = Math.max(0, game.ship.hull - HAZARDS.flareDps * dt);
      if (Math.floor(game.time * 2) !== Math.floor((game.time - dt) * 2)) audio.alarm();
      if (game.ship.hull <= 0) endGame('destroyed');
    }
    return;
  }
  flare.timer -= dt;
  if (flare.timer <= HAZARDS.flareWarn && !flare.warn) {
    flare.warn = true;
    toast('⚠ SOLAR FLARE INCOMING — keep clear of Aureline', 'hazard');
    audio.flareWarn();
    logAdd(game.log, game.missionTime, 'hazard', 'Solar flare warning — Aureline is about to burn.');
  }
  if (flare.timer <= 0) {
    flare.warn = false;
    flare.active = true;
    flare.left = HAZARDS.flareLength;
  }
}

function updatePlay(dt, frameInput) {
  const ship = game.ship;
  game.missionTime += dt;
  updateSystem(game.system, dt);
  updateShip(ship, frameInput, dt, game.camera, VIEW_W, VIEW_H);
  audio.setThrust(ship.thrusting);

  // Camera follows the ship, clamped to the Reach.
  game.camera.x = Math.max(-2600, Math.min(2600, ship.x));
  game.camera.y = Math.max(-2600, Math.min(2600, ship.y));

  // Docking: slow near the station and the port takes the ship in.
  const station = game.system.station;
  const dockDist = Math.hypot(station.x - ship.x, station.y - ship.y);
  const wasDocked = ship.docked;
  ship.docked = dockDist < SHIP.dockRange && shipSpeed(ship) < 90;
  if (ship.docked) {
    if (!wasDocked) {
      audio.dock();
      toast('Docked at Port Meridian', 'dock');
    }
    // The port holds a drifting ship; thrusting breaks the hold and leaves.
    if (!ship.thrusting) {
      const hold = Math.pow(0.02, dt);
      ship.vx *= hold;
      ship.vy *= hold;
    }
    dockTick(dt);
    if (game.screen !== SCREEN_PLAY) return; // dockTick may have ended the game
  }

  // Scanning and mining: hold E near a body.
  game.scanTarget = nearestScannable();
  const target = game.scanTarget;
  if (target && frameInput.scan && !ship.docked) {
    if (!target.scanned) {
      game.scanProgress += dt / SHIP.scanTime;
      if (Math.floor(game.scanProgress * 8) !== Math.floor((game.scanProgress - dt / SHIP.scanTime) * 8)) audio.scanTick(game.scanProgress);
      if (game.scanProgress >= 1) {
        game.scanProgress = 0;
        finishScan(target);
      }
    } else if (target.kind !== 'station' && target.mined < target.yield) {
      mineTick(target, dt);
    }
  } else {
    game.scanProgress = 0;
  }

  // Asteroid belt: a hit costs hull and knocks the ship away.
  for (const rock of game.system.asteroids) {
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (d < rock.radius + SHIP.radius) {
      if (shipHit(ship, HAZARDS.asteroidDamage)) {
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        ship.vx = nx * 260;
        ship.vy = ny * 260;
        logAdd(game.log, game.missionTime, 'hazard', `Struck an asteroid in the belt — hull ${Math.ceil(ship.hull)}.`);
        toast('Asteroid strike! Hull damaged', 'hazard');
        audio.alarm();
        if (ship.hull <= 0) endGame('destroyed');
      }
      break;
    }
  }

  updateFlare(dt);
  if (game.screen !== SCREEN_PLAY) return;

  // Stranded: no fuel, no speed, far from any port.
  if (ship.fuel <= 0 && shipSpeed(ship) < 8 && dockDist > SHIP.dockRange) {
    ship.strandedTimer += dt;
    if (ship.strandedTimer > HAZARDS.strandedSeconds) endGame('stranded');
  } else {
    ship.strandedTimer = 0;
  }

  // Low fuel warning, once per crossing.
  if (ship.fuel < 25 && !updatePlay.lowFuelWarned) {
    updatePlay.lowFuelWarned = true;
    toast('⚠ LOW FUEL — return to Port Meridian', 'hazard');
    audio.alarm();
  }
  if (ship.fuel > 40) updatePlay.lowFuelWarned = false;

  for (const toastItem of game.toasts) toastItem.life -= dt;
  game.toasts = game.toasts.filter((t) => t.life > 0);

  status.textContent = `Score ${game.score}. Chart ${chartedCount(game.system)} of ${chartTotal(game.system)}. Fuel ${Math.ceil(ship.fuel)}, hull ${Math.ceil(ship.hull)}. ${game.objective}.`;
}

function update(dt, frameInput) {
  game.time += dt;
  if (frameInput.mute) {
    game.audioMuted = !game.audioMuted;
    audio.setMuted(game.audioMuted);
  }
  if (game.screen === SCREEN_TITLE) {
    // The title drifts: camera circles the star while the Reach turns.
    updateSystem(game.system, dt);
    game.camera.x = Math.cos(game.time * 0.05) * 900;
    game.camera.y = Math.sin(game.time * 0.05) * 900;
    if (frameInput.confirm) {
      audio.unlock();
      startGame();
    }
    return;
  }
  if (game.screen === SCREEN_PLAY) {
    if (frameInput.pause) {
      game.screen = SCREEN_PAUSED;
      audio.setThrust(false);
      return;
    }
    updatePlay(dt, frameInput);
    return;
  }
  if (game.screen === SCREEN_PAUSED) {
    if (frameInput.pause || frameInput.confirm) {
      game.screen = SCREEN_PLAY;
    }
    return;
  }
  if (game.screen === SCREEN_OVER) {
    if (frameInput.restart) startGame();
  }
}

let last = performance.now();
function frame(now) {
  const frameInput = input.read();
  let elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
  last = now;
  while (elapsed > 0) {
    const dt = Math.min(STEP, elapsed);
    update(dt, frameInput);
    elapsed -= dt;
    // Only the first step of a frame reads fresh input.
    frameInput.confirm = false;
    frameInput.pause = false;
    frameInput.restart = false;
    frameInput.mute = false;
  }
  renderer.render(game);
  requestAnimationFrame(frame);
}

if (shot) {
  // A staged scene for a screenshot: paint it twice, then signal readiness.
  stageShot(game, shot, startGame, renderer, audio);
  renderer.render(game);
  renderer.render(game);
  window.__shotReady = true;
} else {
  // ?debug=1 exposes the live game object so an automated play-test can
  // read ship state, the log and the screens. Nothing else uses it.
  if (params.get('debug') === '1') window.__game = game;
  requestAnimationFrame(frame);
}
