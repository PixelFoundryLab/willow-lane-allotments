// The seed stall, the market basket and the tool shed: everything coins buy and sell.
// Seeds are bought by the packet and planted one plot at a time. Harvest goes into the
// basket; the market buys it by the crop. Compost turns one harvested crop into a feed
// that makes a planted crop grow faster and yield double. Two upgrades: a bigger can
// and a sprinkler that waters every bed a little each morning.

import { CAN_CAPACITY, START_COINS } from './config.js';
import { cropById, sellPriceOf } from './crops.js';

export const UPGRADES = [
  { id: 'bigCan', name: 'Big Watering Can', price: 60, note: 'Holds 6 waters per fill.' },
  { id: 'sprinkler', name: 'Sprinkler', price: 120, note: 'Every bed +20 moisture each morning.' },
];

export function createShop() {
  const state = {
    coins: START_COINS,
    seeds: { lettuce: 3, radish: 2, pea: 1, carrot: 2 },
    harvest: {},
    fertilizer: 0,
    upgrades: { bigCan: false, sprinkler: false },
  };

  function canCapacity() {
    return state.upgrades.bigCan ? CAN_CAPACITY * 2 : CAN_CAPACITY;
  }

  function buySeed(cropId) {
    const crop = cropById(cropId);
    if (crop === null || state.coins < crop.seedPrice) return false;
    state.coins -= crop.seedPrice;
    state.seeds[cropId] = (state.seeds[cropId] ?? 0) + 1;
    return true;
  }

  function takeSeed(cropId) {
    if ((state.seeds[cropId] ?? 0) <= 0) return false;
    state.seeds[cropId] -= 1;
    return true;
  }

  function addHarvest(cropId, count) {
    state.harvest[cropId] = (state.harvest[cropId] ?? 0) + count;
  }

  /** Sell part of the basket. Returns the coins earned, or 0 when there is nothing. */
  function sell(cropId, count, season) {
    const have = state.harvest[cropId] ?? 0;
    const sellCount = Math.min(have, count);
    if (sellCount <= 0) return 0;
    const crop = cropById(cropId);
    const earned = sellPriceOf(crop, season) * sellCount;
    state.harvest[cropId] -= sellCount;
    state.coins += earned;
    return earned;
  }

  /** Sell the whole basket at once. */
  function sellAll(season) {
    let earned = 0;
    for (const cropId of Object.keys(state.harvest)) {
      earned += sell(cropId, state.harvest[cropId], season);
    }
    return earned;
  }

  /** One harvested crop becomes one feed for a planted crop. */
  function compost(cropId) {
    if ((state.harvest[cropId] ?? 0) <= 0) return false;
    state.harvest[cropId] -= 1;
    state.fertilizer += 1;
    return true;
  }

  function buyUpgrade(upgradeId) {
    const upgrade = UPGRADES.find((item) => item.id === upgradeId);
    if (!upgrade || state.upgrades[upgradeId] || state.coins < upgrade.price) return false;
    state.coins -= upgrade.price;
    state.upgrades[upgradeId] = true;
    return true;
  }

  /** How many crops the basket holds in total. */
  function basketCount() {
    return Object.values(state.harvest).reduce((sum, count) => sum + count, 0);
  }

  /** How many seed packets the keeper holds in total. */
  function seedCount() {
    return Object.values(state.seeds).reduce((sum, count) => sum + count, 0);
  }

  return { state, canCapacity, buySeed, takeSeed, addHarvest, sell, sellAll, compost, buyUpgrade, basketCount, seedCount };
}
