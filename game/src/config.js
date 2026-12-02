// Every tuning number, colour and layout rect in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size. Willow Lane Allotments: four beds of four plots, a water butt,
// a right-hand panel (seeds, harvest basket, neighbour requests) and a tool bar.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A season lasts this many days; three seasons make one game. */
export const DAYS_PER_SEASON = 7;
export const TOTAL_DAYS = 21;

/** Energy is the day's planning budget: every plant, water, harvest or clear costs one. */
export const ENERGY_PER_DAY = 16;

/** The watering can: how many plots one fill waters, and how much moisture one watering adds. */
export const CAN_CAPACITY = 3;
export const CAN_WATER = 60;

/** Coins the keeper starts with, and what the seed stall opens with. */
export const START_COINS = 36;

/** A wilted crop is lost after this many dry days in a row. */
const WILT_AFTER_DRY_DAYS = 2;
export { WILT_AFTER_DRY_DAYS };

/** Layout: the beds, the water butt, the right panel and the tool bar. */
export const LAYOUT = {
  topBar: { x: 0, y: 0, width: 1280, height: 56 },
  beds: { x: 24, y: 76, plotW: 196, plotH: 104, gapX: 10, gapY: 14, cols: 4, rows: 4 },
  butt: { x: 24, y: 606, width: 128, height: 52 },
  toolbar: { x: 168, y: 600, width: 700, height: 58 },
  panel: { x: 884, y: 76, width: 372, height: 500 },
  endDay: { x: 884, y: 592, width: 372, height: 66 },
};

/** The rect of one plot, in logical coordinates. */
export function plotRect(bed, col) {
  const b = LAYOUT.beds;
  return {
    x: b.x + col * (b.plotW + b.gapX),
    y: b.y + bed * (b.plotH + b.gapY),
    width: b.plotW,
    height: b.plotH,
  };
}

/** Where the gardener stands to work a plot: its bottom-left corner, so the plant stays visible. */
export function plotCentre(bed, col) {
  const r = plotRect(bed, col);
  return { x: r.x + 34, y: r.y + r.height + 2 };
}

export const PALETTE = {
  backdrop: '#20301f',
  sky: '#a9d6e8',
  grass: '#79b657',
  grassDark: '#67a348',
  soil: '#7a5230',
  soilDark: '#5f3f24',
  soilDry: '#9a7a52',
  soilWet: '#5d3d22',
  furrow: '#4c3018',
  panel: '#fff8e7',
  panelEdge: '#d9c9a3',
  text: '#2e3d27',
  muted: '#6b7a5e',
  accent: '#d96a2b',
  gold: '#e9b949',
  water: '#3fa7d6',
  leaf: '#3f8f3a',
  leafLight: '#6fbf4a',
  stem: '#2f7a2e',
  danger: '#c0392b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best festival result is kept between visits (this browser only). */
export const BEST_KEY = 'willow-lane-allotments.best';
