// The Kestrel Reach: one star, seven planets on slow orbits, three anomaly
// sites, an asteroid belt and the home station. Everything the game shows is
// generated here from the seed, so a seeded run is the same Reach every time.
import { WORLD_R } from './config.js';

// Planet flavour: name, palette, what it yields, and the line the log keeps.
const PLANET_DEFS = [
  { name: 'Tethys', orbit: 520, radius: 46, base: '#b0703c', deep: '#5e3016', light: '#e8a868', resource: 'Iron ore', yield: 34, blurb: 'Rust-red highlands, rich in iron. Old rover tracks cross the dunes.' },
  { name: 'Brine', orbit: 880, radius: 58, base: '#3f8fd2', deep: '#123a63', light: '#9fd4ff', resource: 'Water ice', yield: 30, blurb: 'A world-ocean under thin ice. Its ice cracks into fuel.' },
  { name: 'Cinder', orbit: 1240, radius: 40, base: '#c23b2a', deep: '#4d0f08', light: '#ff9a5c', resource: 'Ember crystals', yield: 26, blurb: 'Volcanoes bleed light. Ember crystals grow in the cooling flows.' },
  { name: 'Vireo', orbit: 1620, radius: 62, base: '#4da34d', deep: '#173d1e', light: '#a5e8a5', resource: 'Bio samples', yield: 28, blurb: 'Green continents under white cloud. Something sings in the forests.' },
  { name: 'Halcyon', orbit: 2050, radius: 92, base: '#d8b06a', deep: '#7a5a24', light: '#ffe9b0', resource: 'Helium-3', yield: 30, blurb: 'A banded gas giant. Its storms could swallow a fleet.' },
  { name: 'Ferrum', orbit: 2480, radius: 54, base: '#8a8fa8', deep: '#3a3f57', light: '#d5d9ea', resource: 'Nickel ore', yield: 32, blurb: 'Ringed and grey, scarred by a thousand impacts. The rings glitter with metal.' },
  { name: 'Nyx', orbit: 2960, radius: 44, base: '#7fa8d8', deep: '#22344f', light: '#cfe6ff', resource: 'Relic shards', yield: 22, blurb: 'Frozen dark at the edge of the Reach. Something old sleeps under the ice.' },
];

const SITE_DEFS = [
  { name: 'Wayfarer Wreck', orbit: 1050, angle: 2.4, resource: 'Salvage', yield: 20, blurb: 'A derelict freighter, hull torn open. Its manifest is still aboard.' },
  { name: 'Comet Kestrel-9', orbit: 1820, angle: 5.1, resource: 'Comet ice', yield: 18, blurb: 'A bright wanderer, trailing dust older than the Reach.' },
  { name: 'The Beacon', orbit: 2750, angle: 0.7, resource: 'Beacon archive', yield: 16, blurb: 'A signal older than any colony. It repeats one word: WELCOME.' },
];

export function createSystem(random) {
  const star = { x: 0, y: 0, radius: 150, name: 'Aureline' };

  const planets = PLANET_DEFS.map((def, i) => ({
    kind: 'planet',
    id: `planet-${i}`,
    name: def.name,
    orbit: def.orbit,
    radius: def.radius,
    base: def.base,
    deep: def.deep,
    light: def.light,
    resource: def.resource,
    yield: def.yield,
    blurb: def.blurb,
    angle: random.range(0, Math.PI * 2),
    speed: (0.02 + random.range(0, 0.012)) * (i % 2 === 0 ? 1 : -1),
    ring: def.name === 'Ferrum' || def.name === 'Halcyon',
    scanned: false,
    mined: 0,
    x: 0,
    y: 0,
  }));

  const sites = SITE_DEFS.map((def, i) => ({
    kind: 'site',
    id: `site-${i}`,
    name: def.name,
    orbit: def.orbit,
    radius: 26,
    resource: def.resource,
    yield: def.yield,
    blurb: def.blurb,
    angle: def.angle,
    speed: 0.008 * (i % 2 === 0 ? 1 : -1),
    scanned: false,
    mined: 0,
    x: 0,
    y: 0,
  }));

  const station = {
    kind: 'station',
    id: 'station',
    name: 'Port Meridian',
    orbit: 340,
    radius: 34,
    angle: 1.1,
    speed: 0.03,
    scanned: false,
    x: 0,
    y: 0,
  };

  // The belt: a ring of tumbling rock between Vireo and Halcyon.
  const asteroids = [];
  for (let i = 0; i < 130; i++) {
    asteroids.push({
      orbit: random.range(1760, 1920),
      angle: random.range(0, Math.PI * 2),
      speed: random.range(0.012, 0.03) * (random.next() < 0.5 ? 1 : -1),
      radius: random.range(5, 15),
      spin: random.range(0, Math.PI * 2),
      spinSpeed: random.range(-0.8, 0.8),
      x: 0,
      y: 0,
    });
  }

  // Background stars and nebulae, fixed in world space.
  const stars = [];
  for (let i = 0; i < 420; i++) {
    const a = random.range(0, Math.PI * 2);
    const r = Math.sqrt(random.next()) * (WORLD_R + 600);
    stars.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, size: random.range(0.6, 2.2), tw: random.range(0, Math.PI * 2) });
  }
  const nebulae = [];
  const nebulaColors = ['rgba(90,60,160,', 'rgba(30,110,140,', 'rgba(160,60,90,', 'rgba(60,90,180,'];
  for (let i = 0; i < 9; i++) {
    const a = random.range(0, Math.PI * 2);
    const r = random.range(600, WORLD_R);
    nebulae.push({
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      radius: random.range(420, 900),
      color: nebulaColors[i % nebulaColors.length],
    });
  }

  const system = { star, planets, sites, station, asteroids, stars, nebulae };
  updateSystem(system, 0);
  return system;
}

/** Advance every orbit by dt seconds and write each body's current x/y. */
export function updateSystem(system, dt) {
  for (const body of [...system.planets, ...system.sites, system.station]) {
    body.angle += body.speed * dt;
    body.x = Math.cos(body.angle) * body.orbit;
    body.y = Math.sin(body.angle) * body.orbit;
  }
  for (const rock of system.asteroids) {
    rock.angle += rock.speed * dt;
    rock.spin += rock.spinSpeed * dt;
    rock.x = Math.cos(rock.angle) * rock.orbit;
    rock.y = Math.sin(rock.angle) * rock.orbit;
  }
}

/** Every scannable body in the Reach: the seven planets and three anomalies.
 * Port Meridian is home, not a survey target, so it is never scanned. */
export function scannables(system) {
  return [...system.planets, ...system.sites];
}

export function chartedCount(system) {
  return scannables(system).filter((b) => b.scanned).length;
}

export function chartTotal(system) {
  return scannables(system).length;
}
