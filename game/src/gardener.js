// The gardener: where they stand, where they are walking, what tool is in hand and
// how much water the can still holds. The gardener walks to a plot before working it,
// so every job is a short walk across the garden — the route you plan each day.
// Clicking the water butt refills the can for free.

import { CAN_WATER } from './config.js';
import { plotCentre } from './config.js';

export const TOOL_SEED = 'seed';
export const TOOL_WATER = 'water';
export const TOOL_HARVEST = 'harvest';
export const TOOL_CLEAR = 'clear';
export const TOOL_FEED = 'feed';

export const TOOLS = [
  { id: TOOL_SEED, name: 'Plant', key: '1' },
  { id: TOOL_WATER, name: 'Water', key: '2' },
  { id: TOOL_HARVEST, name: 'Harvest', key: '3' },
  { id: TOOL_FEED, name: 'Feed', key: '4' },
  { id: TOOL_CLEAR, name: 'Clear', key: '5' },
];

const WALK_SPEED = 520;

export function createGardener(canCapacity) {
  const state = {
    x: 640, y: 640, targetX: 640, targetY: 640, walking: false,
    tool: TOOL_WATER, selectedCrop: 'lettuce', canLeft: canCapacity,
    working: null, workT: 0,
  };

  /** Walk toward a plot; the work starts on arrival. */
  function walkToPlot(bed, col) {
    const centre = plotCentre(bed, col);
    state.targetX = centre.x;
    state.targetY = centre.y;
    state.walking = true;
  }

  /** Walk to the water butt to refill. */
  function walkToButt(x, y) {
    state.targetX = x;
    state.targetY = y;
    state.walking = true;
  }

  function refill(canCapacityValue) {
    state.canLeft = canCapacityValue;
  }

  /** One step of walking. Returns true on the step the gardener arrives. */
  function step(dt) {
    if (!state.walking) return false;
    const dx = state.targetX - state.x;
    const dy = state.targetY - state.y;
    const distance = Math.hypot(dx, dy);
    const move = WALK_SPEED * dt;
    if (distance <= move) {
      state.x = state.targetX;
      state.y = state.targetY;
      state.walking = false;
      return true;
    }
    state.x += (dx / distance) * move;
    state.y += (dy / distance) * move;
    return false;
  }

  /** Begin the working pose on a plot (can tipped, droplets): lasts 0.45 s. */
  function startWork(kind, bed, col) {
    state.working = { kind, bed, col };
    state.workT = 0.45;
  }

  function stepWork(dt) {
    if (state.working === null) return;
    state.workT -= dt;
    if (state.workT <= 0) state.working = null;
  }

  /** A watering spends one fill of the can. */
  function spendWater() {
    if (state.canLeft <= 0) return false;
    state.canLeft -= 1;
    return true;
  }

  return { state, walkToPlot, walkToButt, refill, step, startWork, stepWork, spendWater, CAN_WATER };
}
