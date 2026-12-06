import { drawEngine } from '@/core/draw-engine';
import { colors } from '@/core/util/color';
import { easeInOutSine } from '@/core/util/util';
import { MiniMap } from './mini-map';
import { GameMap } from './game-map';
import { Player } from './entities/player';
import { Actions } from './actions';
import { GameData } from './game-data';
import { MAX_LIVES, MAX_MAGIC, NOTIFICATION_DURATION } from './constants';
import { DialogBox } from './dialog-box';
import { MAGIC, EMPTY_HEART, FULL_HEART, ONE_THIRD_HEART, TWO_THIRDS_HEART } from '@/core/font';
import { on } from '@/core/event';
import { GameEvent } from './event-manifest';
import { Village } from './entities/village';
import { isMuted } from '@/core/audio';

export class HUD {
  miniMap: MiniMap;
  dialogBox: DialogBox;
  renderSuperstition = false;
  renderLives = false;
  renderMagic = false;
  villageName = '';
  villageNameTimer = 0;

  constructor(
    public map: GameMap,
    public player: Player,
    public actions: Actions,
    public gameData: GameData,
  ) {
    this.miniMap = new MiniMap(map);
    this.dialogBox = new DialogBox();

    on(GameEvent.ENABLE_SCRATCH, () => {
      this.renderLives = true;
    });

    on(GameEvent.NOT_ENOUGH_MAGIC, () => {
      this.renderMagic = true;
    });

    on(GameEvent.STATUE_RESTORED, () => {
      this.renderMagic = true;
    });

    on(GameEvent.ENTER_VILLAGE, (village: Village) => {
      this.villageName = village.name;
      this.villageNameTimer = 3000;
    });

    on(GameEvent.SCARED, () => {
      this.renderSuperstition = true;
    });
  }

  update(timeElapsed: number) {
    this.miniMap.update(timeElapsed);
    this.villageNameTimer -= timeElapsed;
  }

  draw() {
    this.renderLives && this.drawLives();
    this.renderMagic && this.drawMagic();
    this.renderLives && this.drawScorePanel();
    this.drawGoals();
    this.renderSuperstition && this.drawSuperstition();
    this.drawActions();
    this.drawInfoBox();
    this.renderLives && this.miniMap.draw(this.player);
    this.dialogBox.draw();
  }

  drawScorePanel() {
    const ctx = drawEngine.ctx3;
    const xRight = c3.width - 16;
    const y = this.renderMagic ? 60 : 16;
    const boxW = 246;
    const boxH = 60;
    const x = xRight - boxW;

    ctx.fillStyle = colors.purple4;
    ctx.fillRect(x + 4, y + 4, boxW, boxH);
    ctx.fillStyle = colors.yellow1;
    ctx.fillRect(x, y, boxW, boxH);

    const scoreText = `SCORE ${String(this.gameData.score).padStart(4, '0')}`;
    drawEngine.drawText(scoreText, x + 12, y + 10, colors.black, 0, 0, 3, 1, ctx);

    const altarText = `ALTARS ${this.gameData.maxMagic}/${MAX_MAGIC}`;
    drawEngine.drawText(altarText, x + 12, y + 34, colors.purple4, 0, 0, 3, 1, ctx);

    if (isMuted()) {
      drawEngine.drawText('MUTE', x + boxW - 10, y + 34, colors.purple2, 2, 0, 3, 1, ctx);
    } else {
      drawEngine.drawText('P', x + boxW - 10, y + 10, colors.blue3, 2, 0, 3, 1, ctx);
    }
  }

