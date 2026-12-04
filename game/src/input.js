// Keyboard and pointer input. Held keys give a thrust vector; one-shot presses
// (start, restart, pause) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice. A click sets a
// waypoint (or a scan target when it lands on a planet); the loop takes it once.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_DOCK = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SCAN_KEYS = new Set(['Space']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const DOCK = new Set(['KeyE']);

export function createInput(target, toWorld) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let scanning = false;
  let dockHeld = false;
  let actions = 0;
  let waypoint = null;
  let scanTarget = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (SCAN_KEYS.has(event.code)) {
      scanning = true;
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (DOCK.has(event.code)) {
      dockHeld = true;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (SCAN_KEYS.has(event.code)) scanning = false;
    else if (DOCK.has(event.code)) dockHeld = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    scanning = false;
    dockHeld = false;
  });
  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    const world = toWorld(event.clientX, event.clientY);
    if (!world) return;
    // A click on a planet orders a scan there; anywhere else sets a course.
    if (world.site) {
      scanTarget = world.site.id;
      waypoint = { x: world.site.x, y: world.site.y };
    } else {
      waypoint = { x: world.x, y: world.y };
      scanTarget = null;
    }
  });

  return {
    /** Thrust vector, each axis -1..1. */
    thrust() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    scanning() {
      return scanning;
    },
    dockHeld() {
      return dockHeld;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The clicked waypoint since the last call, or null. */
    takeWaypoint() {
      const taken = waypoint;
      waypoint = null;
      return taken;
    },
    /** The clicked site to scan since the last call, or null. */
    takeScanTarget() {
      const taken = scanTarget;
      scanTarget = null;
      return taken;
    },
  };
}
