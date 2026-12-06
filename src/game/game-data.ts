import { emit, on } from '@/core/event';
import { MAX_LIVES, MAX_MAGIC, NOTIFICATION_DURATION } from './constants';
import { SceneProps } from './game-story';
import { GameEvent } from './event-manifest';
import { addTimeEvent } from '@/core/timer';
import { heal, hissAndSpit, scoreChime } from '@/core/audio';
import { drawEngine } from '@/core/draw-engine';
import { colors } from '@/core/util/color';

interface Goal {
  label: string;
  time: number;
}

const BEST_SCORE_KEY = 'mm_arcade_pb';

export class GameData {
  cutscene = false;
  lives = MAX_LIVES;
  maxMagic = 0;
  magic = 0;
  superstition = 0;
  goals: Goal[] = [];
  hasClearedIntro = false;
  win = false;

  // Arcade scoring & run stats
  score = 0;
  bestScore = 0;
  spiritsExorcised = 0;
  runTimeMs = 0;
  private reportedFinal = false;

  constructor() {
    try {
      const saved = Number(window.localStorage?.getItem(BEST_SCORE_KEY) || '0');
      if (Number.isFinite(saved) && saved > 0) this.bestScore = Math.floor(saved);
    } catch {
      this.bestScore = 0;
    }

    on(GameEvent.SCARED, () => {
      this.superstition = Math.min(1, this.superstition + 0.01);
    });

    on(GameEvent.CUTSCENE_START, () => {
      this.cutscene = true;
    });

    on(GameEvent.CUTSCENE_END, (scene: SceneProps) => {
      this.cutscene = false;
      if (scene.goals) {
        scene.goals.forEach(goal => {
          this.goals.push({
            label: goal,
            time: NOTIFICATION_DURATION,
          });
        });
      }
    });

    on(GameEvent.SPIRIT_EXORCISED, (info: { level: number; x: number; y: number }) => {
      this.spiritsExorcised++;
      const pts = 100 * ((info?.level ?? 0) + 1);
      this.addScore(pts, info?.x, info?.y, `+${pts}`, colors.yellow1);
      // Report first exorcism checkpoint so players earn a real score in the first minute
      if (this.spiritsExorcised === 1 || this.spiritsExorcised % 5 === 0) {
        window.OWA?.score?.(this.score, { unit: 'pts', checkpoint: true });
      }
    });

    on(GameEvent.PENTAGRAM_CAST, (pos: { x: number; y: number }) => {
      this.addScore(150, pos?.x, (pos?.y ?? 0) - 10, 'CORNERED +150', colors.blue0);
    });

    on(GameEvent.FIELD_CLEARED, (pos: { x: number; y: number }) => {
      this.addScore(10, pos?.x, pos?.y, '+10', colors.green0);
    });

    on(GameEvent.ALTAR_STRIKE, () => {
      this.addScore(25);
    });

    on(GameEvent.ATTACK_PLAYER, (level: number) => {
      this.lives -= (level + 1) / 3;
      this.lives = Math.round(this.lives * 3) / 3;
      this.lives = Math.round(this.lives * 10) / 10;
      hissAndSpit();
      if (this.lives <= 0) {
        this.lives = 0;
        this.reportFinalScore();
        emit(GameEvent.GAME_OVER);
      }
    });

    on(GameEvent.STATUE_RESTORED, (info: { x?: number; y?: number } | number) => {
      this.maxMagic = Math.min(MAX_MAGIC, this.maxMagic + 1);
      this.magic = this.maxMagic;
      this.heal();
      scoreChime();
      const pos = typeof info === 'object' && info ? info : {};
      this.addScore(500, pos.x, pos.y, '+500 ALTAR', colors.yellow0);
      window.OWA?.score?.(this.score, { unit: 'pts', checkpoint: true });
      emit(GameEvent.NEXT_STATUE_DIALOG, this.maxMagic);
    });

    on(GameEvent.GAME_END, () => {
      if (!this.win) {
        this.win = true;
        const stealthBonus = Math.round(1000 * (1 - this.superstition));
        const vitalityBonus = Math.round(200 * this.lives);
        this.addScore(2000 + stealthBonus + vitalityBonus);
        this.reportFinalScore(true);
      }
    });

    on(GameEvent.SLEEP, () => {
      this.heal();
    });
  }

  private addScore(points: number, worldX?: number, worldY?: number, label?: string, color = colors.yellow0) {
    if (points <= 0) return;
    this.score += points;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      try {
        window.localStorage?.setItem(BEST_SCORE_KEY, String(this.bestScore));
      } catch {
        // ignore storage errors
      }
    }
    if (label && typeof worldX === 'number' && typeof worldY === 'number') {
      drawEngine.addFloatingText(label, worldX + 6, worldY - 4, color, 4);
    }
  }

  reportFinalScore(victory = false) {
    if (this.reportedFinal) return;
    if (this.score > 0) {
      this.reportedFinal = true;
      window.OWA?.score?.(this.score, { unit: 'pts' });
      if (victory && this.runTimeMs >= 1000) {
        window.OWA?.score?.(Math.round(this.runTimeMs), { board: 'speedrun', unit: 'ms' });
      }
    }
  }

  heal() {
    let i = 0;
    for (let lives = Math.floor(this.lives) + 1; lives <= MAX_LIVES; lives++) {
      addTimeEvent(() => {
        if (this.lives > 0 && this.lives < lives) {
          this.lives = lives;
          heal();
        }
      }, 250 + 400 * (i++));
    }
  }

  update(timeElapsed: number) {
    if (this.lives > 0 && !this.win) {
      this.runTimeMs += timeElapsed;
    }
    this.goals.forEach(goal => goal.time -= timeElapsed);
  }

  getLevel() {
    return this.superstition * 4 + this.maxMagic;
  }
}
