// The game's rules and state, with no drawing and no browser in it: the star map,
// the survey ship, scanning, fuel, the mission clock and the score. step() advances
// one fixed step and returns what happened as bit flags, so the caller can react
// (sounds, announcements) without the world knowing about screens or sound.
import { DEPOT, MISSION_SECONDS, RESOURCE_KINDS, SCAN, SCORE, SHIP, SITES, TOTAL_SITES, WORLD } from './config.js';
import { createShip, stepShip } from './ship.js';
import { findScanTarget, updateScan } from './scan.js';

export const EVENT_SCAN_DONE = 1;
export const EVENT_OVER = 2;
export const EVENT_DOCKED = 4;
export const EVENT_REVEAL = 8;
export const EVENT_FUEL_EMPTY = 16;

export const OVER_TIME = 'time';
export const OVER_FUEL = 'fuel';
export const OVER_COMPLETE = 'complete';

/** How many log lines the mission log keeps. */
const LOG_MAX = 5;
/** Discoveries that reveal the hidden monolith — artefacts open the deep sector. */
const REVEAL_AT = 3;
/** Exhaust particles alive at once; the pool is allocated once, at boot. */
const PARTICLE_MAX = 200;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  // Decorations are fixed at boot so the map never reshuffles mid-mission.
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [150, 90, 45][layer];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: random() * WORLD.width,
        y: random() * WORLD.height,
        r: 0.6 + random() * (layer === 0 ? 0.9 : 1.4),
        layer,
        phase: random() * Math.PI * 2,
        speed: 0.5 + random() * 1.5,
      });
    }
  }
  const nebulae = [];
  const nebulaColors = ['#173a6e', '#3d1a5e', '#0d4a3f', '#5e2a1a'];
  for (let i = 0; i < 9; i += 1) {
    nebulae.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      r: 260 + random() * 320,
      color: nebulaColors[i % nebulaColors.length],
    });
  }

  function buildSites() {
    return SITES.map((site) => {
      // Surface dressing, seeded per site: craters for rock, bands for gas and lava.
      const features = [];
      const count = site.kind === 'lava' || site.kind === 'barren' ? 7 : 5;
      for (let i = 0; i < count; i += 1) {
        const a = random() * Math.PI * 2;
        const d = random() * site.radius * 0.55;
        features.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: 4 + random() * site.radius * 0.16 });
      }
      return { ...site, found: false, hidden: Boolean(site.hidden), features };
    });
  }

  const ship = createShip(DEPOT.x, DEPOT.y - 130);
  const particles = [];
  for (let i = 0; i < PARTICLE_MAX; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ff9d5c' });
  }
  const state = {
    ship,
    sites: buildSites(),
    depot: { ...DEPOT },
    resources: { helium: 0, crystal: 0, artifact: 0 },
    discoveries: 0,
    log: [],
    score: 0,
    timeLeft: MISSION_SECONDS,
    elapsed: 0,
    over: false,
    overReason: null,
    scan: null,
    waypoint: null,
    scanTarget: null,
    docked: false,
    stars,
    nebulae,
    particles,
  };

  function addLog(text) {
    state.log.unshift(text);
    if (state.log.length > LOG_MAX) state.log.length = LOG_MAX;
  }

  function burst(x, y, color, count) {
    let made = 0;
    for (const p of particles) {
      if (made >= count) break;
      if (p.active) continue;
      const a = random() * Math.PI * 2;
      const speed = 40 + random() * 160;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * speed;
      p.vy = Math.sin(a) * speed;
      p.life = 0.6 + random() * 0.7;
      p.maxLife = p.life;
      p.size = 2 + random() * 3;
      p.color = color;
      made += 1;
    }
  }

  function scoreNow() {
    const r = state.resources;
    let score = r.helium * SCORE.helium + r.crystal * SCORE.crystal + r.artifact * SCORE.artifact
      + state.discoveries * SCORE.discovery;
    if (state.overReason === OVER_COMPLETE) score += Math.floor(state.timeLeft) * SCORE.timeBonusPerSecond;
    return score;
  }

  function reset() {
    ship.x = DEPOT.x;
    ship.y = DEPOT.y - 130;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.fuel = SHIP.fuelMax;
    ship.thrusting = false;
    state.sites = buildSites();
    state.resources = { helium: 0, crystal: 0, artifact: 0 };
    state.discoveries = 0;
    state.log = [
      'Survey briefing: 7 sites across the sector.',
      'Scan planets to log resources. Watch your fuel.',
      'Outpost Kestrel refuels — dock with E.',
    ];
    state.score = 0;
    state.timeLeft = MISSION_SECONDS;
    state.elapsed = 0;
    state.over = false;
    state.overReason = null;
    state.scan = null;
    state.waypoint = null;
    state.scanTarget = null;
    state.docked = false;
    for (const p of particles) p.active = false;
  }

  function endMission(reason) {
    state.over = true;
    state.overReason = reason;
    state.score = scoreNow();
  }

  /** Apply a finished scan: the payout, the log line, and the deep-sector reveal. */
  function applyDiscovery(site) {
    site.found = true;
    state.resources[site.resource] += site.yield;
    state.discoveries += 1;
    const label = site.resource === 'artifact' ? '1 Artifact' : `+${site.yield} ${site.resource === 'helium' ? 'He-3' : 'Crystal'}`;
    addLog(`${site.name}: ${label} — ${site.blurb}.`);
    burst(site.x, site.y, site.resource === 'artifact' ? '#ffd76a' : '#59e3c8', 26);
    let events = EVENT_SCAN_DONE;
    if (state.discoveries === REVEAL_AT) {
      const monolith = state.sites.find((s) => s.id === 'monolith');
      if (monolith && monolith.hidden) {
        monolith.hidden = false;
        addLog('Deep-sector signal: Ancient Monolith revealed!');
        events |= EVENT_REVEAL;
      }
    }
    if (state.discoveries >= TOTAL_SITES) endMission(OVER_COMPLETE);
    state.score = scoreNow();
    return events;
  }

  /**
   * One fixed step. `input` is { tx, ty, scanning, dock, waypoint, scanTarget }.
   * With `harmless` set (the title screen's backdrop) the ship drifts, the clock
   * and fuel hold, and nothing can be discovered or end the mission.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.elapsed += dt;

    // Exhaust trail while the engines burn.
    if (ship.thrusting && !harmless) {
      const back = ship.angle + Math.PI;
      const px = ship.x + Math.cos(back) * 18;
      const py = ship.y + Math.sin(back) * 18;
      for (const p of particles) {
        if (p.active) continue;
        p.active = true;
        p.x = px;
        p.y = py;
        p.vx = Math.cos(back) * 90 + (random() - 0.5) * 40;
        p.vy = Math.sin(back) * 90 + (random() - 0.5) * 40;
        p.life = 0.35 + random() * 0.25;
        p.maxLife = p.life;
        p.size = 2 + random() * 2;
        p.color = '#ff9d5c';
        break;
      }
    }
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    if (harmless) {
      // Title backdrop: a slow patrol high in the sector, clear of the title
      // panel, engines idling, nothing at stake.
      const t = state.elapsed * 0.12;
      ship.x = 1080 + Math.cos(t) * 140;
      ship.y = 130 + Math.sin(t * 1.3) * 60;
      ship.angle = Math.atan2(Math.cos(t * 1.3) * 1.3, -Math.sin(t));
      ship.thrusting = true;
      return 0;
    }

    if (state.over) return 0;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      endMission(OVER_TIME);
      return EVENT_OVER;
    }

    // Click-to-fly: a waypoint steers the ship when the pilot is not thrusting.
    // Arrive-steering: aim for a speed that shrinks with the distance left, so
    // the ship brakes into the waypoint and stops there instead of overshooting.
    let tx = input.tx;
    let ty = input.ty;
    let scanning = input.scanning;
    if (input.waypoint) state.waypoint = input.waypoint;
    if (input.scanTarget) state.scanTarget = input.scanTarget;
    if (state.waypoint && tx === 0 && ty === 0) {
      const dx = state.waypoint.x - ship.x;
      const dy = state.waypoint.y - ship.y;
      const d = Math.hypot(dx, dy);
      if (d < 24) {
        state.waypoint = null;
      } else {
        const desired = Math.min(SHIP.maxSpeed * 0.85, d * 1.1);
        tx = Math.max(-1, Math.min(1, ((dx / d) * desired - ship.vx) / 120));
        ty = Math.max(-1, Math.min(1, ((dy / d) * desired - ship.vy) / 120));
      }
    }
    // A clicked site scans itself once the ship arrives in range.
    if (state.scanTarget) {
      const site = state.sites.find((s) => s.id === state.scanTarget);
      if (!site || site.found || site.hidden) {
        state.scanTarget = null;
      } else if (distance(ship.x, ship.y, site.x, site.y) - site.radius < SHIP.scanRange) {
        scanning = true;
        state.waypoint = null;
      }
    }
    // Scanning needs a steady perch: while the scanner runs, brake hard against
    // any drift so the ship holds range instead of overshooting the site.
    if (scanning) {
      const target = findScanTarget(state);
      if (target) {
        const speed = Math.hypot(ship.vx, ship.vy);
        if (speed > 50) {
          tx = Math.max(-1, Math.min(1, -ship.vx / 150));
          ty = Math.max(-1, Math.min(1, -ship.vy / 150));
        }
      }
    }

    const wasThrusting = stepShip(ship, dt, tx, ty);
    if (wasThrusting) {
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
      if (ship.fuel <= 0) {
        addLog('Fuel empty — rescue beacon sent.');
        endMission(OVER_FUEL);
        return EVENT_OVER | EVENT_FUEL_EMPTY;
      }
    }

    // Docking at the depot refuels; it is the only way fuel comes back.
    const depotDistance = distance(ship.x, ship.y, state.depot.x, state.depot.y) - state.depot.radius;
    state.docked = false;
    if (input.dock && depotDistance < SHIP.dockRange) {
      state.docked = true;
      const before = ship.fuel;
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + SHIP.refuelRate * dt);
      if (ship.fuel > before) events |= EVENT_DOCKED;
      if (ship.fuel >= SHIP.fuelMax && before < SHIP.fuelMax) addLog('Tanks full at Outpost Kestrel.');
    }

    const done = updateScan(state, dt, scanning);
    if (done) events |= applyDiscovery(done);
    state.score = scoreNow();
    return events;
  }

  reset();
  return {
    state, reset, step,
    findScanTarget: () => findScanTarget(state),
    resourceKinds: RESOURCE_KINDS,
  };
}
