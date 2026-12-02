// The garden itself: four beds of four plots, and everything that happens in them.
// A plot holds one crop (or nothing), its growth in days, its soil moisture, whether
// it was fed with compost, and how many dry days it has suffered. Nothing here draws
// or listens to input: step it, read the state, and let the renderer paint it.

import { cropById, isReady } from './crops.js';
import { canGrow, dryPlot, isDry, waterPlot } from './soil.js';
import { dryRateOf, seasonOf } from './seasons.js';

export const BEDS = 4;
export const PLOTS_PER_BED = 4;

export function createGarden() {
  const plots = [];
  for (let bed = 0; bed < BEDS; bed += 1) {
    for (let col = 0; col < PLOTS_PER_BED; col += 1) {
      plots.push({
        bed, col, cropId: null, progress: 0, moisture: 70,
        fertilized: false, dryDays: 0, wilted: false,
      });
    }
  }
  const state = { plots };

  function plotAt(bed, col) {
    return state.plots[bed * PLOTS_PER_BED + col];
  }

  function plant(plot, cropId) {
    if (plot.cropId !== null || plot.wilted) return false;
    plot.cropId = cropId;
    plot.progress = 0;
    plot.dryDays = 0;
    plot.fertilized = false;
    return true;
  }

  function water(plot, amount) {
    if (plot.cropId === null && !plot.wilted) return 0;
    return waterPlot(plot, amount);
  }

  /** Pick a ready crop. Returns how many came off the plot (0 when not ready). */
  function harvest(plot) {
    if (plot.cropId === null || plot.wilted) return 0;
    const crop = cropById(plot.cropId);
    if (!isReady(crop, plot.progress)) return 0;
    const yieldCount = plot.fertilized ? 2 : 1;
    plot.cropId = null;
    plot.progress = 0;
    plot.fertilized = false;
    plot.dryDays = 0;
    return yieldCount;
  }

  /** Clear a wilted crop so the plot can be planted again. */
  function clear(plot) {
    if (!plot.wilted) return false;
    plot.wilted = false;
    plot.cropId = null;
    plot.progress = 0;
    plot.dryDays = 0;
    return true;
  }

  /** Feed a planted crop with compost: it grows half as fast again and yields double. */
  function fertilize(plot) {
    if (plot.cropId === null || plot.wilted || plot.fertilized) return false;
    plot.fertilized = true;
    return true;
  }

  /**
   * Night falls: every planted crop grows when its soil is wet enough, stalls when it
   * is parched, and wilts after two dry days; every bed dries a little. Returns what
   * the night did, for the morning summary: how many crops grew, how many wilted.
   * (Morning weather — rain, heatwave — is applied by the day's start, not here.)
   */
  function endDay(day) {
    const season = seasonOf(day);
    let grew = 0;
    let wilted = 0;
    for (const plot of state.plots) {
      if (plot.cropId === null) {
        dryPlot(plot, dryRateOf(season), 0);
        continue;
      }
      if (plot.wilted) continue;
      const crop = cropById(plot.cropId);
      if (canGrow(plot, crop)) {
        plot.progress += plot.fertilized ? 1.5 : 1;
        plot.dryDays = 0;
        grew += 1;
      } else if (isDry(plot)) {
        plot.dryDays += 1;
        if (plot.dryDays >= 2) {
          plot.wilted = true;
          wilted += 1;
        }
      }
      dryPlot(plot, dryRateOf(season), 0);
    }
    return { grew, wilted };
  }

  /** How many plots hold a ready crop right now. */
  function readyCount() {
    let count = 0;
    for (const plot of state.plots) {
      if (plot.cropId !== null && !plot.wilted && isReady(cropById(plot.cropId), plot.progress)) count += 1;
    }
    return count;
  }

  return { state, plotAt, plant, water, harvest, clear, fertilize, endDay, readyCount };
}
