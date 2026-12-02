// The crops: what they cost as seed, how long they take, how thirsty they are, what
// they sell for, and which seasons favour them. Nine crops, three seasons: the choice
// is always "what pays now" against "what this season rewards". Prices are in coins.

export const CROPS = [
  {
    id: 'lettuce', name: 'Lettuce', days: 2, water: 25, seedPrice: 2, sellPrice: 8,
    seasons: ['spring'], fruit: '#8fce62', leaf: '#5da244', shape: 'leafy',
  },
  {
    id: 'radish', name: 'Radish', days: 3, water: 30, seedPrice: 3, sellPrice: 11,
    seasons: ['spring'], fruit: '#d94f6a', leaf: '#4e9b3f', shape: 'root',
  },
  {
    id: 'pea', name: 'Peas', days: 3, water: 30, seedPrice: 3, sellPrice: 12,
    seasons: ['spring'], fruit: '#7cc24a', leaf: '#4e9b3f', shape: 'vine',
  },
  {
    id: 'carrot', name: 'Carrot', days: 4, water: 25, seedPrice: 4, sellPrice: 14,
    seasons: ['spring', 'summer', 'autumn'], fruit: '#e07840', leaf: '#5da244', shape: 'root',
  },
  {
    id: 'sunflower', name: 'Sunflower', days: 4, water: 30, seedPrice: 5, sellPrice: 18,
    seasons: ['summer'], fruit: '#f2c230', leaf: '#4e9b3f', shape: 'tall',
  },
  {
    id: 'strawberry', name: 'Strawberry', days: 5, water: 30, seedPrice: 6, sellPrice: 22,
    seasons: ['spring', 'summer'], fruit: '#e23a4e', leaf: '#3f8f3a', shape: 'bush',
  },
  {
    id: 'tomato', name: 'Tomato', days: 5, water: 35, seedPrice: 7, sellPrice: 26,
    seasons: ['summer'], fruit: '#e04a2f', leaf: '#3f8f3a', shape: 'bush',
  },
  {
    id: 'corn', name: 'Corn', days: 6, water: 40, seedPrice: 8, sellPrice: 30,
    seasons: ['summer'], fruit: '#f2d13c', leaf: '#4e9b3f', shape: 'tall',
  },
  {
    id: 'pumpkin', name: 'Pumpkin', days: 7, water: 35, seedPrice: 9, sellPrice: 40,
    seasons: ['autumn'], fruit: '#e07b28', leaf: '#4e9b3f', shape: 'mound',
  },
];

export function cropById(id) {
  return CROPS.find((crop) => crop.id === id) ?? null;
}

/** Growth stage 0..4 from days of progress: seed, sprout, growing, nearly there, ready. */
export function growthStage(crop, progress) {
  if (progress >= crop.days) return 4;
  if (progress >= crop.days * 0.75) return 3;
  if (progress >= crop.days * 0.5) return 2;
  if (progress > 0) return 1;
  return 0;
}

/** A crop is ready to pick once its progress reaches its full growing time. */
export function isReady(crop, progress) {
  return progress >= crop.days;
}

/** The season's star crop sells for double and earns a festival point per harvest. */
export const STAR_CROP = { spring: 'strawberry', summer: 'tomato', autumn: 'pumpkin' };

export function sellPriceOf(crop, season) {
  return crop.sellPrice * (STAR_CROP[season] === crop.id ? 2 : 1);
}
