// The survey ship's physics only: thrust, drift, drag and the edge of the map.
// No fuel, no scanning, no score here — those live in world.js. The ship keeps
// its velocity between thrusts, so a burn is a commitment and coasting is free.
import { SHIP, WORLD } from './config.js';

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    /** Nose direction, radians; the hull turns toward the thrust, never snaps. */
    angle: -Math.PI / 2,
    thrusting: false,
    /** 0..1 flame flicker, driven by the clock in render. */
    flame: 0,
    /** Fuel is the ship's own tank: thrust burns it, the depot refills it. */
    fuel: SHIP.fuelMax,
  };
}

/**
 * One fixed step. `tx`/`ty` is the thrust direction (-1..1 each axis, 0 for none).
 * Returns true while the engines are burning.
 */
export function stepShip(ship, dt, tx, ty) {
  const thrusting = (tx !== 0 || ty !== 0) && ship.fuel > 0;
  ship.thrusting = thrusting;
  if (thrusting) {
    const len = Math.hypot(tx, ty) || 1;
    const nx = tx / len;
    const ny = ty / len;
    ship.vx += nx * SHIP.accel * dt;
    ship.vy += ny * SHIP.accel * dt;
    // Ease the nose toward the burn direction; the drift stays where it was.
    const want = Math.atan2(ny, nx);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += diff * Math.min(1, dt * 10);
    ship.flame = 0.7 + 0.3 * Math.sin(performance.now() / 47);
  } else {
    ship.flame = 0;
  }
  // Drag is gentle: the ship glides a long way after a burn, as it should in space.
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The map's edge is a soft wall: bounce back in, slower.
  if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > WORLD.width - SHIP.radius) { ship.x = WORLD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > WORLD.height - SHIP.radius) { ship.y = WORLD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.4; }
  return thrusting;
}
