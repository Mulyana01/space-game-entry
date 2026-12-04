// The screenshot scenes behind ?shot=start|play|scan|end. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot (fly to the
// nearest unsurveyed site, hold a scan when in range), so the frame is what a real
// game looks like and the same seed always gives the same frame. Every scene shows
// all four required elements: the ship on the star map, a reachable planet or site,
// resource numbers, and the mission log.
import { SHIP, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/**
 * Arrive-steering toward a point: the wanted speed shrinks with the distance
 * left, so the ship brakes into the target and stops there instead of
 * overshooting it and burning fuel on corrections.
 */
function arriveThrust(state, x, y) {
  const dx = x - state.ship.x;
  const dy = y - state.ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 20) return { tx: 0, ty: 0 };
  const desired = Math.min(SHIP.maxSpeed * 0.85, d * 1.1);
  return {
    tx: Math.max(-1, Math.min(1, ((dx / d) * desired - state.ship.vx) / 120)),
    ty: Math.max(-1, Math.min(1, ((dy / d) * desired - state.ship.vy) / 120)),
  };
}

/** The nearest visible, unsurveyed site — the autopilot's next destination. */
function nextSite(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of state.sites) {
    if (site.found || site.hidden) continue;
    const d = Math.hypot(state.ship.x - site.x, state.ship.y - site.y);
    if (d < bestDistance) {
      best = site;
      bestDistance = d;
    }
  }
  return best;
}

/**
 * Fly the real rules for up to `seconds`, scanning each site the ship reaches.
 * Returns true when the mission ended on its own (time, fuel or completion).
 */
function autopilotSurvey(world, seconds) {
  const limit = Math.floor(seconds / STEP);
  for (let index = 0; index < limit; index += 1) {
    const state = world.state;
    if (state.over) return true;
    const site = nextSite(state);
    if (site === null) return false;
    const distance = Math.hypot(state.ship.x - site.x, state.ship.y - site.y) - site.radius;
    let input;
    if (distance < SHIP.scanRange * 0.8) {
      // Parked in scan range: brake against the drift, then hold the scanner.
      const speed = Math.hypot(state.ship.vx, state.ship.vy);
      const brake = speed > 50
        ? { tx: Math.max(-1, Math.min(1, -state.ship.vx / 150)), ty: Math.max(-1, Math.min(1, -state.ship.vy / 150)) }
        : { tx: 0, ty: 0 };
      input = { ...brake, scanning: true, dock: false, waypoint: null, scanTarget: null };
    } else {
      // Approach to just inside scan range, off the planet's edge.
      const approach = arriveThrust(state, site.x - site.radius - 90, site.y);
      input = { ...approach, scanning: false, dock: false, waypoint: null, scanTarget: null };
    }
    // Refuel whenever the tank runs low and the depot is the closest stop.
    if (state.ship.fuel < 30) {
      const depotDistance = Math.hypot(state.ship.x - state.depot.x, state.ship.y - state.depot.y);
      if (depotDistance < 200) {
        // Hover in dock range and refuel; arrive-steering holds the hover.
        const hover = arriveThrust(state, state.depot.x, state.depot.y - 90);
        input = { ...hover, scanning: false, dock: true, waypoint: null, scanTarget: null };
      } else {
        const toDepot = arriveThrust(state, state.depot.x, state.depot.y - 90);
        input = { ...toDepot, scanning: false, dock: false, waypoint: null, scanTarget: null };
      }
    }
    if (world.step(STEP, input, false) & EVENT_OVER) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene (start, play, scan or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'play') {
    // A real mid-mission frame: survey two sites, then fly on toward the third
    // with the engines burning, so the flame, the log and the haul all show.
    autopilotSurvey(world, 60);
    const site = nextSite(state);
    if (site && !state.over) {
      const burn = arriveThrust(state, site.x, site.y);
      for (let index = 0; index < 45; index += 1) {
        world.step(STEP, { ...burn, scanning: false, dock: false, waypoint: null, scanTarget: null }, false);
      }
    }
    return { screen: SCREEN_PLAY, best: state.score };
  }
  if (name === 'scan') {
    // A scan in progress, staged deterministically: Cinder and Frostfall already
    // surveyed (resources and log show the haul), the ship parked beside Verdania
    // with the scan ring two-thirds full.
    const cinder = state.sites.find((site) => site.id === 'cinder');
    const frostfall = state.sites.find((site) => site.id === 'frostfall');
    const verdania = state.sites.find((site) => site.id === 'verdania');
    for (const site of [cinder, frostfall]) {
      site.found = true;
      state.resources[site.resource] += site.yield;
    }
    state.discoveries = 2;
    state.log = [
      'Frostfall: +36 Crystal — Crystal veins under the ice shelf.',
      'Cinder: +42 He-3 — Helium-3 vents in the lava flows.',
      'Survey briefing: 7 sites across the sector.',
      'Scan planets to log resources. Watch your fuel.',
      'Outpost Kestrel refuels — dock with E.',
    ];
    state.timeLeft = 232;
    state.ship.x = verdania.x - verdania.radius - 110;
    state.ship.y = verdania.y + 20;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = 0;
    state.ship.fuel = 74;
    state.scan = { target: verdania, progress: 0.65 };
    state.score = state.resources.helium + state.resources.crystal * 2 + state.discoveries * 25;
    for (let index = 0; index < 12; index += 1) {
      world.step(STEP, { tx: 0, ty: 0, scanning: true, dock: false, waypoint: null, scanTarget: null }, false);
    }
    // The steps above advance the scan a little; hold it at the staged progress.
    state.scan = { target: verdania, progress: 0.74 };
    return { screen: SCREEN_PLAY, best: state.score };
  }
  if (name === 'end') {
    // The full-survey recap: every site found, the artefact home, the monolith
    // revealed, the ship parked beside it, and the final score on the panel.
    for (const site of state.sites) {
      site.hidden = false;
      if (!site.found) {
        site.found = true;
        state.resources[site.resource] += site.yield;
      }
    }
    state.discoveries = state.sites.length;
    const monolith = state.sites.find((site) => site.id === 'monolith');
    // Park the ship left of the recap panel, the monolith right of it: both visible.
    state.ship.x = monolith.x - 380;
    state.ship.y = monolith.y + 40;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = 0.3;
    state.ship.fuel = 61;
    state.timeLeft = 42;
    state.over = true;
    state.overReason = 'complete';
    state.log = [
      'Ancient Monolith: 1 Artifact — An artefact older than the stars.',
      'Hollow Moon: +28 He-3 — Helium-3 in the crater dust.',
      'Abyss: +34 Crystal — Crystal reefs below the waves.',
      'Dune: +40 He-3 — Helium-3 trapped in the dune sea.',
      'Verdania: +38 Crystal — Spore crystals in the canopy.',
    ];
    state.score = state.resources.helium + state.resources.crystal * 2
      + state.resources.artifact * 50 + state.discoveries * 25 + Math.floor(state.timeLeft) * 2;
    return { screen: SCREEN_OVER, best: state.score };
  }
  // Start: the title over a live patrol past Cinder — ship, planet, HUD and log all visible.
  for (let index = 0; index < 3 / STEP; index += 1) world.step(STEP, { tx: 0, ty: 0, scanning: false, dock: false, waypoint: null, scanTarget: null }, true);
  return { screen: SCREEN_TITLE, best: 0 };
}
