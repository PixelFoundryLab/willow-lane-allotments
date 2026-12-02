// Soil moisture: the number every planting decision turns on. A plot's moisture is
// 0..100. Watering adds to it, each night dries it, rain soaks it. A crop grows only
// while the soil is wetter than the crop's thirst; two dry days in a row wilt it.

export const MOISTURE_MAX = 100;
/** Below this a crop stalls instead of growing. */
export const MOISTURE_PARCHED = 10;

export function clampMoisture(value) {
  return Math.max(0, Math.min(MOISTURE_MAX, value));
}

/** One watering from the can. Returns how much moisture the plot actually gained. */
export function waterPlot(plot, amount) {
  const before = plot.moisture;
  plot.moisture = clampMoisture(plot.moisture + amount);
  return plot.moisture - before;
}

/** Overnight drying, plus the weather's delta (rain, heatwave). */
export function dryPlot(plot, dryRate, weatherDelta) {
  plot.moisture = clampMoisture(plot.moisture - dryRate + weatherDelta);
}

/** A crop drinks only when the soil is wetter than its thirst. */
export function canGrow(plot, crop) {
  return plot.moisture >= crop.water;
}

/** A plot counts as dry when nothing in it can drink. */
export function isDry(plot) {
  return plot.moisture < MOISTURE_PARCHED;
}
