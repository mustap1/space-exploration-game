// Every pixel Vela Drift shows: the Reach (nebulae, starfield, the star,
// planets, sites, the belt, the station), the survey ship, the HUD, the
// discovery log, the minimap, and the title / pause / game-over screens.
// Canvas 2D only, no images: every planet is painted from its own palette.
import { VIEW_W, VIEW_H, SHIP, HAZARDS } from './config.js';
import { formatClock } from './log.js';
import { chartedCount, chartTotal } from './system.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;

  function worldToScreen(camera, x, y) {
    return { x: x - camera.x + VIEW_W / 2, y: y - camera.y + VIEW_H / 2 };
  }

  function drawStarfield(camera, time, system) {
    ctx.fillStyle = '#05070f';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Nebulae first: huge soft colour washes, fixed in world space.
    for (const neb of system.nebulae) {
      const p = worldToScreen(camera, neb.x, neb.y);
      if (p.x < -neb.radius || p.x > VIEW_W + neb.radius || p.y < -neb.radius || p.y > VIEW_H + neb.radius) continue;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, neb.radius);
      g.addColorStop(0, `${neb.color}0.20)`);
      g.addColorStop(1, `${neb.color}0)`);
      ctx.fillStyle = g;
      ctx.fillRect(p.x - neb.radius, p.y - neb.radius, neb.radius * 2, neb.radius * 2);
    }
    // Stars in two parallax layers: the far layer barely moves with the camera.
    for (const layer of [0.25, 0.55]) {
      for (const s of system.stars) {
        const x = (((s.x * layer - camera.x * layer) % (VIEW_W + 40)) + VIEW_W + 40) % (VIEW_W + 40) - 20;
        const y = (((s.y * layer - camera.y * layer) % (VIEW_H + 40)) + VIEW_H + 40) % (VIEW_H + 40) - 20;
        const tw = 0.45 + 0.55 * Math.abs(Math.sin(time * 0.9 + s.tw));
        ctx.fillStyle = `rgba(220,230,255,${(tw * 0.9).toFixed(3)})`;
        ctx.fillRect(x, y, s.size, s.size);
      }
    }
  }

  function drawStar(system, camera, time, flare) {
    const p = worldToScreen(camera, system.star.x, system.star.y);
    const r = system.star.radius;
    const glow = ctx.createRadialGradient(p.x, p.y, r * 0.2, p.x, p.y, r * 3.2);
    const flareBoost = flare.active ? 0.5 : 0.28;
    glow.addColorStop(0, `rgba(255,214,120,${0.75 + flareBoost})`);
    glow.addColorStop(0.25, 'rgba(255,150,60,0.35)');
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(p.x - r * 3.2, p.y - r * 3.2, r * 6.4, r * 6.4);
    const core = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    core.addColorStop(0, '#fff6d8');
    core.addColorStop(0.6, '#ffd76a');
    core.addColorStop(1, '#ff8c2e');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * (1 + 0.02 * Math.sin(time * 2)), 0, Math.PI * 2);
    ctx.fill();
    // Flare warning ring around the star while a flare builds.
    if (flare.warn) {
      ctx.strokeStyle = `rgba(255,80,40,${0.5 + 0.4 * Math.sin(time * 10)})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, HAZARDS.flareRange, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawPlanet(planet, camera, time) {
    const p = worldToScreen(camera, planet.x, planet.y);
    if (p.x < -220 || p.x > VIEW_W + 220 || p.y < -220 || p.y > VIEW_H + 220) return;
    const r = planet.radius;
    // Atmosphere glow.
    const glow = ctx.createRadialGradient(p.x, p.y, r * 0.7, p.x, p.y, r * 1.7);
    glow.addColorStop(0, planet.light + '44');
    glow.addColorStop(1, planet.light + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 1.7, 0, Math.PI * 2);
    ctx.fill();
    // Rings behind and in front of the disc, for Ferrum and Halcyon.
    if (planet.ring) {
      ctx.strokeStyle = planet.light + 'aa';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 1.7, r * 0.42, -0.35, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    const body = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.1, p.x, p.y, r);
    body.addColorStop(0, planet.light);
    body.addColorStop(0.45, planet.base);
    body.addColorStop(1, planet.deep);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    // Surface bands and craters, painted from the planet's own seed angle.
    ctx.fillStyle = planet.deep + '66';
    for (let i = 0; i < 4; i++) {
      const a = planet.angle * 3 + i * 1.7;
      const bx = p.x + Math.cos(a) * r * 0.45;
      const by = p.y + Math.sin(a * 1.3) * r * 0.5;
      ctx.beginPath();
      ctx.arc(bx, by, r * (0.1 + 0.05 * ((i * 7) % 3)), 0, Math.PI * 2);
      ctx.fill();
    }
    if (planet.ring) {
      ctx.strokeStyle = planet.light + 'cc';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 1.7, r * 0.42, -0.35, 0, Math.PI);
      ctx.stroke();
    }
    drawBodyLabel(p, planet, r);
    if (!planet.scanned) drawUnchartedMarker(p, r, time);
  }

  function drawBodyLabel(p, body, r) {
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = body.scanned ? 'rgba(220,235,255,0.85)' : 'rgba(220,235,255,0.55)';
    ctx.fillText(body.name.toUpperCase(), p.x, p.y + r + 20);
    if (body.scanned && body.kind === 'planet') {
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(150,220,170,0.9)';
      ctx.fillText(body.resource, p.x, p.y + r + 36);
    }
  }

  function drawUnchartedMarker(p, r, time) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.strokeStyle = `rgba(255,214,110,${0.35 + 0.45 * pulse})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(255,214,110,${0.6 + 0.4 * pulse})`;
    ctx.fillText('? UNCHARTED', p.x, p.y - r - 12);
  }

  function drawSite(site, camera, time) {
    const p = worldToScreen(camera, site.x, site.y);
    if (p.x < -120 || p.x > VIEW_W + 120 || p.y < -120 || p.y > VIEW_H + 120) return;
    const pulse = 0.6 + 0.4 * Math.sin(time * 2.5);
    ctx.strokeStyle = site.scanned ? 'rgba(150,220,170,0.9)' : `rgba(255,214,110,${pulse})`;
    ctx.lineWidth = 2;
    // A diamond beacon, not a planet: the anomaly reads as a place to visit.
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 20);
    ctx.lineTo(p.x + 14, p.y);
    ctx.lineTo(p.x, p.y + 20);
    ctx.lineTo(p.x - 14, p.y);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = site.scanned ? 'rgba(150,220,170,0.25)' : `rgba(255,214,110,${0.2 * pulse})`;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(p.x, p.y, 30 + 6 * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,214,110,${0.25 * pulse})`;
    ctx.stroke();
    drawBodyLabel(p, site, 26);
    if (!site.scanned) drawUnchartedMarker(p, 26, time);
  }

  function drawStation(station, camera, time) {
    const p = worldToScreen(camera, station.x, station.y);
    if (p.x < -160 || p.x > VIEW_W + 160 || p.y < -160 || p.y > VIEW_H + 160) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(time * 0.15);
    ctx.strokeStyle = '#9fd4ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-44, 0);
    ctx.lineTo(-30, 0);
    ctx.moveTo(30, 0);
    ctx.lineTo(44, 0);
    ctx.stroke();
    ctx.fillStyle = '#d8ecff';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(220,235,255,0.9)';
    ctx.fillText('PORT MERIDIAN', p.x, p.y + 58);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(150,220,170,0.9)';
    ctx.fillText('dock: fuel · sell ore · repairs', p.x, p.y + 74);
  }

  function drawAsteroids(system, camera) {
    ctx.fillStyle = '#8d7d6b';
    for (const rock of system.asteroids) {
      const p = worldToScreen(camera, rock.x, rock.y);
      if (p.x < -30 || p.x > VIEW_W + 30 || p.y < -30 || p.y > VIEW_H + 30) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(rock.spin);
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const rr = rock.radius * (0.75 + 0.25 * Math.sin(i * 2.7));
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fillStyle = '#7a6a58';
      ctx.fill();
      ctx.strokeStyle = 'rgba(200,180,150,0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawShip(ship, camera) {
    const p = worldToScreen(camera, ship.x, ship.y);
    // Thruster flame.
    if (ship.thrusting) {
      const flick = 14 + Math.random() * 12;
      ctx.fillStyle = 'rgba(255,170,60,0.85)';
      ctx.beginPath();
      ctx.moveTo(p.x - Math.cos(ship.angle) * 12, p.y - Math.sin(ship.angle) * 12);
      ctx.lineTo(p.x - Math.cos(ship.angle) * (12 + flick) - Math.sin(ship.angle) * 5, p.y - Math.sin(ship.angle) * (12 + flick) + Math.cos(ship.angle) * 5);
      ctx.lineTo(p.x - Math.cos(ship.angle) * (12 + flick) + Math.sin(ship.angle) * 5, p.y - Math.sin(ship.angle) * (12 + flick) - Math.cos(ship.angle) * 5);
      ctx.closePath();
      ctx.fill();
    }
    // Particles: sparks behind the drive and impact bursts.
    for (const pt of ship.particles) {
      const pp = worldToScreen(camera, pt.x, pt.y);
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // The survey ship: a dart hull with a gold stripe, a silhouette to know.
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ship.angle);
    if (ship.invulnerable > 0 && Math.floor(ship.invulnerable * 12) % 2 === 0) ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#dfe8f2';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, -10);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-12, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f2b234';
    ctx.fillRect(-2, -2, 10, 4);
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.arc(6, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Autopilot marker: a small reticle where the ship is heading.
    if (ship.autopilot) {
      const tp = worldToScreen(camera, ship.autopilot.x, ship.autopilot.y);
      ctx.strokeStyle = 'rgba(127,212,255,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, 12, 0, Math.PI * 2);
      ctx.moveTo(tp.x - 18, tp.y);
      ctx.lineTo(tp.x - 6, tp.y);
      ctx.moveTo(tp.x + 6, tp.y);
      ctx.lineTo(tp.x + 18, tp.y);
      ctx.moveTo(tp.x, tp.y - 18);
      ctx.lineTo(tp.x, tp.y - 6);
      ctx.moveTo(tp.x, tp.y + 6);
      ctx.lineTo(tp.x, tp.y + 18);
      ctx.stroke();
    }
  }

  function drawScanRing(game) {
    const target = game.scanTarget;
    if (!target || game.scanProgress <= 0) return;
    const p = worldToScreen(game.camera, target.x, target.y);
    const r = target.radius + 26;
    ctx.strokeStyle = 'rgba(127,212,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * game.scanProgress);
    ctx.stroke();
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#bfe6ff';
    ctx.fillText(`SCANNING ${target.name.toUpperCase()} ${Math.floor(game.scanProgress * 100)}%`, p.x, p.y - r - 10);
  }

  function bar(x, y, w, h, frac, fill, label) {
    ctx.fillStyle = 'rgba(8,14,26,0.75)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, Math.max(0, frac))), h - 2);
    ctx.strokeStyle = 'rgba(220,235,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e8f1ff';
    ctx.fillText(label, x + 6, y + h / 2 + 4);
  }

  function drawHud(game) {
    const ship = game.ship;
    const system = game.system;
    // Top bar.
    ctx.fillStyle = 'rgba(5,9,18,0.72)';
    ctx.fillRect(0, 0, VIEW_W, 46);
    ctx.fillStyle = '#e8f1ff';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`◈ ${ship.credits} CR`, 14, 20);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText(`ORE ${Math.floor(ship.ore)}/${SHIP.oreMax}  ·  DATA ${ship.data}`, 14, 38);
    bar(200, 10, 150, 14, ship.fuel / SHIP.fuelMax, ship.fuel < 25 ? '#ff7a4d' : '#4db2ff', `FUEL ${Math.ceil(ship.fuel)}`);
    bar(362, 10, 150, 14, ship.hull / SHIP.hullMax, ship.hull < 30 ? '#ff5c5c' : '#5cd68a', `HULL ${Math.ceil(ship.hull)}`);
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(game.objective, VIEW_W / 2, 20);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#9fb4d8';
    const chart = `${chartedCount(system)}/${chartTotal(system)}`;
    ctx.fillText(`CHART ${chart}  ·  ${formatClock(game.missionTime)}`, VIEW_W / 2, 38);
    ctx.textAlign = 'right';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillStyle = '#e8f1ff';
    ctx.fillText(`SCORE ${game.score}`, VIEW_W - 14, 20);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText(game.audioMuted ? 'M: sound off' : 'M: sound on', VIEW_W - 14, 38);

    drawLogPanel(game);
    drawMinimap(game);
    drawToasts(game);
    drawPrompts(game);
  }

  function drawLogPanel(game) {
    const entries = game.log.entries.slice(0, 5);
    const x = 12;
    const y = VIEW_H - 34 - entries.length * 20 - 22;
    ctx.fillStyle = 'rgba(5,9,18,0.66)';
    ctx.fillRect(x, y, 430, entries.length * 20 + 26);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('— SHIP’S LOG —', x + 10, y + 16);
    ctx.font = '12px system-ui, sans-serif';
    entries.forEach((e, i) => {
      const color = e.kind === 'scan' ? '#a5e8a5' : e.kind === 'hazard' ? '#ff9a7a' : e.kind === 'dock' ? '#9fd4ff' : '#dbe7f5';
      ctx.fillStyle = color;
      ctx.fillText(`[${formatClock(e.t)}] ${e.text}`, x + 10, y + 36 + i * 20);
    });
  }

  function drawMinimap(game) {
    const size = 148;
    const x = VIEW_W - size - 12;
    const y = VIEW_H - size - 12;
    const scale = size / 2 / 3600;
    ctx.fillStyle = 'rgba(5,9,18,0.66)';
    ctx.fillRect(x, y, size, size);
    ctx.strokeStyle = 'rgba(220,235,255,0.3)';
    ctx.strokeRect(x + 0.5, y + 0.5, size, size);
    const cx = x + size / 2;
    const cy = y + size / 2;
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const body of [...game.system.planets, ...game.system.sites]) {
      ctx.fillStyle = body.scanned ? '#a5e8a5' : '#ffe9b0';
      ctx.beginPath();
      ctx.arc(cx + body.x * scale, cy + body.y * scale, body.kind === 'planet' ? 3.5 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#9fd4ff';
    ctx.fillRect(cx + game.system.station.x * scale - 2, cy + game.system.station.y * scale - 2, 4, 4);
    // The ship, bright and unmistakable.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx + game.ship.x * scale, cy + game.ship.y * scale, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(cx + game.ship.x * scale, cy + game.ship.y * scale, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('KESTREL REACH', x + 6, y + 12);
  }

  function drawToasts(game) {
    game.toasts.forEach((toast, i) => {
      const alpha = Math.min(1, toast.life / 0.6);
      ctx.globalAlpha = alpha;
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const w = ctx.measureText(toast.text).width + 28;
      ctx.fillStyle = 'rgba(5,9,18,0.8)';
      ctx.fillRect(VIEW_W / 2 - w / 2, 56 + i * 30, w, 24);
      ctx.fillStyle = toast.kind === 'hazard' ? '#ff9a7a' : '#ffe9b0';
      ctx.fillText(toast.text, VIEW_W / 2, 56 + i * 30 + 17);
      ctx.globalAlpha = 1;
    });
  }

  function drawPrompts(game) {
    const prompts = [];
    if (game.ship.docked) prompts.push('DOCKED — refuelling, selling ore, repairing hull');
    else if (game.scanTarget && !game.scanTarget.scanned) prompts.push(`Hold E to scan ${game.scanTarget.name} — ${game.scanTarget.resource} here`);
    else if (game.scanTarget && game.scanTarget.scanned && game.scanTarget.mined < game.scanTarget.yield) prompts.push(`Hold E to mine ${game.scanTarget.resource} on ${game.scanTarget.name}`);
    else if (game.scanTarget && game.scanTarget.scanned) prompts.push(`${game.scanTarget.name} surveyed — ${game.scanTarget.resource} exhausted`);
    if (game.ship.fuel < 25 && !game.ship.docked) prompts.push('⚠ LOW FUEL — return to Port Meridian');
    if (prompts.length === 0) return;
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    prompts.forEach((text, i) => {
      const w = ctx.measureText(text).width + 28;
      ctx.fillStyle = 'rgba(5,9,18,0.78)';
      ctx.fillRect(VIEW_W / 2 - w / 2, VIEW_H - 46 - (prompts.length - 1 - i) * 28, w, 24);
      ctx.fillStyle = '#bfe6ff';
      ctx.fillText(text, VIEW_W / 2, VIEW_H - 46 - (prompts.length - 1 - i) * 28 + 17);
    });
    // Controls hint, always on screen while playing.
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(160,180,210,0.85)';
    ctx.fillText('WASD / arrows thrust · Space brake · E scan & mine · click to autopilot · P pause', VIEW_W / 2, VIEW_H - 8);
  }

  function drawTitleScreen(game) {
    // The Reach drifts behind the title: the camera slowly orbits the star.
    ctx.fillStyle = 'rgba(3,5,12,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9b0';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText('A SURVEY OF THE OUTER DARK', VIEW_W / 2, 168);
    ctx.fillStyle = '#f4f8ff';
    ctx.font = '800 84px system-ui, sans-serif';
    ctx.fillText('VELA DRIFT', VIEW_W / 2, 258);
    ctx.fillStyle = '#9fd4ff';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText('Chart the Kestrel Reach', VIEW_W / 2, 296);
    ctx.fillStyle = '#dbe7f5';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Fly the survey ship. Scan seven planets and three anomalies.', VIEW_W / 2, 348);
    ctx.fillText('Mine what they hold. Mind your fuel — and the solar flares.', VIEW_W / 2, 374);
    ctx.fillText('Chart everything, then bring the survey home to Port Meridian.', VIEW_W / 2, 400);
    const blink = 0.6 + 0.4 * Math.sin(game.time * 3);
    ctx.fillStyle = `rgba(255,233,176,${blink})`;
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to launch', VIEW_W / 2, 462);
    ctx.fillStyle = '#9fb4d8';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — thrust    ·    Space — brake    ·    E — scan & mine    ·    Click — autopilot    ·    P — pause', VIEW_W / 2, 510);
    if (game.best > 0) {
      ctx.fillStyle = '#ffe9b0';
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.fillText(`Best survey score: ${game.best}`, VIEW_W / 2, 548);
    }
    ctx.fillStyle = 'rgba(160,180,210,0.7)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('An original game — every world, name and sound made for this voyage.', VIEW_W / 2, VIEW_H - 24);
  }

  function drawPausedScreen(game) {
    ctx.fillStyle = 'rgba(3,5,12,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4f8ff';
    ctx.font = '800 54px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 20);
    ctx.fillStyle = '#dbe7f5';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('The Reach waits. Press P or Esc to keep flying.', VIEW_W / 2, VIEW_H / 2 + 22);
  }

  function drawOverScreen(game) {
    ctx.fillStyle = 'rgba(3,5,12,0.84)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    const won = game.overReason === 'win';
    ctx.fillStyle = won ? '#a5e8a5' : '#ff9a7a';
    ctx.font = '800 56px system-ui, sans-serif';
    ctx.fillText(won ? 'CHART COMPLETE' : game.overReason === 'destroyed' ? 'SHIP LOST' : 'STRANDED', VIEW_W / 2, 190);
    ctx.fillStyle = '#f4f8ff';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText(
      won
        ? 'Every world of the Kestrel Reach is on the chart. The survey is home.'
        : game.overReason === 'destroyed'
          ? 'The hull gave out among the rocks. The Reach keeps its secrets.'
          : 'The tanks ran dry far from any port. The survey ends in silence.',
      VIEW_W / 2, 232,
    );
    ctx.fillStyle = '#ffe9b0';
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText(`Final score: ${game.score}`, VIEW_W / 2, 292);
    ctx.fillStyle = '#dbe7f5';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`Credits ${game.ship.credits}  ·  Chart ${chartedCount(game.system)}/${chartTotal(game.system)}  ·  Data ${game.ship.data}  ·  Time ${formatClock(game.missionTime)}`, VIEW_W / 2, 330);
    if (game.score >= game.best && game.score > 0) {
      ctx.fillStyle = '#ffe9b0';
      ctx.font = '600 16px system-ui, sans-serif';
      ctx.fillText('A new best survey!', VIEW_W / 2, 366);
    }
    // The log, read back as the mission's story.
    ctx.fillStyle = '#9fb4d8';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText('— THE LOG OF THIS VOYAGE —', VIEW_W / 2, 412);
    ctx.font = '14px system-ui, sans-serif';
    game.log.entries.slice(0, 6).forEach((e, i) => {
      ctx.fillStyle = e.kind === 'scan' ? '#a5e8a5' : '#dbe7f5';
      ctx.fillText(`[${formatClock(e.t)}] ${e.text}`, VIEW_W / 2, 440 + i * 22);
    });
    const blink = 0.6 + 0.4 * Math.sin(game.time * 3);
    ctx.fillStyle = `rgba(255,233,176,${blink})`;
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText('Press R to fly again', VIEW_W / 2, 600);
  }

  function render(game) {
    const { system, ship, camera } = game;
    drawStarfield(camera, game.time, system);
    drawStar(system, camera, game.time, game.flare);
    drawAsteroids(system, camera);
    for (const planet of system.planets) drawPlanet(planet, camera, game.time);
    for (const site of system.sites) drawSite(site, camera, game.time);
    drawStation(system.station, camera, game.time);
    if (ship) drawShip(ship, camera);
    if (game.screen === SCREEN_PLAY || game.screen === SCREEN_PAUSED) {
      drawScanRing(game);
      drawHud(game);
    }
    if (game.screen === SCREEN_TITLE) drawTitleScreen(game);
    if (game.screen === SCREEN_PAUSED) drawPausedScreen(game);
    if (game.screen === SCREEN_OVER) drawOverScreen(game);
  }

  return { render };
}
