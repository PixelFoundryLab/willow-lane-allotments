// The season calendar and the weather. Three seasons of seven days: spring, summer,
// autumn, and the Harvest Festival on the evening of day 21. Weather is rolled each
// morning; rain waters every bed for free, a heatwave dries them faster. Soil moisture
// and the season are what carry from one day to the next.

import { DAYS_PER_SEASON, TOTAL_DAYS } from './config.js';
import { STAR_CROP } from './crops.js';

export const SEASONS = [
  { id: 'spring', name: 'Spring', color: '#7cc24a', dryRate: 14, rainChance: 0.3 },
  { id: 'summer', name: 'Summer', color: '#e9b949', dryRate: 20, rainChance: 0.15 },
  { id: 'autumn', name: 'Autumn', color: '#d96a2b', dryRate: 15, rainChance: 0.25 },
];

/** Which season a day (1..21) falls in. */
export function seasonOf(day) {
  const index = Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
  return SEASONS[index];
}

/** How much moisture a bed loses overnight in this season. */
export function dryRateOf(season) {
  return season.dryRate;
}

/** The star crop of the day's season: double price, one festival point per harvest. */
export function starCropOf(day) {
  return STAR_CROP[seasonOf(day).id];
}

/** Roll the day's weather from the seeded random: rain, cloud or sun. */
export function rollWeather(day, random) {
  const season = seasonOf(day);
  const roll = random();
  if (roll < season.rainChance) return 'rain';
  if (roll < season.rainChance + 0.25) return 'cloud';
  return 'sun';
}

export const WEATHER = {
  sun: { label: 'Sunny', note: 'Beds dry fast — water early.' },
  cloud: { label: 'Cloudy', note: 'A mild day for planting.' },
  rain: { label: 'Rain', note: 'Rain waters every bed +40.' },
};

/** Rain soaks every bed; a heatwave (summer sun) dries them extra. */
export function weatherMoistureDelta(weather, season) {
  if (weather === 'rain') return 40;
  if (weather === 'sun' && season.id === 'summer') return -8;
  return 0;
}

/** True once the last day's evening has come: time for the festival. */
export function isFestivalDay(day) {
  return day >= TOTAL_DAYS;
}
