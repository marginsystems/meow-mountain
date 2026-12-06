import { State } from '@/core/state';
import { drawEngine } from '@/core/draw-engine';
import { Player } from '@/game/entities/player';
import { GameMap } from '@/game/game-map';
import { HUD } from '@/game/hud';
import { Actions } from '@/game/actions';
import { GameData } from '@/game/game-data';
import { GameStory } from '@/game/game-story';
import { addTimeEvent, clearTimers } from '@/core/timer';
import musicPlayer from '@/core/music-player';
import { clearEvents, emit, on } from '@/core/event';
import { GameEvent } from '@/game/event-manifest';
import { gameStateMachine } from '@/game-state-machine';
import { menuState } from './menu.state';
import { MAX_LIVES, MAX_MAGIC } from '@/game/constants';
import { GameAssets } from '@/game/game-assets';
import { highRepair, isMuted, menuConfirm, toggleMuted } from '@/core/audio';
import { MagicCircleAnimation } from '@/game/entities/magic-animation';
import { colors } from '@/core/util/color';
import { controls, type CanvasClick } from '@/core/controls';

interface PauseRect {
  x: number;
  y: number;
  w: number;
  h: number;
  action: 'resume' | 'mute' | 'restart' | 'fullscreen';
}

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

export class GameState implements State {
  map!: GameMap;
  cat!: Player;
  hud!: HUD;
  actions!: Actions;
  gameData!: GameData;
  story!: GameStory;
  playMusic = true;
  zoomOffset = 0;
  cameraFollowsCat = true;
  cameraPos: { x: number; y: number } = { x: 0, y: 0 };
  fadeTimer = 0;
  isFading = false;
  showGameOver = false;
  isPaused = false;
  private leaving = false;

  onLeave() {
    musicPlayer.stop();
    clearTimers();
    clearEvents();
    drawEngine.clearEffects();
    drawEngine.moveCameraLinearly = false;
    drawEngine.ctx4.clearRect(0, 0, c4.width, c4.height);
  }

  onEnter() {
    clearTimers();
    clearEvents();
    drawEngine.clearEffects();
    drawEngine.moveCameraLinearly = false;
    controls.clearClick();

    if (this.playMusic) {
      musicPlayer.start();
    }

    on(GameEvent.ENABLE_SCRATCH, () => {
      musicPlayer.startMelody();
    });

    on(GameEvent.PAUSE, () => {
      if (!this.isPaused && this.gameData.lives > 0 && !this.gameData.win) {
        this.isPaused = true;
        musicPlayer.pause();
      }
    });

    on(GameEvent.UNPAUSE, () => {
      // Keep manual pause screen visible after window refocus until player resumes
    });

    on(GameEvent.GAME_OVER, () => {
      musicPlayer.stop();
      drawEngine.ctx4.clearRect(0, 0, drawEngine.canvasWidth, drawEngine.canvasHeight);
      addTimeEvent(() => {
        this.showGameOver = true;
        controls.clearClick();
      }, 500);
    });

    on(GameEvent.FADE_OUT, () => {
      this.cameraFollowsCat = false;
      this.cameraPos = { x: this.cameraPos.x, y: this.cameraPos.y - 200 };
      drawEngine.moveCameraLinearly = true;
      this.cat.sleeping = true;
      this.fadeTimer = 0;
      this.isFading = true;
      controls.clearClick();
    });

    on(GameEvent.END_SEQUECE_START, () => {
      const interval = 1400;
      const delay = 1000;
      musicPlayer.pause();

      this.map.statues.forEach((statue, i) => {
        addTimeEvent(() => {
          this.cameraFollowsCat = false;
          this.cameraPos = { x: statue.x, y: statue.y };
          drawEngine.setCamera(this.cameraPos.x, this.cameraPos.y, 5, true);
          addTimeEvent(() => {
            statue.img = GameAssets.statueGold;
            statue.maxSpirits = -99;
            statue.spirits.forEach(spirit => spirit.takeDamage(spirit.hp, false));
            highRepair(i);
          }, interval * 0.5);
        }, delay + interval * i);
      });

      addTimeEvent(() => {
        this.cameraFollowsCat = false;
        const obelisk = this.map.obelisk;
        this.cameraPos = { x: obelisk.x, y: obelisk.y };
        drawEngine.setCamera(this.cameraPos.x, this.cameraPos.y, 5, true);

        let time = interval * 1.2;
        addTimeEvent(() => {
          obelisk.img = GameAssets.obeliskGold;
          let repeat = 0;
          addTimeEvent(() => {
            highRepair(this.map.statues.length + (repeat++));
          }, 200, 4);
        }, time);
        time += 200 * 4;
        addTimeEvent(() => {
          obelisk.startAnimation();
        }, time);
        time += MagicCircleAnimation.animationDuration * 1.5;
        addTimeEvent(() => {
          musicPlayer.unpause();
        }, time);
        addTimeEvent(() => {
          emit(GameEvent.GAME_END);
        }, time);
      }, delay + interval * this.map.statues.length);
    });

    this.gameData = new GameData();
    this.map = new GameMap(160, 160, this.gameData);
    this.cat = new Player(60, 85, this.map, this.gameData);
    this.actions = new Actions(this.map, this.cat);
    this.hud = new HUD(this.map, this.cat, this.actions, this.gameData);
    this.story = new GameStory();

    this.map.set(this.cat.col, this.cat.row, this.cat);
    drawEngine.setCamera(this.cat.x, this.cat.y, 20, true);
    drawEngine.cameraLerpSpeed = 0.01;
  }

