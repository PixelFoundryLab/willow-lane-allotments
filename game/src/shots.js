// The screenshot scenes behind ?shot=spring|summer|autumn|market. Each one plays the
// real rules forward from a fresh game for a fixed number of days, steered by a simple
// autopilot — harvest what is ready, fill what the neighbours ask for, plant the
// season's best crop, water what is thirsty, sell the surplus — so the frame is what
// a short game really looks like, and the same seed always gives the same frame.
// Every shot is a climax state: beds full at mixed stages, the can in hand, the seed
// stall, the basket and the requests all visible. No title screen, no empty beds.

import { CROPS, STAR_CROP, cropById, isReady } from './crops.js';
import { TOOL_WATER } from './gardener.js';
import { plotCentre } from './config.js';

const TARGET_DAY = { spring: 4, summer: 10, autumn: 19, market: 14 };

/** The best crop to plant now: the season's star first, else the best value per day.
 *  When coins are short, the cheapest fast crop wins instead — coin flow first. */
function chooseCrop(game) {
  const season = game.season();
  if (game.shop.state.coins < 15) {
    let cheapest = null;
    for (const crop of CROPS) {
      if (!crop.seasons.includes(season.id)) continue;
      if (game.shop.state.coins < crop.seedPrice) continue;
      if (cheapest === null || crop.seedPrice < cheapest.seedPrice) cheapest = crop;
    }
    return cheapest;
  }
  const star = cropById(STAR_CROP[season.id]);
  if (star !== null && game.shop.state.coins >= star.seedPrice) return star;
  let best = null;
  let bestValue = 0;
  for (const crop of CROPS) {
    if (!crop.seasons.includes(season.id)) continue;
    if (game.shop.state.coins < crop.seedPrice) continue;
    const value = crop.sellPrice / crop.days;
    if (value > bestValue) {
      bestValue = value;
      best = crop;
    }
  }
  return best;
}

function harvestAllReady(game) {
  for (let bed = 0; bed < 4; bed += 1) {
    for (let col = 0; col < 4; col += 1) {
      game.tryHarvest(bed, col);
    }
  }
}

function clearWilted(game) {
  for (let bed = 0; bed < 4; bed += 1) {
    for (let col = 0; col < 4; col += 1) {
      game.tryClear(bed, col);
    }
  }
}

function plantEmpty(game) {
  for (let bed = 0; bed < 4; bed += 1) {
    for (let col = 0; col < 4; col += 1) {
      const plot = game.garden.plotAt(bed, col);
      if (plot.cropId !== null || plot.wilted) continue;
      const crop = chooseCrop(game);
      if (crop === null) return;
      if ((game.shop.state.seeds[crop.id] ?? 0) <= 0 && !game.shop.buySeed(crop.id)) continue;
      game.gardener.state.selectedCrop = crop.id;
      game.tryPlant(bed, col);
    }
  }
}

function waterThirsty(game) {
  const thirsty = [];
  for (let bed = 0; bed < 4; bed += 1) {
    for (let col = 0; col < 4; col += 1) {
      const plot = game.garden.plotAt(bed, col);
      if (plot.cropId === null || plot.wilted) continue;
      const crop = cropById(plot.cropId);
      if (plot.moisture < crop.water) thirsty.push({ bed, col, moisture: plot.moisture });
    }
  }
  thirsty.sort((a, b) => a.moisture - b.moisture);
  for (const plot of thirsty) {
    if (game.gardener.state.canLeft <= 0) game.refillCan();
    game.tryWater(plot.bed, plot.col);
  }
}

function feedOne(game) {
  if (game.shop.state.fertilizer <= 0) return;
  for (let bed = 0; bed < 4; bed += 1) {
    for (let col = 0; col < 4; col += 1) {
      const plot = game.garden.plotAt(bed, col);
      if (plot.cropId !== null && !plot.wilted && !plot.fertilized) {
        game.tryFeed(bed, col);
        return;
      }
    }
  }
}

function fillRequests(game) {
  for (const request of [...game.requests.state.requests]) {
    game.fulfillRequest(request.id);
  }
}

/** Sell the surplus, keeping two of each crop for tomorrow's requests. */
function sellSurplus(game) {
  for (const cropId of Object.keys(game.shop.state.harvest)) {
    const keep = 2;
    const have = game.shop.state.harvest[cropId] ?? 0;
    if (have > keep) game.shop.sell(cropId, have - keep, game.season().id);
  }
}

function buyUpgrades(game) {
  if (game.shop.state.coins >= 170) game.buyUpgrade('sprinkler');
  if (game.shop.state.coins >= 90) game.buyUpgrade('bigCan');
}

/** One whole day of sensible play, then night falls. */
function playFullDay(game) {
  clearWilted(game);
  harvestAllReady(game);
  fillRequests(game);
  plantEmpty(game);
  waterThirsty(game);
  feedOne(game);
  if (game.shop.basketCount() >= 3) game.compost();
  sellSurplus(game);
  buyUpgrades(game);
  game.endDay();
}

/** The gardener, mid-watering at a plot, can tipped and droplets falling. */
function poseWatering(game, bed, col) {
  const centre = plotCentre(bed, col);
  game.gardener.state.x = centre.x;
  game.gardener.state.y = centre.y;
  game.gardener.state.walking = false;
  game.gardener.state.tool = TOOL_WATER;
  game.gardener.state.working = { kind: TOOL_WATER, bed, col };
}

/** A plot holding a growing crop, for the gardener to stand at. */
function findGrowingPlot(game) {
  for (let bed = 0; bed < 4; bed += 1) {
    for (let col = 0; col < 4; col += 1) {
      const plot = game.garden.plotAt(bed, col);
      if (plot.cropId !== null && !plot.wilted) return { bed, col };
    }
  }
  return { bed: 0, col: 0 };
}

/** A plot holding a ready crop, left unpicked for the frame. */
function findReadyPlot(game) {
  for (let bed = 0; bed < 4; bed += 1) {
    for (let col = 0; col < 4; col += 1) {
      const plot = game.garden.plotAt(bed, col);
      if (plot.cropId !== null && !plot.wilted && isReady(cropById(plot.cropId), plot.progress)) {
        return { bed, col };
      }
    }
  }
  return findGrowingPlot(game);
}

/**
 * Set `game` to the named scene and return the screen to draw. The market scene
 * stages the richest day: both tool-shed upgrades owned, a full seed stall and a
 * full basket, the gardener refilling the can at the butt.
 */
export function stageShot(name, game) {
  const target = TARGET_DAY[name] ?? 3;
  while (game.day < target) playFullDay(game);
  if (name === 'market') {
    // Stock every seed, buy both upgrades, keep the basket full for the frame.
    for (const crop of CROPS) {
      while ((game.shop.state.seeds[crop.id] ?? 0) < 2 && game.shop.state.coins >= crop.seedPrice) {
        game.shop.buySeed(crop.id);
      }
    }
    game.buyUpgrade('bigCan');
    game.buyUpgrade('sprinkler');
    game.refillCan();
    const at = findGrowingPlot(game);
    poseWatering(game, at.bed, at.col);
    return { screen: 'play' };
  }
  // A partial day: harvest most, plant a little, water, and pose mid-watering.
  // Requests are left open and nothing is sold, so the basket stays full for the frame.
  clearWilted(game);
  harvestAllReady(game);
  plantEmpty(game);
  waterThirsty(game);
  const at = name === 'summer' || name === 'autumn' ? findReadyPlot(game) : findGrowingPlot(game);
  poseWatering(game, at.bed, at.col);
  return { screen: 'play' };
}
