import { State } from '@/core/state';
import { drawEngine } from '@/core/draw-engine';
import { controls } from '@/core/controls';
import { gameStateMachine } from '@/game-state-machine';
import { GameState } from './game.state';
import { colors } from '@/core/util/color';
import { CatStates, GameAssets } from '@/game/game-assets';
import { SeededRandom } from '@/core/util/rng';
import { isMuted, menuConfirm, toggleMuted } from '@/core/audio';

const toggleFullscreen = () => {
  try {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => undefined);
    } else {
      document.exitFullscreen?.().catch(() => undefined);
    }
  } catch {
    // ignore fullscreen restrictions
  }
};

const rng = new SeededRandom(0);

const drawBackground = () => {
  const bgColors = [
    colors.blue4,
    colors.blue3,
    colors.blue2,
    colors.blue1,
    colors.blue0,
  ];
  const w = drawEngine.canvasWidth;
  const h = drawEngine.canvasHeight;
  const sectionHeight = Math.ceil(h / bgColors.length);
  const sections = Math.max(32, Math.round(w / 36));
  const sectionW = w / sections;
  const offsetFreq = 4;
  const offsetAmplitude = 16;

  for (let index = 0; index < sections; index++) {
    const yOffset = Math.round(
      (offsetAmplitude * Math.sin(1 - (offsetFreq * 2 * Math.PI * index) / sections)) / 10,
    ) * 10;
    bgColors.forEach((color, row) => {
      drawEngine.ctx1.fillStyle = color;
      drawEngine.ctx1.fillRect(
        Math.floor(sectionW * index),
        yOffset + sectionHeight * row - 20,
        Math.ceil(sectionW) + 1,
        sectionHeight + 24,
      );
    });
  }

  const iconSize = 32;
  const iconInterval = 22;
  const cols = w / iconInterval;
  const rows = (h / 2) / iconInterval;
  const oak: HTMLImageElement = GameAssets.oak;
  const spruce: HTMLImageElement = GameAssets.spruce;

  if (!oak) {
    return;
  }

  for (let col = 0; col <= cols + iconSize; col++) {
    const mountainHeight = rows * (1.2 - Math.cos((col / cols) * 2 * Math.PI));
    for (let row = mountainHeight; row > 0; row--) {
      const offsetX = 5 * Math.sin(12 * Math.PI * (row / rows));
      drawEngine.drawBackgroundImage(
        0.2 + rng.next() > row / rows ? oak : spruce,
        col * iconInterval + offsetX - iconSize / 2,
        h - (row * iconInterval + rng.next() * 0.7) / 2,
        false,
        iconSize,
        iconSize,
      );
    }
  }

  rng.rngSeed = 0;
};

class MenuState implements State {
  animationTimer = 0;

  onEnter() {
    drawEngine.ctx4.clearRect(0, 0, drawEngine.canvasWidth, drawEngine.canvasHeight);
    drawEngine.clearEffects();
    controls.clearClick();
  }

  onUpdate(timeElapsed: number) {
    this.animationTimer += timeElapsed;

    drawBackground();
    const w = drawEngine.canvasWidth;
    const h = drawEngine.canvasHeight;
    const xCenter = Math.round(w / 2);
    const titleSize = w < 1050 ? 11 : 15;

    // Pixel drop shadow + title
    drawEngine.drawText('Meow Mountain', xCenter + 6, 106, colors.blue6, 1, 0, titleSize, 1, drawEngine.ctx3);
    drawEngine.drawText('Meow Mountain', xCenter, 100, colors.blue0, 1, 0, titleSize, 1, drawEngine.ctx3);

    // Subtle subtitle
    drawEngine.drawText('RESTORE WHISKER VALLEY', xCenter + 2, 208, colors.blue6, 1, 0, 3, 1, drawEngine.ctx3);
    drawEngine.drawText('RESTORE WHISKER VALLEY', xCenter, 206, colors.yellow1, 1, 0, 3, 1, drawEngine.ctx3);

    // Animated napping spirit cat badge
    const catSprite = GameAssets.cat;
    if (catSprite) {
      const frames = catSprite.animations[CatStates.sit];
      if (frames?.length) {
        const frame = frames[Math.floor(this.animationTimer / 450) % frames.length];
        const catSize = 64;
        drawEngine.ctx3.drawImage(frame, xCenter - catSize / 2, 246, catSize, catSize);
      }
    }

    // Crisp pixel Play button box
    const btnW = 540;
    const btnH = 62;
    const btnX = xCenter - btnW / 2;
    const btnY = 330;
    const pulse = Math.floor(this.animationTimer / 520) % 2 === 0;
    drawEngine.ctx3.fillStyle = colors.black;
    drawEngine.ctx3.fillRect(btnX + 5, btnY + 5, btnW, btnH);
    drawEngine.ctx3.fillStyle = pulse ? colors.purple4 : colors.blue5;
    drawEngine.ctx3.fillRect(btnX, btnY, btnW, btnH);
    drawEngine.ctx3.fillStyle = pulse ? colors.purple0 : colors.yellow1;
    drawEngine.ctx3.fillRect(btnX + 4, btnY + 4, btnW - 8, btnH - 8);
    drawEngine.drawText(
      'PRESS ENTER, SPACE OR CLICK',
      xCenter,
      btnY + btnH / 2,
      colors.black,
      1,
      1,
      3,
      1,
      drawEngine.ctx3,
    );

    // Best score badge if player has played before
    let bestScore = 0;
    try {
      bestScore = Math.floor(Number(window.localStorage?.getItem('mm_arcade_pb') || '0'));
    } catch {
      bestScore = 0;
    }
    if (bestScore > 0) {
      drawEngine.drawText(`BEST SCORE: ${bestScore}`, xCenter + 2, 418, colors.blue6, 1, 0, 3, 1, drawEngine.ctx3);
      drawEngine.drawText(`BEST SCORE: ${bestScore}`, xCenter, 416, colors.yellow0, 1, 0, 3, 1, drawEngine.ctx3);
    }

    // Bottom pixel control legend bar
    const barH = 44;
    const barY = h - barH - 18;
    const barW = Math.min(w - 36, 980);
    const barX = Math.round((w - barW) / 2);
    drawEngine.ctx3.fillStyle = 'rgba(19, 40, 43, 0.82)';
    drawEngine.ctx3.fillRect(barX, barY, barW, barH);
    drawEngine.ctx3.strokeStyle = colors.blue2;
    drawEngine.ctx3.lineWidth = 3;
    drawEngine.ctx3.strokeRect(barX, barY, barW, barH);
    const audioLabel = isMuted() ? 'M:UNMUTE' : 'M:MUTE';
    drawEngine.drawText(
      `WASD/ARROWS MOVE   SPACE ACT   P PAUSE   ${audioLabel}   F FULLSCREEN`,
      xCenter,
      barY + barH / 2,
      colors.blue0,
      1,
      1,
      2,
      1,
      drawEngine.ctx3,
    );

    this.updateControls();
  }

  updateControls() {
    if (controls.muteJustPressed) {
      toggleMuted();
    }
    if (controls.fullscreenJustPressed) {
      toggleFullscreen();
    }
    if (controls.confirmJustPressed || controls.actionJustPressed || controls.consumeClick()) {
      menuConfirm();
      gameStateMachine.setState(new GameState());
    }
  }
}

export const menuState = new MenuState();
