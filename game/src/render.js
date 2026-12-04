// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred; a camera pans across the larger
// star map, following the ship. Procedural canvas art only — layered starfield,
// nebulae, planets that read as places, a ship with a visible thrust flame.
import { DEPOT, FIELD, FONT, PALETTE, RESOURCE_KINDS, RESOURCE_LABEL, SCAN, SHIP, WORLD } from './config.js';
import { OVER_COMPLETE, OVER_FUEL } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Planet palettes by kind: body, dark side, atmosphere glow, surface marks. */
const KIND_STYLE = {
  lava: { body: '#c9502e', dark: '#571a0e', glow: '#ff7a3c', mark: '#ffcf5c' },
  ice: { body: '#bfe3ff', dark: '#5f8fc0', glow: '#9fd8ff', mark: '#ffffff' },
  forest: { body: '#3f9e5f', dark: '#1d5c33', glow: '#7ddc9a', mark: '#2c7a45' },
  desert: { body: '#e0b25e', dark: '#9a6b2e', glow: '#ffd98a', mark: '#b98a3e' },
  ocean: { body: '#2f7fc9', dark: '#123f6e', glow: '#6fc3ff', mark: '#9fd8ff' },
  barren: { body: '#9a938a', dark: '#57504a', glow: '#cfc8bd', mark: '#6e675f' },
  relic: { body: '#2a2f45', dark: '#12141f', glow: '#ffd76a', mark: '#ffd76a' },
};
const RESOURCE_COLOR = { helium: PALETTE.helium, crystal: PALETTE.crystal, artifact: PALETTE.artifact };