  drawActions() {
    if (this.dialogBox.dialog) return;
    const actions = this.actions.actions;
    if (!actions || !actions[0]?.enabled) {
      return;
    }

    const boxWidth = 120;
    const boxHeight = 120;
    const spacing = 10;
    const totalWidth = actions.length * boxWidth + (actions.length - 1) * spacing;
    const startX = Math.round((drawEngine.ctx3.canvas.width - totalWidth) / 2);
    const y = drawEngine.ctx3.canvas.height - boxHeight - 16;

    actions.forEach(({ type, color, symbol }, index) => {
      const x = startX + index * (boxWidth + spacing);

      drawEngine.ctx3.fillStyle = colors.purple4;
      drawEngine.ctx3.fillRect(x + 4, y + 4, boxWidth, boxHeight);
      drawEngine.ctx3.fillStyle = colors.purple0;
      drawEngine.ctx3.fillRect(x, y, boxWidth, boxHeight);

      drawEngine.drawText(
        symbol,
        x + boxWidth / 2,
        y + 34,
        color,
        1,
        1,
        7,
        1,
        drawEngine.ctx3,
      );

      drawEngine.drawText(
        type,
        x + boxWidth / 2,
        y + 84,
        colors.black,
        1,
        1,
        3,
        1,
        drawEngine.ctx3,
      );

      drawEngine.drawText(
        'space',
        x + boxWidth / 2,
        y + 106,
        colors.purple4,
        1,
        1,
        2,
        1,
        drawEngine.ctx3,
      );
    });
  }

  drawLives() {
    const x = 16;
    const y = 16;
    const fullHearts = Math.floor(this.gameData.lives);
    const emptyHearts = Math.floor(MAX_LIVES - this.gameData.lives);
    const halfHearts = MAX_LIVES - fullHearts - emptyHearts;
    const partialHearts = this.gameData.lives - fullHearts;
    const text = FULL_HEART.repeat(Math.max(0, fullHearts))
      + (partialHearts > 0.3 ? TWO_THIRDS_HEART : ONE_THIRD_HEART).repeat(Math.max(0, halfHearts))
      + EMPTY_HEART.repeat(Math.max(0, emptyHearts));
    const size = 5;

    const boxW = (text.length * 6 + 1) * size;
    const boxH = 7 * size;
    drawEngine.ctx3.fillStyle = colors.purple4;
    drawEngine.ctx3.fillRect(x + 4, y + 4, boxW, boxH);
    drawEngine.ctx3.fillStyle = colors.purple0;
    drawEngine.ctx3.fillRect(x, y, boxW, boxH);
    drawEngine.drawText(text, x + size, y + size, colors.purple4, 0, 0, size, 1, drawEngine.ctx3);
  }

  drawMagic() {
    let x = c3.width - 16;
    const y = 16;
    const fullMagic = this.gameData.magic;
    const emptyMagic = this.gameData.maxMagic - this.gameData.magic;
    const noMagic = MAX_MAGIC - this.gameData.maxMagic;

    const size = 5;
    const charWidth = (5 + 1) * size;

    const boxW = MAX_MAGIC * charWidth + size;
    const boxH = 7 * size;
    drawEngine.ctx3.fillStyle = colors.purple4;
    drawEngine.ctx3.fillRect(x - boxW + size + 4, y + 4, boxW, boxH);
    drawEngine.ctx3.fillStyle = colors.yellow1;
    drawEngine.ctx3.fillRect(x - boxW + size, y, boxW, boxH);

    let text = MAGIC.repeat(Math.max(0, fullMagic));
    x -= text.length * charWidth;
    drawEngine.drawText(text, x + size, y + size, colors.blue2, 0, 0, size, 1, drawEngine.ctx3);

    text = MAGIC.repeat(Math.max(0, emptyMagic));
    x -= text.length * charWidth;
    drawEngine.drawText(text, x + size, y + size, colors.blue3, 0, 0, size, 1, drawEngine.ctx3);

    text = MAGIC.repeat(Math.max(0, noMagic));
    x -= text.length * charWidth;
    drawEngine.drawText(text, x + size, y + size, colors.yellow2, 0, 0, size, 1, drawEngine.ctx3);
  }

