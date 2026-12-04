// Starfall Survey — every tuning number, colour and place in one place.
// The screen is a fixed 1280x720 logical area; the star map itself is a larger
// world (WORLD) the camera pans across, so the ship really travels somewhere.

export const FIELD = { width: 1280, height: 720 };

/** The star map the Kestrel surveys: planets, sites and the depot live here. */
export const WORLD = { width: 2600, height: 1800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Mission length in seconds: when the clock runs out the survey ends and scores. */
export const MISSION_SECONDS = 300;

/** How many discoveries the map holds in total (planets + the hidden monolith). */
export const TOTAL_SITES = 7;

export const SHIP = {
  radius: 16,
  accel: 300,
  maxSpeed: 330,
  drag: 0.25,
  /** Fuel burned per second of thrust; coasting and scanning are free. */
  fuelBurn: 7,
  fuelMax: 100,
  /** How close the ship must be to a planet to scan or dock it. */
  scanRange: 190,
  dockRange: 150,
  /** Fuel restored per second while docked at the depot. */
  refuelRate: 45,
};

export const SCAN = {
  /** Seconds of steady scanning to complete a discovery. */
  seconds: 2.2,
  /** Drifting out of range pauses the scan; it resumes where it left off. */
  pauseRange: 230,
};

/** Points: raw resource is worth its face value, crystals double, artefacts are the prize. */
export const SCORE = {
  helium: 1,
  crystal: 2,
  artifact: 50,
  discovery: 25,
  /** Bonus per second left on the clock when every site is found. */
  timeBonusPerSecond: 2,
};

/** The survey's resource kinds, in HUD order. */
export const RESOURCE_KINDS = ['helium', 'crystal', 'artifact'];
export const RESOURCE_LABEL = { helium: 'He-3', crystal: 'Crystal', artifact: 'Artifact' };

/**
 * The map's planets and sites. `yield` is what a scan brings home; `kind` picks the
 * palette and surface dressing. The monolith starts hidden and is revealed by the
 * third discovery — finding artefacts opens the deep sector.
 */
export const SITES = [
  { id: 'cinder', name: 'Cinder', kind: 'lava', x: 520, y: 420, radius: 64, resource: 'helium', yield: 42, blurb: 'Helium-3 vents in the lava flows' },
  { id: 'frostfall', name: 'Frostfall', kind: 'ice', x: 1150, y: 300, radius: 58, resource: 'crystal', yield: 36, blurb: 'Crystal veins under the ice shelf' },
  { id: 'verdania', name: 'Verdania', kind: 'forest', x: 2050, y: 480, radius: 72, resource: 'crystal', yield: 38, blurb: 'Spore crystals in the canopy' },
  { id: 'dune', name: 'Dune', kind: 'desert', x: 1780, y: 1250, radius: 60, resource: 'helium', yield: 40, blurb: 'Helium-3 trapped in the dune sea' },
  { id: 'abyss', name: 'Abyss', kind: 'ocean', x: 700, y: 1420, radius: 66, resource: 'crystal', yield: 34, blurb: 'Crystal reefs below the waves' },
  { id: 'hollow', name: 'Hollow Moon', kind: 'barren', x: 2350, y: 1330, radius: 46, resource: 'helium', yield: 28, blurb: 'Helium-3 in the crater dust' },
  { id: 'monolith', name: 'Ancient Monolith', kind: 'relic', x: 1300, y: 900, radius: 40, resource: 'artifact', yield: 1, blurb: 'An artefact older than the stars', hidden: true },
];

/** The depot: the only place to refuel. Dock with E while inside its ring. */
export const DEPOT = { name: 'Outpost Kestrel', x: 1300, y: 1560, radius: 44 };

export const PALETTE = {
  backdrop: '#05070f',
  deep: '#0a0e22',
  panel: 'rgba(8, 14, 34, 0.82)',
  panelEdge: '#2c4a7a',
  text: '#e8f0ff',
  muted: '#93a7c9',
  gold: '#f2c94c',
  fuel: '#4fd1a5',
  fuelLow: '#e5534b',
  helium: '#7dd7ff',
  crystal: '#c58cff',
  artifact: '#ffd76a',
  scan: '#59e3c8',
  ship: '#dfe9ff',
  shipAccent: '#ff9d5c',
  waypoint: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starfall-survey.best';
