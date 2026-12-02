// The neighbour request board: the people of Willow Lane ask for what they need, and
// pay coins and festival points for it. Two requests a day, each naming a crop and a
// count; they expire at night. Filling one is the fastest way to festival points, so
// the board is what turns "plant anything" into "plant this, now".

import { CROPS, cropById } from './crops.js';
import { seasonOf } from './seasons.js';

export const NEIGHBOURS = [
  { name: 'Mrs. Alden', note: 'for the church supper' },
  { name: 'Mr. Okafor', note: 'for his market stall' },
  { name: 'Priya', note: 'for the school kitchen' },
  { name: 'Old Tom', note: 'for Sunday roast' },
  { name: 'The Mill Cafe', note: 'for the lunch menu' },
];

/** Two fresh requests each morning, drawn from crops the season favours. */
export function createRequestBoard(random) {
  const state = { requests: [], nextId: 1 };

  function rollRequest(day) {
    const season = seasonOf(day);
    const inSeason = CROPS.filter((crop) => crop.seasons.includes(season.id));
    const crop = inSeason[Math.floor(random() * inSeason.length)];
    const neighbour = NEIGHBOURS[Math.floor(random() * NEIGHBOURS.length)];
    const count = 1 + Math.floor(random() * 2);
    return {
      id: state.nextId,
      neighbour: neighbour.name,
      note: neighbour.note,
      cropId: crop.id,
      count,
      rewardCoins: crop.sellPrice * count + 4,
      rewardPoints: count,
    };
  }

  function newDay(day) {
    state.requests = [rollRequest(day), rollRequest(day)];
    state.nextId += 2;
  }

  /** Hand over the harvest a request asks for. Returns the reward, or null. */
  function fulfill(requestId, harvest) {
    const index = state.requests.findIndex((request) => request.id === requestId);
    if (index === -1) return null;
    const request = state.requests[index];
    if ((harvest[request.cropId] ?? 0) < request.count) return null;
    harvest[request.cropId] -= request.count;
    state.requests.splice(index, 1);
    return { coins: request.rewardCoins, points: request.rewardPoints, cropId: request.cropId, count: request.count };
  }

  function cropName(request) {
    return cropById(request.cropId).name;
  }

  return { state, newDay, fulfill, cropName };
}
