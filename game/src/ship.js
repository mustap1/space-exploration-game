// The survey ship: inertial flight, fuel, hull, cargo and the autopilot.
// Physics is simple Newtonian drift: thrust accelerates, nothing stops the
// ship except the brake, so a route is a decision about fuel and time.
import { SHIP } from './config.js';

export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose up
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    ore: 0,
    credits: 0,
    data: 0,
    thrusting: false,
    autopilot: null, // {x, y} world target, or null
    docked: false,
    strandedTimer: 0,
    invulnerable: 0, // seconds of grace after a collision
    particles: [], // thruster + impact sparks, world space
  };
}

function addParticle(ship, x, y, vx, vy, life, size, color) {
  ship.particles.push({ x, y, vx, vy, life, maxLife: life, size, color });
  if (ship.particles.length > 220) ship.particles.shift();
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/**
 * One fixed step of flight. input: {thrustX, thrustY, brake, waypoint}.
 * camera: {x, y} view centre, used to turn a screen click into a world point.
 */
export function updateShip(ship, input, dt, camera, viewW, viewH) {
  ship.invulnerable = Math.max(0, ship.invulnerable - dt);

  // A fresh click becomes an autopilot target in world space.
  if (input.waypoint) {
    ship.autopilot = {
      x: camera.x - viewW / 2 + input.waypoint.screenX,
      y: camera.y - viewH / 2 + input.waypoint.screenY,
    };
  }

  let ax = 0;
  let ay = 0;
  if (input.thrustX !== 0 || input.thrustY !== 0) {
    ax = input.thrustX;
    ay = input.thrustY;
    ship.autopilot = null;
  } else if (ship.autopilot) {
    const dx = ship.autopilot.x - ship.x;
    const dy = ship.autopilot.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 26 || shipSpeed(ship) > SHIP.maxSpeed * 0.9) {
      // Close enough, or already fast: coast in and cut the drive.
      if (dist < 26) ship.autopilot = null;
    } else {
      ax = dx / dist;
      ay = dy / dist;
    }
  }

  ship.thrusting = (ax !== 0 || ay !== 0) && ship.fuel > 0;
  if (ship.thrusting) {
    const len = Math.hypot(ax, ay) || 1;
    ship.vx += (ax / len) * SHIP.thrust * dt;
    ship.vy += (ay / len) * SHIP.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    // Thruster sparks behind the nose's opposite side.
    const backX = ship.x - Math.cos(ship.angle) * 16;
    const backY = ship.y - Math.sin(ship.angle) * 16;
    addParticle(
      ship,
      backX, backY,
      -Math.cos(ship.angle) * 120 + (Math.random() - 0.5) * 60,
      -Math.sin(ship.angle) * 120 + (Math.random() - 0.5) * 60,
      0.35, 2.5 + Math.random() * 2, Math.random() < 0.5 ? '#ffb347' : '#7fd4ff',
    );
  }

  if (input.brake) {
    const speed = shipSpeed(ship);
    if (speed > 0) {
      const cut = Math.min(speed, SHIP.brake * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
    }
    ship.autopilot = null;
  }

  // Cap speed, then drift.
  const speed = shipSpeed(ship);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The Reach is a disc: bounce softly off its edge instead of leaving it.
  const distCentre = Math.hypot(ship.x, ship.y);
  if (distCentre > 3550) {
    const nx = ship.x / distCentre;
    const ny = ship.y / distCentre;
    ship.x = nx * 3550;
    ship.y = ny * 3550;
    const dot = ship.vx * nx + ship.vy * ny;
    if (dot > 0) {
      ship.vx -= 2 * dot * nx;
      ship.vy -= 2 * dot * ny;
    }
  }

  // Nose follows the velocity when moving; otherwise it holds its heading.
  if (speed > 24) {
    const target = Math.atan2(ship.vy, ship.vx);
    let diff = target - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const step = Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, diff));
    ship.angle += step;
  }

  // Particles age out.
  for (const p of ship.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  ship.particles = ship.particles.filter((p) => p.life > 0);
}

/** A collision burst: orange sparks and a short grace period. Returns true on hit. */
export function shipHit(ship, damage) {
  if (ship.invulnerable > 0) return false;
  ship.hull = Math.max(0, ship.hull - damage);
  ship.invulnerable = 1.2;
  for (let i = 0; i < 18; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 60 + Math.random() * 160;
    addParticle(ship, ship.x, ship.y, Math.cos(a) * s, Math.sin(a) * s, 0.5, 2 + Math.random() * 3, '#ff8c42');
  }
  return true;
}