  private togglePause() {
    if (this.gameData.lives <= 0 || this.isFading) return;
    this.isPaused = !this.isPaused;
    controls.clearClick();
    if (this.isPaused) {
      musicPlayer.pause();
    } else {
      musicPlayer.unpause();
    }
  }

  private restartRun() {
    if (this.leaving) return;
    this.leaving = true;
    this.gameData.reportFinalScore();
    menuConfirm();
    gameStateMachine.setState(new GameState());
  }

  private getPauseButtons(): PauseRect[] {
    const cx = Math.round(drawEngine.canvasWidth / 2);
    const cy = Math.round(drawEngine.canvasHeight / 2);
    const btnW = 340;
    const btnH = 52;
    const startY = cy - 90;
    const gap = 14;
    const actions: PauseRect['action'][] = ['resume', 'mute', 'restart', 'fullscreen'];
    return actions.map((action, idx) => ({
      x: cx - btnW / 2,
      y: startY + idx * (btnH + gap),
      w: btnW,
      h: btnH,
      action,
    }));
  }

  private drawPauseOverlay() {
    const ctx = drawEngine.ctx3;
    const w = drawEngine.canvasWidth;
    const h = drawEngine.canvasHeight;
    const cx = Math.round(w / 2);
    const cy = Math.round(h / 2);

    ctx.fillStyle = 'rgba(19, 40, 43, 0.72)';
    ctx.fillRect(0, 0, w, h);

    const panelW = 430;
    const panelH = 380;
    const px = cx - panelW / 2;
    const py = cy - panelH / 2;

    ctx.fillStyle = colors.black;
    ctx.fillRect(px + 6, py + 6, panelW, panelH);
    ctx.fillStyle = colors.purple4;
    ctx.fillRect(px, py, panelW, panelH);
    ctx.fillStyle = colors.blue6;
    ctx.fillRect(px + 6, py + 6, panelW - 12, panelH - 12);

    drawEngine.drawText('PAUSED', cx, py + 32, colors.blue0, 1, 0, 7, 1, ctx);

    const labels: Record<PauseRect['action'], string> = {
      resume: 'RESUME (P)',
      mute: isMuted() ? 'AUDIO: OFF (M)' : 'AUDIO: ON (M)',
      restart: 'RESTART (R)',
      fullscreen: 'FULLSCREEN (F)',
    };

    for (const btn of this.getPauseButtons()) {
      ctx.fillStyle = colors.purple4;
      ctx.fillRect(btn.x + 3, btn.y + 3, btn.w, btn.h);
      ctx.fillStyle = btn.action === 'resume' ? colors.yellow1 : colors.purple0;
      ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
      drawEngine.drawText(labels[btn.action], btn.x + btn.w / 2, btn.y + btn.h / 2, colors.black, 1, 1, 3, 1, ctx);
    }
  }

  private handlePauseClick(click: CanvasClick) {
    for (const btn of this.getPauseButtons()) {
      if (click.x >= btn.x && click.x <= btn.x + btn.w && click.y >= btn.y && click.y <= btn.y + btn.h) {
        if (btn.action === 'resume') this.togglePause();
        else if (btn.action === 'mute') toggleMuted();
        else if (btn.action === 'restart') this.restartRun();
        else if (btn.action === 'fullscreen') toggleFullscreen();
        return;
      }
    }
  }