const PANEL = { width: 640, line: 32 };
const MINIMAP = { width: 220, height: 150, margin: 18 };

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `T-${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const camera = { x: 0, y: 0 };
  const fonts = new Map();
  /** The state from the last painted frame, so clicks can find the site under them. */
  let lastState = null;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function updateCamera(state, screen) {
    // The camera follows the ship — except on the recap screen, where it frames
    // the ship just left of the panel so both stay visible.
    const anchorX = screen === SCREEN_OVER ? 300 : FIELD.width / 2;
    camera.x = clamp(state.ship.x - anchorX, 0, WORLD.width - FIELD.width);
    camera.y = clamp(state.ship.y - FIELD.height / 2, 0, WORLD.height - FIELD.height);
  }

  /** Client pixels → world coordinates, plus the site under the point, if any. */
  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const fx = (clientX - rect.left - (rect.width - FIELD.width * scale) / 2) / scale;
    const fy = (clientY - rect.top - (rect.height - FIELD.height * scale) / 2) / scale;
    if (fx < 0 || fy < 0 || fx > FIELD.width || fy > FIELD.height) return null;
    const x = fx + camera.x;
    const y = fy + camera.y;
    let site = null;
    if (lastState) {
      for (const candidate of lastState.sites) {
        if (candidate.hidden) continue;
        if (Math.hypot(x - candidate.x, y - candidate.y) < candidate.radius + 30) {
          site = candidate;
          break;
        }
      }
    }
    return { x, y, site };
  }

  function drawBackdrop(state) {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Nebulae drift slower than the ship: a faint parallax wash behind everything.
    context.save();
    context.globalCompositeOperation = 'lighter';
    for (const nebula of state.nebulae) {
      const nx = nebula.x - camera.x * 0.5;
      const ny = nebula.y - camera.y * 0.5;
      if (nx < -nebula.r || ny < -nebula.r || nx > FIELD.width + nebula.r || ny > FIELD.height + nebula.r) continue;
      const gradient = context.createRadialGradient(nx, ny, 0, nx, ny, nebula.r);
      gradient.addColorStop(0, nebula.color + '30');
      gradient.addColorStop(1, nebula.color + '00');
      context.fillStyle = gradient;
      context.fillRect(nx - nebula.r, ny - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    context.restore();
    // Three star layers, each with its own parallax and twinkle.
    for (const star of state.stars) {
      const parallax = [0.25, 0.5, 0.85][star.layer];
      const spanX = WORLD.width * parallax + FIELD.width;
      const spanY = WORLD.height * parallax + FIELD.height;
      let sx = (star.x * parallax - camera.x * parallax) % spanX;
      let sy = (star.y * parallax - camera.y * parallax) % spanY;
      if (sx < 0) sx += spanX;
      if (sy < 0) sy += spanY;
      if (sx > FIELD.width || sy > FIELD.height) continue;
      const twinkle = 0.55 + 0.45 * Math.sin(state.elapsed * star.speed + star.phase);
      context.globalAlpha = twinkle;
      context.fillStyle = star.layer === 2 ? '#cfe0ff' : '#ffffff';
      context.beginPath();
      context.arc(sx, sy, star.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawPlanet(state, site) {
    if (site.hidden) return;
    const x = site.x - camera.x;
    const y = site.y - camera.y;
    if (x < -site.radius - 90 || y < -site.radius - 90 || x > FIELD.width + site.radius + 90 || y > FIELD.height + site.radius + 90) return;
    const style = KIND_STYLE[site.kind] || KIND_STYLE.barren;
    // Atmosphere glow.
    const glow = context.createRadialGradient(x, y, site.radius * 0.7, x, y, site.radius * 1.55);
    glow.addColorStop(0, style.glow + '2e');
    glow.addColorStop(1, style.glow + '00');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(x, y, site.radius * 1.55, 0, Math.PI * 2);
    context.fill();
    // Body with a lit side and a dark terminator.
    const body = context.createRadialGradient(x - site.radius * 0.35, y - site.radius * 0.4, site.radius * 0.1, x, y, site.radius);
    body.addColorStop(0, style.body);
    body.addColorStop(0.75, style.body);
    body.addColorStop(1, style.dark);
    context.fillStyle = body;
    context.beginPath();
    context.arc(x, y, site.radius, 0, Math.PI * 2);
    context.fill();
    // Surface marks: craters, lava cracks, ice caps, reefs.
    context.save();
    context.beginPath();
    context.arc(x, y, site.radius, 0, Math.PI * 2);
    context.clip();
    for (const feature of site.features) {
      context.fillStyle = site.kind === 'lava' ? style.mark : style.dark;
      context.globalAlpha = site.kind === 'lava' ? 0.85 : 0.5;
      context.beginPath();
      context.arc(x + feature.x, y + feature.y, feature.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    if (site.kind === 'ice') {
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.ellipse(x, y - site.radius * 0.82, site.radius * 0.7, site.radius * 0.22, 0, 0, Math.PI * 2);
      context.fill();
    }
    if (site.kind === 'forest') {
      context.fillStyle = style.mark;
      context.beginPath();
      context.ellipse(x - site.radius * 0.2, y + site.radius * 0.3, site.radius * 0.55, site.radius * 0.3, 0.4, 0, Math.PI * 2);
      context.fill();
    }
    if (site.kind === 'relic') {
      // The monolith itself: a dark obelisk with glowing runes.
      context.fillStyle = '#0c0e18';
      context.fillRect(x - 9, y - site.radius * 0.8, 18, site.radius * 1.6);
      context.strokeStyle = style.mark;
      context.lineWidth = 2;
      context.strokeRect(x - 9, y - site.radius * 0.8, 18, site.radius * 1.6);
      context.fillStyle = style.mark;
      for (let i = 0; i < 3; i += 1) {
        context.fillRect(x - 5, y - site.radius * 0.55 + i * 16, 10, 3);
      }
    }
    context.restore();
    // Name label, and a gold check once the site is surveyed.
    text(site.name, x, y - site.radius - 10, 17, site.found ? PALETTE.gold : PALETTE.text, 'center');
    if (site.found) text('✓ SURVEYED', x, y + site.radius + 22, 13, PALETTE.gold, 'center');
    // Scan ring: dashed while the ship is close enough to work this site.
    const shipDistance = Math.hypot(state.ship.x - site.x, state.ship.y - site.y) - site.radius;
    if (!site.found && shipDistance < SCAN.pauseRange) {
      context.strokeStyle = PALETTE.scan;
      context.lineWidth = 2;
      context.setLineDash([8, 6]);
      context.beginPath();
      context.arc(x, y, site.radius + 18, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
    }
  }

  function drawDepot(state) {
    const x = state.depot.x - camera.x;
    const y = state.depot.y - camera.y;
    if (x < -120 || y < -120 || x > FIELD.width + 120 || y > FIELD.height + 120) return;
    // Rotating docking ring.
    context.save();
    context.translate(x, y);
    context.rotate(state.elapsed * 0.4);
    context.strokeStyle = '#7dd7ff';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, 0, DEPOT.radius + 12, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = '#7dd7ff';
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2;
      context.beginPath();
      context.arc(Math.cos(a) * (DEPOT.radius + 12), Math.sin(a) * (DEPOT.radius + 12), 4, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
    context.fillStyle = '#22365e';
    context.beginPath();
    context.arc(x, y, DEPOT.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#4a6ea8';
    context.fillRect(x - 8, y - 8, 16, 16);
    const blink = Math.sin(state.elapsed * 4) > 0;
    context.fillStyle = blink ? '#ffd76a' : '#7a5a1a';
    context.beginPath();
    context.arc(x, y - DEPOT.radius - 8, 4, 0, Math.PI * 2);
    context.fill();
    text(DEPOT.name, x, y - DEPOT.radius - 26, 17, PALETTE.text, 'center');
    const shipDistance = Math.hypot(state.ship.x - state.depot.x, state.ship.y - state.depot.y) - DEPOT.radius;
    if (shipDistance < SHIP.dockRange) text('DOCKED — hold E to refuel', x, y + DEPOT.radius + 24, 14, PALETTE.fuel, 'center');
  }

  function drawShip(state) {
    const ship = state.ship;
    const x = ship.x - camera.x;
    const y = ship.y - camera.y;
    // Exhaust particles first, then the hull.
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x - camera.x, p.y - camera.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    context.save();
    context.translate(x, y);
    context.rotate(ship.angle);
    if (ship.thrusting) {
      const flameLen = (26 + 10 * ship.flame) * (0.8 + 0.4 * Math.sin(state.elapsed * 31));
      const flame = context.createLinearGradient(-14, 0, -14 - flameLen, 0);
      flame.addColorStop(0, '#ffd76a');
      flame.addColorStop(0.5, '#ff9d5c');
      flame.addColorStop(1, 'rgba(229, 83, 75, 0)');
      context.fillStyle = flame;
      context.beginPath();
      context.moveTo(-12, -6);
      context.lineTo(-14 - flameLen, 0);
      context.lineTo(-12, 6);
      context.closePath();
      context.fill();
    }
    // Hull: a sleek survey dart with swept wings and a glass cockpit.
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(22, 0);
    context.lineTo(-6, -9);
    context.lineTo(-16, -16);
    context.lineTo(-12, -4);
    context.lineTo(-16, 0);
    context.lineTo(-12, 4);
    context.lineTo(-16, 16);
    context.lineTo(-6, 9);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.shipAccent;
    context.beginPath();
    context.moveTo(22, 0);
    context.lineTo(8, -4);
    context.lineTo(8, 4);
    context.closePath();
    context.fill();
    context.fillStyle = '#7dd7ff';
    context.beginPath();
    context.arc(6, 0, 4, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Waypoint: a pulsing diamond and a dotted course line.
    if (state.waypoint) {
      const wx = state.waypoint.x - camera.x;
      const wy = state.waypoint.y - camera.y;
      context.strokeStyle = PALETTE.waypoint;
      context.lineWidth = 1.5;
      context.setLineDash([4, 6]);
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(wx, wy);
      context.stroke();
      context.setLineDash([]);
      const pulse = 6 + 2 * Math.sin(state.elapsed * 5);
      context.save();
      context.translate(wx, wy);
      context.rotate(Math.PI / 4);
      context.strokeStyle = PALETTE.waypoint;
      context.lineWidth = 2;
      context.strokeRect(-pulse, -pulse, pulse * 2, pulse * 2);
      context.restore();
    }
    // Scan progress: an arc around the target plus a labelled bar.
    if (state.scan) {
      const site = state.scan.target;
      const sx = site.x - camera.x;
      const sy = site.y - camera.y;
      context.strokeStyle = PALETTE.scan;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(sx, sy, site.radius + 26, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
      context.stroke();
      const label = `SCANNING ${site.name.toUpperCase()} ${Math.floor(state.scan.progress * 100)}%`;
      const barWidth = 260;
      const barX = (FIELD.width - barWidth) / 2;
      const barY = 96;
      context.fillStyle = 'rgba(8, 14, 34, 0.8)';
      context.fillRect(barX - 10, barY - 8, barWidth + 20, 44);
      text(label, FIELD.width / 2, barY + 12, 16, PALETTE.scan, 'center');
      context.fillStyle = '#12333a';
      context.fillRect(barX, barY + 18, barWidth, 8);
      context.fillStyle = PALETTE.scan;
      context.fillRect(barX, barY + 18, barWidth * state.scan.progress, 8);
    }
  }

  function drawHud(state, screen) {
    // Top-left: fuel gauge.
    const fuel = state.ship.fuel;
    const fuelColor = fuel < 25 ? PALETTE.fuelLow : PALETTE.fuel;
    text('FUEL', 24, 20, 15, PALETTE.muted, 'left', 'top');
    context.fillStyle = '#12333a';
    context.fillRect(24, 42, 200, 14);
    context.fillStyle = fuelColor;
    context.fillRect(24, 42, 200 * (fuel / SHIP.fuelMax), 14);
    text(`${Math.ceil(fuel)}`, 232, 20, 20, fuelColor, 'left', 'top');
    if (state.docked) text('REFUELLING…', 24, 64, 14, PALETTE.fuel, 'left', 'top');
    // Top-centre: mission clock and score.
    text(formatClock(state.timeLeft), FIELD.width / 2, 34, 24, PALETTE.text, 'center', 'top');
    text(`SCORE ${state.score}`, FIELD.width / 2, 62, 16, PALETTE.gold, 'center', 'top');
    // Top-right: resource counts.
    let rx = FIELD.width - 24;
    for (let i = RESOURCE_KINDS.length - 1; i >= 0; i -= 1) {
      const kind = RESOURCE_KINDS[i];
      const label = `${RESOURCE_LABEL[kind]} ${state.resources[kind]}`;
      text(label, rx, 34, 20, RESOURCE_COLOR[kind], 'right', 'top');
      rx -= context.measureText(label).width + 26;
    }
    text(`SITES ${state.discoveries}/${7}`, FIELD.width - 24, 62, 15, PALETTE.muted, 'right', 'top');
    // Bottom-left: the mission log — what was found, newest first.
    const logWidth = 460;
    const logHeight = 30 + state.log.length * 22;
    const logY = FIELD.height - MINIMAP.margin - logHeight;
    context.fillStyle = 'rgba(8, 14, 34, 0.78)';
    context.fillRect(MINIMAP.margin, logY, logWidth, logHeight);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(MINIMAP.margin, logY, logWidth, logHeight);
    text('MISSION LOG', MINIMAP.margin + 12, logY + 20, 13, PALETTE.muted, 'left', 'top');
    for (let i = 0; i < state.log.length; i += 1) {
      text(state.log[i], MINIMAP.margin + 12, logY + 42 + i * 22, 14, i === 0 ? PALETTE.gold : PALETTE.text, 'left', 'top');
    }
    // Bottom-right: minimap of the whole sector.
    const mapX = FIELD.width - MINIMAP.margin - MINIMAP.width;
    const mapY = FIELD.height - MINIMAP.margin - MINIMAP.height;
    const scale = Math.min(MINIMAP.width / WORLD.width, MINIMAP.height / WORLD.height);
    context.fillStyle = 'rgba(8, 14, 34, 0.78)';
    context.fillRect(mapX, mapY, MINIMAP.width, MINIMAP.height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(mapX, mapY, MINIMAP.width, MINIMAP.height);
    text('SECTOR MAP', mapX + 8, mapY + 16, 12, PALETTE.muted, 'left', 'top');
    for (const site of state.sites) {
      if (site.hidden) continue;
      context.fillStyle = site.found ? PALETTE.gold : RESOURCE_COLOR[site.resource];
      context.beginPath();
      context.arc(mapX + site.x * scale, mapY + site.y * scale, site.found ? 3 : 4.5, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = '#7dd7ff';
    context.fillRect(mapX + state.depot.x * scale - 3, mapY + state.depot.y * scale - 3, 6, 6);
    // Viewport rectangle and the ship.
    context.strokeStyle = 'rgba(232, 240, 255, 0.6)';
    context.strokeRect(mapX + camera.x * scale, mapY + camera.y * scale, FIELD.width * scale, FIELD.height * scale);
    context.fillStyle = '#ffffff';
    context.save();
    context.translate(mapX + state.ship.x * scale, mapY + state.ship.y * scale);
    context.rotate(state.ship.angle);
    context.beginPath();
    context.moveTo(7, 0);
    context.lineTo(-5, -4);
    context.lineTo(-5, 4);
    context.closePath();
    context.fill();
    context.restore();
    // Bottom-centre hint, only while playing: the panels already explain the
    // title and recap screens, and a long hint would collide with a full log.
    if (screen === SCREEN_PLAY) {
      const target = state.scan === null ? null : state.scan.target;
      if (!target) {
        const near = state.sites.find((s) => !s.found && !s.hidden
          && Math.hypot(state.ship.x - s.x, state.ship.y - s.y) - s.radius < SCAN.pauseRange);
        if (near) text(`SCAN READY — hold SPACE to survey ${near.name}`, FIELD.width / 2, FIELD.height - 26, 15, PALETTE.scan, 'center', 'top');
        else text('WASD thrust · SPACE scan · E dock · Click to set course', 760, FIELD.height - 26, 14, PALETTE.muted, 'center', 'top');
      }
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = 150 + lines.length * PANEL.line + 58;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    text(title, FIELD.width / 2, y + 66, 46, accent || PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 118 + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 22, PALETTE.gold, 'center');
  }

  /** Paint one frame: the sector, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    lastState = state;
    updateCamera(state, screen);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackdrop(state);
    for (const site of state.sites) drawPlanet(state, site);
    drawDepot(state);
    drawShip(state);
    // The HUD stays up on every screen: fuel, resources, log and map are the survey.
    drawHud(state, screen);
    if (screen === SCREEN_TITLE) {
      drawPanel('STARFALL SURVEY', [
        'Pilot the survey ship Kestrel across the sector.',
        'Scan 7 sites — Helium-3, crystals and one ancient artefact.',
        'Fuel is life: every burn costs, Outpost Kestrel refills.',
        `Best survey score: ${best}`,
      ], 'Press SPACE or click to launch', PALETTE.gold);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The sector waits for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const title = state.overReason === OVER_COMPLETE ? 'SURVEY COMPLETE'
        : state.overReason === OVER_FUEL ? 'OUT OF FUEL' : 'TIME UP';
      const lines = [
        `Helium-3 collected: ${state.resources.helium}`,
        `Crystals collected: ${state.resources.crystal}`,
        `Artefacts recovered: ${state.resources.artifact}`,
        `Sites surveyed: ${state.discoveries} of 7`,
        `Final score: ${state.score}   ·   Best: ${best}`,
      ];
      drawPanel(title, lines, 'Press SPACE or click to fly again', PALETTE.gold);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, screenToWorld };
}
