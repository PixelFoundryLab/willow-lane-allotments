// Drawing only: the game's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred. All art is vector shapes drawn in
// code — soil, leaves, fruit, the gardener and the watering can — no emoji, no images.
// Plants are recognisable at every stage: a sprout, a young plant, a near-mature one
// and a ready one look different, and a ready plot wears a gold ring.

import { FIELD, FONT, LAYOUT, PALETTE, plotCentre, plotRect } from './config.js';
import { CROPS, cropById, growthStage } from './crops.js';
import { STAR_CROP } from './crops.js';
import { seasonOf } from './seasons.js';
import { UPGRADES } from './shop.js';
import { TOOL_CLEAR, TOOL_FEED, TOOL_HARVEST, TOOL_SEED, TOOL_WATER, TOOLS } from './gardener.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_SUMMARY = 'summary';
export const SCREEN_OVER = 'over';

/** Panel sections, in logical coordinates, so clicks land where the eye expects. */
export const PANEL_SECTIONS = {
  seeds: { x: 896, y: 134, cols: 3, cellW: 116, cellH: 46, gap: 6 },
  basket: { x: 896, y: 292, height: 74 },
  requests: { x: 896, y: 374, height: 118 },
  upgrades: { x: 896, y: 500, height: 78 },
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const coinsLabel = cachedLabel('Coins ');
  const energyLabel = cachedLabel('Energy ');
  const pointsLabel = cachedLabel('Festival ');
  const dayLabel = cachedLabel('Day ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function soilColor(moisture) {
    if (moisture < 25) return PALETTE.soilDry;
    if (moisture < 60) return PALETTE.soil;
    return PALETTE.soilWet;
  }

  /** One plant, drawn at (cx, baseY): stage 0 sprout .. 4 ready, per crop shape. */
  function drawPlant(crop, stage, wilted, cx, baseY, scale) {
    const s = scale;
    context.save();
    context.translate(cx, baseY);
    if (wilted) {
      context.strokeStyle = '#8a6a3b';
      context.lineWidth = 2.5 * s;
      context.beginPath();
      context.moveTo(0, 0);
      context.quadraticCurveTo(-8 * s, -10 * s, -14 * s, -4 * s);
      context.moveTo(0, 0);
      context.quadraticCurveTo(8 * s, -12 * s, 14 * s, -5 * s);
      context.stroke();
      context.fillStyle = '#a8842f';
      ellipse(context, -12 * s, -4 * s, 5 * s, 3 * s);
      ellipse(context, 12 * s, -5 * s, 5 * s, 3 * s);
      context.restore();
      return;
    }
    const size = stage === 0 ? 0.35 : stage === 1 ? 0.55 : stage === 2 ? 0.75 : stage === 3 ? 0.9 : 1;
    context.scale(size, size);
    const leaf = crop.leaf;
    const fruit = crop.fruit;
    if (crop.shape === 'leafy') {
      context.fillStyle = leaf;
      ellipse(context, -10 * s, -8 * s, 12 * s, 8 * s);
      ellipse(context, 10 * s, -8 * s, 12 * s, 8 * s);
      context.fillStyle = '#a5d977';
      ellipse(context, 0, -12 * s, 12 * s, 9 * s);
      if (stage >= 3) {
        context.fillStyle = fruit;
        ellipse(context, 0, -16 * s, 6 * s, 5 * s);
      }
    } else if (crop.shape === 'root') {
      context.strokeStyle = leaf;
      context.lineWidth = 3 * s;
      context.beginPath();
      context.moveTo(0, -2 * s);
      context.quadraticCurveTo(-10 * s, -16 * s, -14 * s, -22 * s);
      context.moveTo(0, -2 * s);
      context.quadraticCurveTo(0, -18 * s, 0, -26 * s);
      context.moveTo(0, -2 * s);
      context.quadraticCurveTo(10 * s, -16 * s, 14 * s, -22 * s);
      context.stroke();
      if (stage >= 2) {
        context.fillStyle = fruit;
        context.beginPath();
        context.moveTo(-8 * s, -4 * s);
        context.lineTo(8 * s, -4 * s);
        context.lineTo(0, 10 * s);
        context.closePath();
        context.fill();
        context.fillStyle = 'rgba(255,255,255,0.35)';
        ellipse(context, -3 * s, 0, 2 * s, 4 * s);
      }
    } else if (crop.shape === 'vine') {
      context.strokeStyle = '#2f7a2e';
      context.lineWidth = 3 * s;
      context.beginPath();
      context.moveTo(0, 0);
      context.quadraticCurveTo(-6 * s, -18 * s, 4 * s, -34 * s);
      context.stroke();
      context.fillStyle = leaf;
      ellipse(context, -8 * s, -14 * s, 8 * s, 4 * s);
      ellipse(context, 8 * s, -26 * s, 8 * s, 4 * s);
      if (stage >= 2) {
        context.fillStyle = fruit;
        roundRect(context, -8 * s, -30 * s, 7 * s, 14 * s, 3 * s);
        context.fill();
        roundRect(context, 3 * s, -22 * s, 7 * s, 14 * s, 3 * s);
        context.fill();
      }
      if (stage >= 3) {
        roundRect(context, -2 * s, -40 * s, 7 * s, 14 * s, 3 * s);
        context.fill();
      }
    } else if (crop.shape === 'bush') {
      context.fillStyle = leaf;
      ellipse(context, -12 * s, -10 * s, 14 * s, 10 * s);
      ellipse(context, 12 * s, -10 * s, 14 * s, 10 * s);
      ellipse(context, 0, -16 * s, 15 * s, 11 * s);
      context.fillStyle = '#5da244';
      ellipse(context, 0, -8 * s, 10 * s, 6 * s);
      if (stage >= 2) {
        context.fillStyle = fruit;
        const fruits = stage >= 4 ? 5 : stage === 3 ? 3 : 1;
        const spots = [[-10, -14], [8, -18], [0, -8], [-4, -22], [12, -8]];
        for (let i = 0; i < fruits; i += 1) {
          ellipse(context, spots[i][0] * s, spots[i][1] * s, 4.5 * s, 4.5 * s);
        }
      }
    } else if (crop.shape === 'tall') {
      context.strokeStyle = '#2f7a2e';
      context.lineWidth = 4 * s;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(0, -40 * s);
      context.stroke();
      context.fillStyle = leaf;
      ellipse(context, -10 * s, -18 * s, 11 * s, 4 * s);
      ellipse(context, 10 * s, -28 * s, 11 * s, 4 * s);
      if (crop.id === 'sunflower') {
        context.fillStyle = fruit;
        for (let p = 0; p < 8; p += 1) {
          const a = (p / 8) * Math.PI * 2;
          ellipse(context, Math.cos(a) * 11 * s, -44 * s + Math.sin(a) * 11 * s, 5 * s, 3 * s);
        }
        context.fillStyle = '#6b4423';
        ellipse(context, 0, -44 * s, 8 * s, 8 * s);
      } else {
        context.fillStyle = fruit;
        roundRect(context, -6 * s, -38 * s, 12 * s, 20 * s, 5 * s);
        context.fill();
        context.fillStyle = 'rgba(255,255,255,0.3)';
        ellipse(context, -2 * s, -30 * s, 2 * s, 6 * s);
      }
    } else if (crop.shape === 'mound') {
      context.fillStyle = leaf;
      ellipse(context, -16 * s, -6 * s, 16 * s, 7 * s);
      ellipse(context, 16 * s, -6 * s, 16 * s, 7 * s);
      ellipse(context, 0, -10 * s, 16 * s, 8 * s);
      if (stage >= 2) {
        context.fillStyle = fruit;
        const r = stage >= 4 ? 15 : stage === 3 ? 11 : 7;
        ellipse(context, 0, -6 * s, r * s, (r * 0.75) * s);
        context.strokeStyle = '#b45a18';
        context.lineWidth = 1.5 * s;
        context.beginPath();
        context.moveTo(0, -6 * s - r * 0.7 * s);
        context.quadraticCurveTo(3 * s, -6 * s, 0, -6 * s + r * 0.7 * s);
        context.stroke();
      }
    }
    context.restore();
  }

  /** The gardener, standing at (x, y) — feet at y — can in hand when watering. */
  function drawGardener(g, working) {
    const x = g.x;
    const y = g.y;
    context.fillStyle = 'rgba(0,0,0,0.18)';
    ellipse(context, x, y + 2, 20, 5);
    // Legs and body: green apron over a cream shirt.
    context.fillStyle = '#5b4a35';
    context.fillRect(x - 9, y - 18, 7, 18);
    context.fillRect(x + 2, y - 18, 7, 18);
    context.fillStyle = '#4a7c59';
    roundRect(context, x - 12, y - 40, 24, 24, 6);
    context.fill();
    // Arm and watering can, tipped while working.
    const tilt = working ? -0.5 : 0;
    context.save();
    context.translate(x + 12, y - 30);
    context.rotate(tilt);
    context.fillStyle = '#3fa7d6';
    roundRect(context, 0, -8, 16, 14, 3);
    context.fill();
    context.fillRect(14, -4, 12, 3);
    context.strokeStyle = '#2b7ba0';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(-2, -1, 5, Math.PI * 0.5, Math.PI * 1.5);
    context.stroke();
    context.restore();
    if (working) {
      context.fillStyle = '#7cc7e8';
      ellipse(context, x + 34, y - 12, 3, 5);
      ellipse(context, x + 40, y - 2, 3, 5);
      ellipse(context, x + 28, y - 2, 2.5, 4);
    }
    // Head and straw hat.
    context.fillStyle = '#f2c89b';
    ellipse(context, x, y - 48, 9, 9);
    context.fillStyle = '#e9c46a';
    ellipse(context, x, y - 54, 14, 4);
    context.beginPath();
    context.ellipse(x, y - 57, 8, 5, 0, Math.PI, 0);
    context.fill();
  }

  /** One bed's plots, their soil, plants, moisture bars and ready rings. */
  function drawBeds(garden) {
    const b = LAYOUT.beds;
    for (let bed = 0; bed < 4; bed += 1) {
      for (let col = 0; col < 4; col += 1) {
        const plot = garden.plotAt(bed, col);
        const r = plotRect(bed, col);
        context.fillStyle = soilColor(plot.moisture);
        roundRect(context, r.x, r.y, r.width, r.height, 8);
        context.fill();
        context.fillStyle = PALETTE.furrow;
        for (let f = 1; f <= 3; f += 1) {
          context.fillRect(r.x + 10, r.y + (f * r.height) / 4 - 1, r.width - 20, 2);
        }
        if (plot.cropId !== null) {
          const crop = cropById(plot.cropId);
          const stage = growthStage(crop, plot.progress);
          drawPlant(crop, stage, plot.wilted, r.x + r.width / 2, r.y + r.height - 22, 1.1);
          if (!plot.wilted && stage === 4) {
            context.strokeStyle = PALETTE.gold;
            context.lineWidth = 3;
            context.setLineDash([8, 5]);
            roundRect(context, r.x + 3, r.y + 3, r.width - 6, r.height - 6, 7);
            context.stroke();
            context.setLineDash([]);
            text('READY', r.x + r.width - 10, r.y + 20, 13, PALETTE.gold, 'right');
          }
          if (plot.fertilized && !plot.wilted) {
            context.fillStyle = '#8a6d3b';
            ellipse(context, r.x + 16, r.y + r.height - 12, 4, 3);
            ellipse(context, r.x + 24, r.y + r.height - 10, 4, 3);
          }
        }
        if (plot.wilted) {
          text('WILTED', r.x + r.width / 2, r.y + 22, 13, '#e8b4a0', 'center');
        }
        // Moisture bar along the bottom of the plot.
        context.fillStyle = 'rgba(0,0,0,0.25)';
        context.fillRect(r.x + 10, r.y + r.height - 10, r.width - 20, 5);
        context.fillStyle = plot.moisture < 25 ? '#d96a2b' : PALETTE.water;
        context.fillRect(r.x + 10, r.y + r.height - 10, (r.width - 20) * (plot.moisture / 100), 5);
      }
    }
  }

  /** The water butt, with the can's remaining fills. */
  function drawButt(canLeft, canCapacity) {
    const r = LAYOUT.butt;
    context.fillStyle = '#3a6ea5';
    roundRect(context, r.x, r.y, r.width, r.height, 8);
    context.fill();
    context.fillStyle = '#2b557f';
    context.fillRect(r.x, r.y + 14, r.width, 3);
    context.fillRect(r.x, r.y + 34, r.width, 3);
    text('WATER', r.x + r.width / 2, r.y + 24, 15, '#dfeef7', 'center');
    let drops = '';
    for (let i = 0; i < canCapacity; i += 1) drops += i < canLeft ? '●' : '○';
    text(drops, r.x + r.width / 2, r.y + 44, 14, '#bfe0f2', 'center');
  }

  /** The season calendar: 21 cells, season-coloured, today ringed in gold. */
  function drawCalendar(day) {
    const x0 = 560;
    const y0 = 14;
    for (let d = 1; d <= 21; d += 1) {
      const season = seasonOf(d);
      const x = x0 + (d - 1) * 21;
      context.fillStyle = season.color;
      roundRect(context, x, y0, 18, 26, 4);
      context.fill();
      if (d === day) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 3;
        roundRect(context, x - 2, y0 - 2, 22, 30, 5);
        context.stroke();
      }
      context.fillStyle = 'rgba(255,255,255,0.9)';
      context.font = `11px ${FONT}`;
      context.textAlign = 'center';
      context.fillText(String(d), x + 9, y0 + 18);
    }
    text('S', x0 + 3 * 21 + 9, y0 + 40, 11, PALETTE.muted, 'center');
    text('S', x0 + 10 * 21 + 9, y0 + 40, 11, PALETTE.muted, 'center');
    text('A', x0 + 17 * 21 + 9, y0 + 40, 11, PALETTE.muted, 'center');
  }

  function drawTopBar(game) {
    const bar = LAYOUT.topBar;
    context.fillStyle = '#2e4a2b';
    context.fillRect(bar.x, bar.y, bar.width, bar.height);
    const season = seasonOf(game.day);
    text('Willow Lane Allotments', 16, 26, 24, '#f4ead2', 'left');
    text(`${dayLabel(game.day)} · ${season.name} · ${game.weatherLabel} · Star crop: ${cropById(STAR_CROP[season.id]).name}`, 16, 48, 14, '#cfe0b8', 'left');
    drawCalendar(game.day);
    text(coinsLabel(game.shop.state.coins), 1150, 26, 20, PALETTE.gold, 'right');
    text(energyLabel(game.energy), 1150, 48, 14, '#cfe0b8', 'right');
    text(pointsLabel(game.festivalPoints), 1264, 26, 20, '#f4ead2', 'right');
  }

  /** The seed stall: one packet per crop, count and price, selected one ringed. */
  function drawSeeds(game) {
    const s = PANEL_SECTIONS.seeds;
    text('Seed Stall — click a packet, then a plot', s.x, s.y - 8, 14, PALETTE.text, 'left');
    for (let index = 0; index < CROPS.length; index += 1) {
      const crop = CROPS[index];
      const col = index % s.cols;
      const row = Math.floor(index / s.cols);
      const x = s.x + col * (s.cellW + s.gap);
      const y = s.y + row * (s.cellH + s.gap);
      const selected = game.gardener.state.selectedCrop === crop.id && game.gardener.state.tool === TOOL_SEED;
      const owned = game.shop.state.seeds[crop.id] ?? 0;
      context.fillStyle = owned > 0 ? '#fdf3d8' : '#f0e6cc';
      roundRect(context, x, y, s.cellW, s.cellH, 6);
      context.fill();
      if (selected) {
        context.strokeStyle = PALETTE.accent;
        context.lineWidth = 2.5;
        roundRect(context, x, y, s.cellW, s.cellH, 6);
        context.stroke();
      }
      context.fillStyle = crop.fruit;
      ellipse(context, x + 14, y + 16, 7, 7);
      text(crop.name, x + 26, y + 20, 13, PALETTE.text, 'left');
      text(`x${owned} · ${crop.seedPrice}c`, x + 26, y + 37, 12, owned > 0 ? PALETTE.muted : PALETTE.danger, 'left');
    }
  }

  function drawBasket(game) {
    const s = PANEL_SECTIONS.basket;
    const basket = game.shop.state.harvest;
    const count = game.shop.basketCount();
    text(`Harvest Basket (${count})`, s.x, s.y + 16, 15, PALETTE.text, 'left');
    const names = Object.keys(basket).filter((id) => basket[id] > 0);
    if (names.length === 0) {
      text('Nothing picked yet — harvest a ready crop.', s.x, s.y + 40, 13, PALETTE.muted, 'left');
    } else {
      let x = s.x;
      for (const id of names.slice(0, 3)) {
        const crop = cropById(id);
        context.fillStyle = crop.fruit;
        ellipse(context, x + 8, s.y + 36, 7, 7);
        text(`${crop.name} x${basket[id]}`, x + 18, s.y + 40, 13, PALETTE.text, 'left');
        x += 18 + crop.name.length * 7 + 30;
      }
    }
    context.fillStyle = '#4a7c59';
    roundRect(context, s.x, s.y + 48, 110, 24, 5);
    context.fill();
    text('Sell all', s.x + 55, s.y + 65, 13, '#ffffff', 'center');
    context.fillStyle = '#8a6d3b';
    roundRect(context, s.x + 122, s.y + 48, 150, 24, 5);
    context.fill();
    text(`Compost → feed x${game.shop.state.fertilizer}`, s.x + 197, s.y + 65, 13, '#ffffff', 'center');
  }

  function drawRequests(game) {
    const s = PANEL_SECTIONS.requests;
    text('Neighbour Requests', s.x, s.y + 16, 15, PALETTE.text, 'left');
    game.requests.state.requests.forEach((request, index) => {
      const y = s.y + 24 + index * 52;
      context.fillStyle = '#f3ead2';
      roundRect(context, s.x, y, 348, 46, 6);
      context.fill();
      const crop = cropById(request.cropId);
      context.fillStyle = crop.fruit;
      ellipse(context, s.x + 14, y + 23, 8, 8);
      text(`${request.neighbour} wants ${request.count} ${crop.name}`, s.x + 28, y + 20, 13, PALETTE.text, 'left');
      text(`${request.note} · +${request.rewardCoins}c, +${request.rewardPoints} festival`, s.x + 28, y + 37, 12, PALETTE.muted, 'left');
      const have = game.shop.state.harvest[request.cropId] ?? 0;
      context.fillStyle = have >= request.count ? '#4a7c59' : '#b9ac8d';
      roundRect(context, s.x + 268, y + 8, 72, 30, 5);
      context.fill();
      text(have >= request.count ? 'Give' : `${have}/${request.count}`, s.x + 304, y + 28, 13, '#ffffff', 'center');
    });
  }

  function drawUpgrades(game) {
    const s = PANEL_SECTIONS.upgrades;
    text('Tool Shed', s.x, s.y + 16, 15, PALETTE.text, 'left');
    UPGRADES.forEach((upgrade, index) => {
      const x = s.x + index * 180;
      const owned = game.shop.state.upgrades[upgrade.id];
      const afford = game.shop.state.coins >= upgrade.price;
      context.fillStyle = owned ? '#d8ecc9' : afford ? '#fdf3d8' : '#e8e0cc';
      roundRect(context, x, s.y + 24, 168, 46, 6);
      context.fill();
      text(upgrade.name, x + 84, s.y + 43, 13, PALETTE.text, 'center');
      text(owned ? 'Owned' : `${upgrade.price} coins`, x + 84, s.y + 61, 12, owned ? '#4a7c59' : PALETTE.muted, 'center');
    });
  }

  function drawPanel(game) {
    const p = LAYOUT.panel;
    context.fillStyle = PALETTE.panel;
    roundRect(context, p.x, p.y, p.width, p.height, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(context, p.x, p.y, p.width, p.height, 10);
    context.stroke();
    text('Willow Lane Market', p.x + 16, p.y + 28, 18, PALETTE.text, 'left');
    drawSeeds(game);
    drawBasket(game);
    drawRequests(game);
    drawUpgrades(game);
  }

  function drawToolbar(game) {
    const bar = LAYOUT.toolbar;
    TOOLS.forEach((tool, index) => {
      const x = bar.x + index * 138;
      const selected = game.gardener.state.tool === tool.id;
      context.fillStyle = selected ? '#f2c230' : '#fff8e7';
      roundRect(context, x, bar.y, 128, bar.height, 8);
      context.fill();
      if (selected) {
        context.strokeStyle = PALETTE.accent;
        context.lineWidth = 2.5;
        roundRect(context, x, bar.y, 128, bar.height, 8);
        context.stroke();
      }
      text(`${tool.name}  [${tool.key}]`, x + 64, bar.y + 34, 16, PALETTE.text, 'center');
      if (tool.id === TOOL_WATER) {
        text(`can ${game.gardener.state.canLeft}/${game.shop.canCapacity()}`, x + 64, bar.y + 52, 12, PALETTE.muted, 'center');
      }
    });
  }

  function drawEndDay(game) {
    const r = LAYOUT.endDay;
    context.fillStyle = game.energy > 0 ? '#4a7c59' : '#6b7a5e';
    roundRect(context, r.x, r.y, r.width, r.height, 10);
    context.fill();
    text('End Day  →  (E)', r.x + r.width / 2, r.y + 42, 24, '#ffffff', 'center');
  }

  function drawPanelOverlay(title, lines, prompt) {
    context.fillStyle = 'rgba(20, 30, 18, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const width = 640;
    const height = 150 + lines.length * 30;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, width, height, 12);
    context.fill();
    text(title, FIELD.width / 2, y + 62, 34, PALETTE.text, 'center');
    lines.forEach((line, index) => {
      text(line, FIELD.width / 2, y + 108 + index * 30, 17, PALETTE.muted, 'center');
    });
    text(prompt, FIELD.width / 2, y + height - 28, 18, PALETTE.accent, 'center');
  }

  /** Paint one frame: the garden, then the HUD, the panel and the toolbar, then any overlay. */
  function draw(game, screen, summary, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    // Grass, with a darker strip for the path the gardener walks.
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.grassDark;
    context.fillRect(0, 596, FIELD.width, 124);
    drawBeds(game.garden);
    drawButt(game.gardener.state.canLeft, game.shop.canCapacity());
    // The gardener's walking route, dotted while they walk.
    const g = game.gardener.state;
    if (g.walking) {
      context.strokeStyle = 'rgba(255,255,255,0.7)';
      context.lineWidth = 2;
      context.setLineDash([4, 8]);
      context.beginPath();
      context.moveTo(g.x, g.y);
      context.lineTo(g.targetX, g.targetY);
      context.stroke();
      context.setLineDash([]);
    }
    drawGardener(g, g.working !== null && g.working.kind === TOOL_WATER);
    drawTopBar(game);
    drawPanel(game);
    drawToolbar(game);
    drawEndDay(game);
    if (screen === SCREEN_TITLE) {
      drawPanelOverlay('Willow Lane Allotments', [
        'Old Mrs. Alden has retired, and the riverside allotments are yours now.',
        'Plant, water and harvest through spring, summer and autumn.',
        'Fill neighbour requests and the festival basket before the Harvest Festival.',
        '',
        `Best festival result: ${best} points`,
      ], 'Press Space or click to start');
    } else if (screen === SCREEN_PAUSED) {
      drawPanelOverlay('Paused', ['The garden waits for you.'], 'Press P to keep gardening');
    } else if (screen === SCREEN_SUMMARY && summary !== null) {
      drawPanelOverlay(`Night falls — Day ${summary.day}`, summary.lines, 'Press Space or click to start the next day');
    } else if (screen === SCREEN_OVER && summary !== null) {
      drawPanelOverlay('The Harvest Festival', summary.lines, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}

/** The rect of one seed packet in the panel, by crop index. */
export function seedPacketRect(index) {
  const s = PANEL_SECTIONS.seeds;
  const col = index % s.cols;
  const row = Math.floor(index / s.cols);
  return {
    x: s.x + col * (s.cellW + s.gap),
    y: s.y + row * (s.cellH + s.gap),
    width: s.cellW,
    height: s.cellH,
  };
}

/** The rect of one request card in the panel. */
export function requestRect(index) {
  const s = PANEL_SECTIONS.requests;
  return { x: s.x + 268, y: s.y + 24 + index * 52 + 8, width: 72, height: 30 };
}

/** The rect of one tool-shed upgrade button. */
export function upgradeRect(index) {
  const s = PANEL_SECTIONS.upgrades;
  return { x: s.x + index * 180, y: s.y + 24, width: 168, height: 46 };
}

/** The rects of the basket's Sell-all and Compost buttons. */
export function basketButtonRects() {
  const s = PANEL_SECTIONS.basket;
  return {
    sellAll: { x: s.x, y: s.y + 48, width: 110, height: 24 },
    compost: { x: s.x + 122, y: s.y + 48, width: 150, height: 24 },
  };
}

/** The rect of one tool button in the bottom bar. */
export function toolRect(index) {
  const bar = LAYOUT.toolbar;
  return { x: bar.x + index * 138, y: bar.y, width: 128, height: bar.height };
}
