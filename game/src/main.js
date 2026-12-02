// Boot and the one loop: input is read every frame, the gardener walks in fixed 1/60 s
// steps, and the renderer paints what is there. The game moves between five screens:
// title, play, paused, day summary and the festival results. Clicks queue a job — walk
// to the plot, then work it — so every job is a short walk across the garden.
//
// ?seed=N fixes the weather and the neighbours. ?shot=spring|summer|autumn|market
// (with &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, ENERGY_PER_DAY, LAYOUT, STEP, TOTAL_DAYS, plotRect } from './config.js';
import { createRandom } from './random.js';
import { cropById, isReady, STAR_CROP } from './crops.js';
import { createGarden } from './garden.js';
import { createRequestBoard } from './requests.js';
import { createShop } from './shop.js';
import { createGardener, TOOL_CLEAR, TOOL_FEED, TOOL_HARVEST, TOOL_SEED, TOOL_WATER, TOOLS } from './gardener.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SUMMARY, SCREEN_TITLE, basketButtonRects, requestRect, seedPacketRect, toolRect, upgradeRect } from './render.js';
import { rollWeather, seasonOf, WEATHER } from './seasons.js';
import { stageShot } from './shots.js';
import { CROPS } from './crops.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');

/** One whole game: garden, shop, requests, gardener, day and weather. */
export function createGame(random) {
  const garden = createGarden();
  const shop = createShop();
  const requests = createRequestBoard(random);
  const gardener = createGardener(shop.canCapacity());
  const audio = createAudio();
  const game = {
    day: 1, weather: 'sun', weatherLabel: 'Sunny',
    energy: ENERGY_PER_DAY, festivalPoints: 0,
    garden, shop, requests, gardener, audio,
    summary: null, over: false,
  };

  function season() {
    return seasonOf(game.day);
  }

  /** Roll the morning: weather, requests, energy, and the sprinkler's round. */
  function newDay() {
    game.weather = rollWeather(game.day, random);
    game.weatherLabel = WEATHER[game.weather].label;
    requests.newDay(game.day);
    game.energy = ENERGY_PER_DAY;
    if (game.weather === 'rain') {
      for (const plot of garden.state.plots) plot.moisture = Math.min(100, plot.moisture + 40);
    } else if (game.weather === 'sun' && season().id === 'summer') {
      for (const plot of garden.state.plots) plot.moisture = Math.max(0, plot.moisture - 8);
    }
    if (shop.state.upgrades.sprinkler) {
      for (const plot of garden.state.plots) plot.moisture = Math.min(100, plot.moisture + 20);
    }
  }

  function spendEnergy() {
    if (game.energy <= 0) return false;
    game.energy -= 1;
    return true;
  }

  function tryPlant(bed, col) {
    const plot = garden.plotAt(bed, col);
    const crop = cropById(gardener.state.selectedCrop);
    if (plot.cropId !== null || plot.wilted || crop === null) return false;
    if (!shop.takeSeed(crop.id)) return false;
    if (!spendEnergy()) {
      shop.state.seeds[crop.id] = (shop.state.seeds[crop.id] ?? 0) + 1;
      return false;
    }
    garden.plant(plot, crop.id);
    gardener.startWork(TOOL_SEED, bed, col);
    audio.plant();
    return true;
  }

  function tryWater(bed, col) {
    const plot = garden.plotAt(bed, col);
    if (plot.cropId === null) return false;
    if (!gardener.spendWater()) return false;
    if (!spendEnergy()) {
      gardener.state.canLeft += 1;
      return false;
    }
    garden.water(plot, gardener.CAN_WATER);
    gardener.startWork(TOOL_WATER, bed, col);
    audio.water();
    return true;
  }

  function tryHarvest(bed, col) {
    const plot = garden.plotAt(bed, col);
    if (plot.cropId === null || plot.wilted) return false;
    const crop = cropById(plot.cropId);
    if (!isReady(crop, plot.progress)) return false;
    if (!spendEnergy()) return false;
    const count = garden.harvest(plot);
    shop.addHarvest(crop.id, count);
    if (crop.id === STAR_CROP[season().id]) game.festivalPoints += count;
    gardener.startWork(TOOL_HARVEST, bed, col);
    audio.harvest();
    return true;
  }

  function tryFeed(bed, col) {
    const plot = garden.plotAt(bed, col);
    if (plot.cropId === null || plot.wilted || plot.fertilized) return false;
    if (shop.state.fertilizer <= 0) return false;
    if (!spendEnergy()) return false;
    shop.state.fertilizer -= 1;
    garden.fertilize(plot);
    gardener.startWork(TOOL_FEED, bed, col);
    audio.plant();
    return true;
  }

  function tryClear(bed, col) {
    const plot = garden.plotAt(bed, col);
    if (!plot.wilted) return false;
    if (!spendEnergy()) return false;
    garden.clear(plot);
    gardener.startWork(TOOL_CLEAR, bed, col);
    audio.plant();
    return true;
  }

  function refillCan() {
    gardener.refill(shop.canCapacity());
  }

  /** Sell the basket, give a request its harvest, or buy an upgrade. */
  function sellAll() {
    const earned = shop.sellAll(season().id);
    if (earned > 0) audio.coin();
    return earned;
  }

  function fulfillRequest(requestId) {
    const reward = requests.fulfill(requestId, shop.state.harvest);
    if (reward === null) return null;
    shop.state.coins += reward.coins;
    game.festivalPoints += reward.points;
    audio.coin();
    return reward;
  }

  function buyUpgrade(upgradeId) {
    const bought = shop.buyUpgrade(upgradeId);
    if (bought) audio.coin();
    return bought;
  }

  function compost() {
    let bestId = null;
    let bestCount = 0;
    for (const [id, count] of Object.entries(shop.state.harvest)) {
      if (count > bestCount) {
        bestCount = count;
        bestId = id;
      }
    }
    if (bestId === null) return false;
    return shop.compost(bestId);
  }

  /**
   * Night falls: crops grow or wilt, the day ticks on, and a summary is written. On
   * the last day the festival results are written instead.
   */
  function endDay() {
    const result = garden.endDay(game.day);
    const expired = requests.state.requests.length;
    const lines = [];
    if (result.grew > 0) lines.push(`${result.grew} crop${result.grew === 1 ? '' : 's'} grew overnight.`);
    if (result.wilted > 0) lines.push(`${result.wilted} crop${result.wilted === 1 ? '' : 's'} wilted — clear the plot to replant.`);
    if (expired > 0) lines.push(`${expired} neighbour request${expired === 1 ? '' : 's'} went unanswered.`);
    if (lines.length === 0) lines.push('A quiet night in the allotments.');
    if (game.day >= TOTAL_DAYS) {
      game.over = true;
      const points = game.festivalPoints;
      const grade = points >= 25 ? 'Golden Trowel' : points >= 18 ? 'Silver Trowel' : points >= 10 ? 'Bronze Trowel' : 'Sprouting Keeper';
      game.summary = {
        day: game.day,
        lines: [
          `Coins earned: ${shop.state.coins} · Festival points: ${points}`,
          `Grade: ${grade}`,
          points >= 18 ? 'The festival table groans under your harvest.' : 'The neighbours still had a fine feast.',
        ],
      };
      audio.dayEnd();
      return game.summary;
    }
    game.day += 1;
    newDay();
    game.summary = { day: game.day - 1, lines };
    audio.dayEnd();
    return game.summary;
  }

  newDay();
  Object.assign(game, {
    season, newDay, spendEnergy, tryPlant, tryWater, tryHarvest, tryFeed, tryClear,
    refillCan, sellAll, fulfillRequest, buyUpgrade, compost, endDay,
  });
  return game;
}