  private drawSummaryCard(title: string, accent: string, subtitle: string) {
    const ctx = drawEngine.ctx3;
    const w = drawEngine.canvasWidth;
    const h = drawEngine.canvasHeight;
    const cx = Math.round(w / 2);
    const panelW = 540;
    const panelH = 260;
    const px = cx - panelW / 2;
    const py = Math.round(h * 0.54);

    ctx.fillStyle = colors.black;
    ctx.fillRect(px + 6, py + 6, panelW, panelH);
    ctx.fillStyle = colors.purple4;
    ctx.fillRect(px, py, panelW, panelH);
    ctx.fillStyle = colors.purple0;
    ctx.fillRect(px + 6, py + 6, panelW - 12, panelH - 12);

    drawEngine.drawText(title, cx, py + 28, accent, 1, 0, 5, 1, ctx);
    const secs = Math.floor(this.gameData.runTimeMs / 1000);
    const mins = Math.floor(secs / 60);
    const rem = String(secs % 60).padStart(2, '0');
    drawEngine.drawText(`SCORE: ${this.gameData.score}   BEST: ${this.gameData.bestScore}`, cx, py + 84, colors.black, 1, 0, 3, 1, ctx);
    drawEngine.drawText(`SPIRITS: ${this.gameData.spiritsExorcised}   ALTARS: ${this.gameData.maxMagic}/${MAX_MAGIC}   TIME: ${mins}:${rem}`, cx, py + 124, colors.blue5, 1, 0, 3, 1, ctx);
    drawEngine.drawText(subtitle, cx, py + 190, colors.purple4, 1, 0, 3, 1, ctx);
  }

  onUpdate(timeElapsed: number) {
    // Global hotkeys
    if (controls.muteJustPressed) {
      toggleMuted();
    }
    if (controls.fullscreenJustPressed) {
      toggleFullscreen();
    }
    if (controls.pauseJustPressed) {
      this.togglePause();
    }
    if (controls.restartJustPressed && (this.isPaused || this.showGameOver || this.isFading || !this.gameData.cutscene)) {
      this.restartRun();
      return;
    }

    const zoom = 5 + this.zoomOffset + (MAX_LIVES - this.gameData.lives) / MAX_LIVES;

    if (this.cameraFollowsCat) {
      drawEngine.setCamera(this.cat.x, this.cat.y, zoom);
      this.cameraPos = { x: this.cat.x, y: this.cat.y };
    } else {
      drawEngine.cameraLerpSpeed = 0.01;
      drawEngine.setCamera(this.cameraPos.x, this.cameraPos.y, 7);
    }

    if (!this.isPaused) {
      drawEngine.updateCamera();
      drawEngine.updateEffects(timeElapsed);

      if (this.gameData.lives > 0) {
        if (!this.gameData.cutscene) {
          this.actions.update();
        }
        this.map.update(timeElapsed, this.gameData.cutscene);
        this.hud.update(timeElapsed);
        this.gameData.update(timeElapsed);
      }
      this.story.update(timeElapsed);
    }

    if (this.gameData.lives > 0 && !this.gameData.win) {
      this.map.draw(drawEngine.cameraX, drawEngine.cameraY);
      this.hud.draw();
      drawEngine.drawEffects();
    } else {
      if (this.gameData.lives > 0) {
        this.map.draw(drawEngine.cameraX, drawEngine.cameraY);
        this.hud.draw();
      }
      if (!this.isPaused) {
        this.cat.updateAnimation(timeElapsed);
      }
      this.cat.draw();
      drawEngine.drawEffects();

      if (this.showGameOver) {
        this.drawSummaryCard('YOU RAN OUT OF LIVES', colors.purple3, '> PRESS SPACE OR CLICK TO PLAY AGAIN');
        if (controls.actionJustPressed || controls.confirmJustPressed || controls.consumeClick()) {
          this.restartRun();
          return;
        }
      }
    }

    if (this.isFading) {
      if (!this.isPaused) {
        this.fadeTimer += timeElapsed;
      }
      const alpha = Math.min(230, Math.floor((this.fadeTimer / 4000) * 230));
      const alphaHex = alpha.toString(16).padStart(2, '0');
      drawEngine.ctx3.fillStyle = colors.green3 + alphaHex;
      drawEngine.ctx3.fillRect(0, 0, drawEngine.canvasWidth, drawEngine.canvasHeight);

      if (this.fadeTimer > 1200) {
        this.drawSummaryCard('VALLEY RESTORED!', colors.blue5, '> PRESS SPACE OR CLICK TO PLAY AGAIN');
        if (controls.actionJustPressed || controls.confirmJustPressed || controls.consumeClick()) {
          this.restartRun();
          return;
        }
      }
    }

    if (this.isPaused) {
      this.drawPauseOverlay();
      const click = controls.consumeClick();
      if (click) this.handlePauseClick(click);
    } else if (!this.gameData.cutscene && !this.showGameOver && !this.isFading) {
      // Allow clicking top-right pause badge during gameplay
      const click = controls.consumeClick();
      if (click) {
        const scoreTop = this.hud.renderMagic ? 60 : 16;
        if (click.x >= drawEngine.canvasWidth - 64 && click.y >= scoreTop && click.y <= scoreTop + 34) {
          this.togglePause();
        }
      }
    }

    drawEngine.resetCamera();
  }
}

export const isActiveGamePaused = (): boolean => {
  const s = gameStateMachine.getState();
  return s instanceof GameState && s.isPaused;
};

// Keep menuState import available for future menu navigation
export { menuState };
