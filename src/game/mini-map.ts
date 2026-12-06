import { colors } from '@/core/util/color';
import { GameMap } from './game-map';
import { Player } from './entities/player';
import { drawEngine } from '@/core/draw-engine';
import { Statue } from './entities/statue';

/* eslint-disable quote-props */
const pixelColors: Record<string, string> = {
  'oak': colors.green3,
  'spruce': colors.blue2,
  'house': colors.blue4,
  'field': colors.yellow1,
  'statue': colors.blue6,
  'unseen': colors.blue5,
  'default': colors.yellow2,
};
/* eslint-enable quote-props */

export class MiniMap {
  private lastUpdate = 100;
  private updateInterval = 100;
  private lastResizeGen = -1;
  private pulseTime = 0;

  constructor(private map: GameMap) {}

  update(timeElapsed: number) {
    this.lastUpdate += timeElapsed;
    this.pulseTime += timeElapsed;
  }

  public draw(player: Player) {
    const resized = this.lastResizeGen !== drawEngine.resizeGeneration;
    if (!resized && this.lastUpdate < this.updateInterval) {
      return;
    }

    this.lastUpdate = 0;
    this.lastResizeGen = drawEngine.resizeGeneration;

    const ctx = drawEngine.ctx4;
    const mapSize = 160;
    const margin = 16;
    const border = 4;
    const x = ctx.canvas.width - mapSize - margin;
    const y = ctx.canvas.height - mapSize - margin;

    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    // Pixel border matching game HUD boxes
    ctx.fillStyle = colors.black;
    ctx.fillRect(x - border + 4, y - border + 4, mapSize + border * 2, mapSize + border * 2);
    ctx.fillStyle = colors.purple4;
    ctx.fillRect(x - border, y - border, mapSize + border * 2, mapSize + border * 2);

    // Draw map pixels
    for (let my = 0; my < mapSize; my++) {
      for (let mx = 0; mx < mapSize; mx++) {
        const cell = this.map.grid[my][mx];

        if (!cell.seen) {
          ctx.fillStyle = pixelColors.unseen;
        } else {
          ctx.fillStyle = pixelColors[cell.content?.type || 'default'] ?? pixelColors.default;
        }

        ctx.fillRect(x + mx, y + my, 1, 1);
      }
    }

    // Subtle pixel pins for cat altars and the barrier obelisk
    const pulseOn = Math.floor(this.pulseTime / 450) % 2 === 0;
    for (const statue of this.map.statues) {
      const repaired = statue.state === Statue.State.REPAIRED;
      ctx.fillStyle = colors.black;
      ctx.fillRect(x + statue.col - 2, y + statue.row - 2, 5, 5);
      ctx.fillStyle = repaired ? colors.blue0 : (pulseOn ? colors.yellow1 : colors.yellow2);
      ctx.fillRect(x + statue.col - 1, y + statue.row - 1, 3, 3);
    }

    const ob = this.map.obelisk;
    ctx.fillStyle = colors.black;
    ctx.fillRect(x + ob.col - 2, y + ob.row - 2, 5, 5);
    ctx.fillStyle = colors.white;
    ctx.fillRect(x + ob.col - 1, y + ob.row - 1, 3, 3);

    // Player marker
    if (player.col >= 0 && player.col < mapSize && player.row >= 0 && player.row < mapSize) {
      ctx.fillStyle = colors.white;
      ctx.fillRect(x + player.col - 2, y + player.row - 2, 5, 5);
      ctx.fillStyle = colors.purple2;
      ctx.fillRect(x + player.col - 1, y + player.row - 1, 3, 3);
    }
  }
}