  drawGoals() {
    const goals = this.gameData.goals;

    const baseX = 16;
    const y = 16 + 7 * 5 + 14;
    const boxW = 510;
    const boxH = 5 * 7 + 30;
    const size = 3;
    const padding = 5;
    const aD = 200;

    goals.filter(goal => goal.time > 0)
      .forEach((goal, i) => {
        const { label, time } = goal;
        const boxY = y + (boxH + padding) * i;

        let offsetX = 0;
        const distanceX = boxW + baseX;
        if (time > NOTIFICATION_DURATION - aD) {
          const progress = (NOTIFICATION_DURATION - time) / aD;
          const easedProgress = easeInOutSine(progress, 0, 1);
          offsetX = -distanceX * (1 - easedProgress);
        } else if (time < aD) {
          const progress = time / aD;
          const easedProgress = easeInOutSine(progress, 0, 1);
          offsetX = -distanceX * (1 - easedProgress);
        }

        const x = baseX + offsetX;

        drawEngine.ctx3.fillStyle = colors.purple4;
        drawEngine.ctx3.fillRect(x, boxY, boxW, boxH);
        drawEngine.drawText(
          'GOAL',
          x + size + padding,
          boxY + padding,
          colors.white,
          0,
          0,
          size + 1,
          1,
          drawEngine.ctx3,
        );
        drawEngine.drawText(
          label,
          x + size + padding + 20,
          35 + boxY + padding,
          colors.purple0,
          0,
          0,
          size,
          1,
          drawEngine.ctx3,
        );
      });
  }

  drawSuperstition() {
    const text = 'superstition';
    const size = 3;
    const charWidth = 5;
    const padding = 5;
    const boxW = (text.length * size + padding * 2) * charWidth;
    const boxH = 35;
    const x = Math.round(c3.width / 2 - boxW / 2);
    const y = 16;

    drawEngine.ctx3.fillStyle = colors.purple4;
    drawEngine.ctx3.fillRect(x + 4, y + 4, boxW, 62);
    drawEngine.ctx3.fillStyle = colors.purple0;
    drawEngine.ctx3.fillRect(x, y, boxW, 62);

    drawEngine.ctx3.fillStyle = colors.blue5;
    drawEngine.ctx3.fillRect(x + padding, y + padding, boxW - 2 * padding, boxH - 2 * padding);

    drawEngine.ctx3.fillStyle = this.gameData.superstition > 0.9 ? colors.purple4 : colors.blue2;
    const barSize = Math.round((this.gameData.superstition * (boxW - 2 * padding)) / 3) * 3;
    drawEngine.ctx3.fillRect(x + padding, y + padding, barSize, boxH - 2 * padding);

    drawEngine.drawText(text, c3.width / 2, y + boxH + size, colors.blue5, 1, 0, size, 1, drawEngine.ctx3);
  }

  drawInfoBox() {
    if (this.villageNameTimer > 0) {
      const t = this.villageNameTimer;
      const tNorm = Math.max(0, Math.min(1, Math.min(t / 150, (3000 - t) / 150)));
      const opacity = easeInOutSine(tNorm, 0, 1);
      drawEngine.ctx3.globalAlpha = opacity;
      this.drawInfo(`^^ ${this.villageName}`, 170);
      drawEngine.ctx3.globalAlpha = 1;
    }

    if (this.map.playerLookingAt && !this.dialogBox.dialog) {
      const cell = this.map.getLookingAt();
      if (cell?.content?.name) {
        this.drawInfo(cell.content.name, c3.height - 175);
      }
    }
  }

  // eslint-disable-next-line class-methods-use-this
  drawInfo(text: string, yPos: number) {
    const boxWidth = 350;
    const boxHeight = 35;

    const x = c3.width / 2 - boxWidth / 2;
    const y = yPos - 6 * 3;

    drawEngine.ctx3.fillStyle = colors.purple4;
    drawEngine.ctx3.fillRect(x, y + 3, boxWidth, boxHeight);
    drawEngine.ctx3.fillRect(x - 15, y + 15, boxHeight, boxHeight);
    drawEngine.ctx3.fillRect(x + boxWidth - 15, y + 15, boxHeight, boxHeight);
    drawEngine.ctx3.fillStyle = colors.yellow2;
    drawEngine.ctx3.fillRect(x, y, boxWidth, boxHeight);

    drawEngine.drawText(
      text,
      c3.width / 2,
      yPos,
      colors.purple4,
      1,
      1,
      3,
      1,
      drawEngine.ctx3,
    );
  }
}