const game = createGame(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game, SCREEN_PLAY, null, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
  return scene;
}

function runGame() {
  const input = createInput(canvas, (px, py) => {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const ox = (rect.width - 1280 * scale) / 2;
    const oy = (rect.height - 720 * scale) / 2;
    return { x: (px - ox) / scale, y: (py - oy) / scale };
  });
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  /** The queued job: walk to a plot (or the butt), then do the work on arrival. */
  let job = null;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    screen = SCREEN_PLAY;
    announce('Planting day one. Pick a seed packet, then a plot.');
  }

  function finishGame() {
    screen = SCREEN_OVER;
    if (game.festivalPoints > best) {
      best = game.festivalPoints;
      saveBest(best);
    }
    announce(`The Harvest Festival. ${game.festivalPoints} festival points.`);
  }

  function queueJob(kind, bed, col) {
    job = { kind, bed, col };
    game.gardener.walkToPlot(bed, col);
  }

  function doJob() {
    if (job === null) return;
    const { kind, bed, col } = job;
    job = null;
    let done = false;
    if (kind === TOOL_SEED) done = game.tryPlant(bed, col);
    else if (kind === TOOL_WATER) done = game.tryWater(bed, col);
    else if (kind === TOOL_HARVEST) done = game.tryHarvest(bed, col);
    else if (kind === TOOL_FEED) done = game.tryFeed(bed, col);
    else if (kind === TOOL_CLEAR) done = game.tryClear(bed, col);
    if (!done) {
      game.audio.error();
      if (game.energy <= 0) announce('Out of energy — end the day to rest.');
      else if (kind === TOOL_WATER && game.gardener.state.canLeft <= 0) announce('The can is empty — click the water butt to refill.');
      else announce('Nothing to do there.');
    }
  }

  function pointIn(rect, point) {
    return point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height;
  }

  function handleClick(point) {
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (screen === SCREEN_TITLE) startGame();
      else window.location.search = `?seed=${Math.floor(Math.random() * 4294967296)}`;
      return;
    }
    if (screen === SCREEN_SUMMARY) {
      screen = SCREEN_PLAY;
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    // Tool bar.
    for (let index = 0; index < TOOLS.length; index += 1) {
      if (pointIn(toolRect(index), point)) {
        game.gardener.state.tool = TOOLS[index].id;
        return;
      }
    }
    // Water butt: refill the can.
    if (pointIn(LAYOUT.butt, point)) {
      game.gardener.walkToButt(LAYOUT.butt.x + LAYOUT.butt.width / 2, LAYOUT.butt.y + LAYOUT.butt.height + 8);
      job = { kind: 'refill', bed: -1, col: -1 };
      return;
    }
    // End the day.
    if (pointIn(LAYOUT.endDay, point)) {
      game.endDay();
      screen = game.over ? SCREEN_OVER : SCREEN_SUMMARY;
      if (game.over) finishGame();
      return;
    }
    // Seed packets.
    for (let index = 0; index < CROPS.length; index += 1) {
      if (pointIn(seedPacketRect(index), point)) {
        const crop = CROPS[index];
        // A packet you already hold just selects; an empty one buys first.
        if ((game.shop.state.seeds[crop.id] ?? 0) <= 0 && game.shop.buySeed(crop.id)) game.audio.coin();
        game.gardener.state.selectedCrop = crop.id;
        game.gardener.state.tool = TOOL_SEED;
        return;
      }
    }
    // Basket buttons.
    const basket = basketButtonRects();
    if (pointIn(basket.sellAll, point)) {
      const earned = game.sellAll();
      announce(earned > 0 ? `Sold the basket for ${earned} coins.` : 'The basket is empty.');
      return;
    }
    if (pointIn(basket.compost, point)) {
      if (game.compost()) announce('Composted into feed — use the Feed tool on a planted crop.');
      else announce('Nothing in the basket to compost.');
      return;
    }
    // Neighbour requests.
    const requests = game.requests.state.requests;
    for (let index = 0; index < requests.length; index += 1) {
      if (pointIn(requestRect(index), point)) {
        const reward = game.fulfillRequest(requests[index].id);
        announce(reward !== null ? `Delivered ${reward.count} ${cropById(reward.cropId).name} — +${reward.coins} coins, +${reward.points} festival.` : 'Not enough in the basket yet.');
        return;
      }
    }
    // Tool shed upgrades.
    for (let index = 0; index < 2; index += 1) {
      if (pointIn(upgradeRect(index), point)) {
        const upgrade = [{ id: 'bigCan' }, { id: 'sprinkler' }][index];
        if (game.buyUpgrade(upgrade.id)) {
          if (upgrade.id === 'bigCan') game.refillCan();
          announce('Upgrade bought.');
        } else announce('Not enough coins, or already owned.');
        return;
      }
    }
    // The beds: queue a walk-and-work job for the selected tool.
    for (let bed = 0; bed < 4; bed += 1) {
      for (let col = 0; col < 4; col += 1) {
        if (pointIn(plotRect(bed, col), point)) {
          const tool = game.gardener.state.tool;
          if (tool === TOOL_WATER && game.gardener.state.canLeft <= 0) {
            announce('The can is empty — click the water butt to refill.');
            return;
          }
          queueJob(tool, bed, col);
          return;
        }
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const toolKey = input.takeToolKey();
    if (toolKey >= 0 && toolKey < TOOLS.length) game.gardener.state.tool = TOOLS[toolKey].id;
    if (actions & ACTION_MUTE) game.audio.toggleMute();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      if (screen === SCREEN_TITLE) startGame();
      else window.location.search = `?seed=${Math.floor(Math.random() * 4294967296)}`;
      return;
    }
    if (actions & ACTION_CONFIRM && screen === SCREEN_SUMMARY) {
      screen = SCREEN_PLAY;
      return;
    }
    if (actions & ACTION_END_DAY && screen === SCREEN_PLAY) {
      game.endDay();
      screen = game.over ? SCREEN_OVER : SCREEN_SUMMARY;
      if (game.over) finishGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step(dt) {
    const arrived = game.gardener.step(dt);
    game.gardener.stepWork(dt);
    if (arrived && job !== null) {
      if (job.kind === 'refill') {
        game.refillCan();
        game.audio.water();
        job = null;
      } else doJob();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    for (const click of input.takeClicks()) handleClick(click);
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step(STEP);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(game, screen, game.summary, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Willow Lane Allotments. Press Space or click to start.');
  requestAnimationFrame(frame);
}

// A handle for play-testing: the live game state, read-only from outside.
window.__game = game;

if (shot) runShot(shot);
else runGame();
