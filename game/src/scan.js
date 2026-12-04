// Scanning and discovery: hold a steady scan inside a site's range and the survey
// pays out. Drifting out of range pauses the scan instead of resetting it, so a
// pilot can correct and finish the job. This module tracks progress only — the
// payout (resources, log, reveal) is applied by world.js when a scan completes.
import { SCAN } from './config.js';

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The nearest visible, undiscovered site the ship could scan from where it is. */
export function findScanTarget(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of state.sites) {
    if (site.found || site.hidden) continue;
    const d = distance(state.ship.x, state.ship.y, site.x, site.y) - site.radius;
    if (d < SCAN.pauseRange && d < bestDistance) {
      best = site;
      bestDistance = d;
    }
  }
  return best;
}

/**
 * One fixed step of scanning. `wantScan` is true while the pilot holds Space (or the
 * autopilot is scanning a clicked site). Returns the site whose scan completed on
 * this step, or null. `state.scan` is { target, progress } while a scan is running.
 */
export function updateScan(state, dt, wantScan) {
  const target = findScanTarget(state);
  if (!wantScan || target === null) {
    // No scan running: keep any partial progress on the same site, it resumes later.
    if (state.scan && (target === null || state.scan.target !== target)) state.scan = null;
    return null;
  }
  if (state.scan === null || state.scan.target !== target) {
    state.scan = { target, progress: 0 };
  }
  state.scan.progress += dt / SCAN.seconds;
  if (state.scan.progress >= 1) {
    state.scan = null;
    return target;
  }
  return null;
}
