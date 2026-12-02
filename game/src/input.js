// Keyboard and pointer input. Clicks are queued with their logical coordinates (the
// game scales the canvas, so the page position is converted once, here) and taken once
// by the loop, so a click between two frames is never lost and never counted twice.
// Keys 1-5 pick a tool, Space ends the day, P pauses, M mutes.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_MUTE = 8;

const TOOL_KEYS = new Map([
  ['Digit1', 0], ['Digit2', 1], ['Digit3', 2], ['Digit4', 3], ['Digit5', 4],
]);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const END_DAY = new Set(['KeyE']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas, toLogical) {
  let actions = 0;
  const clicks = [];
  let toolKey = -1;

  window.addEventListener('keydown', (event) => {
    if (TOOL_KEYS.has(event.code)) {
      toolKey = TOOL_KEYS.get(event.code);
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (END_DAY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_END_DAY;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    clicks.push(toLogical(event.clientX - rect.left, event.clientY - rect.top));
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The tool key pressed since the last call (0-4), or -1. */
    takeToolKey() {
      const taken = toolKey;
      toolKey = -1;
      return taken;
    },
    /** The clicks since the last call, as {x, y} in logical coordinates. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
