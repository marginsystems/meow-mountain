import { GameAssets } from '@/game/game-assets';
import { drawText } from './font';
import { colors } from './util/color';
import { getCtx } from './util/canvas';

interface FloatingText {
  text: string;
  worldX: number;
  worldY: number;
  color: string;
  size: number;
  elapsed: number;
  duration: number;
}

const makeCircle = (
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
  skew = 0,
) => {
  for (let y = -radiusY; y <= radiusY; y++) {
    const normalizedY = y / radiusY;
    const halfWidth = Math.round(radiusX * Math.sqrt(1 - normalizedY * normalizedY));

    if (halfWidth > 0) {
      const offset = Math.round(skew * Math.abs(y));
      const currentY = centerY + y;

      if (y >= 0) {
        ctx.rect(centerX - halfWidth - offset, currentY, halfWidth * 2, 1);
      } else {
        ctx.rect(centerX - halfWidth + offset, currentY, halfWidth * 2, 1);
      }
    }
  }
};

class DrawEngine {
  ctx1: CanvasRenderingContext2D;
  ctx2: CanvasRenderingContext2D;
  ctx3: CanvasRenderingContext2D;
  ctx4: CanvasRenderingContext2D;

  // Canvas dimensions (cached for performance)
  canvasWidth = 1600;
  canvasHeight = 900;
  resizeGeneration = 0;

  // Camera properties
  cameraX = 0;
  cameraY = 0;
  zoom = 1;
  targetCameraX = 0;
  targetCameraY = 0;
  targetZoom = 1;
  cameraLerpSpeed = 0.08;
  moveCameraLinearly = false;

  // Screen shake & hit feedback
  private shakeTimer = 0;
  private shakeDuration = 1;
  private shakeIntensity = 0;
  private shakeX = 0;
  private shakeY = 0;
  private damageFlash = 0;
  private floatingTexts: FloatingText[] = [];

  constructor() {
    this.ctx1 = getCtx(c1);
    this.ctx2 = getCtx(c2);
    this.ctx3 = getCtx(c3);
    this.ctx4 = getCtx(c4);
    GameAssets.initialize();
    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());
    window.addEventListener('orientationchange', () => this.resizeCanvas());
  }

  resizeCanvas() {
    const vw = Math.max(320, window.innerWidth || 1280);
    const vh = Math.max(240, window.innerHeight || 720);
    const aspect = vw / vh;
    let gameWidth: number;
    let gameHeight: number;

    if (aspect >= 1) {
      gameHeight = 900;
      gameWidth = Math.round(gameHeight * Math.min(2.35, Math.max(1, aspect)));
    } else {
      gameWidth = 900;
      gameHeight = Math.round(gameWidth * Math.min(2.0, 1 / aspect));
    }

    if (gameWidth === this.canvasWidth && gameHeight === this.canvasHeight && this.resizeGeneration > 0) {
      return;
    }

    this.canvasWidth = gameWidth;
    this.canvasHeight = gameHeight;
    this.resizeGeneration++;

    const ctxs: CanvasRenderingContext2D[] = [this.ctx1, this.ctx2, this.ctx3, this.ctx4];
    for (const ctx of ctxs) {
      // eslint-disable-next-line id-denylist
      ctx.canvas.width = gameWidth;
      // eslint-disable-next-line id-denylist
      ctx.canvas.height = gameHeight;
      ctx.imageSmoothingEnabled = false;
    }
  }

  triggerShake(intensity: number, durationMs = 200) {
    if (intensity >= this.shakeIntensity || this.shakeTimer <= 0) {
      this.shakeIntensity = intensity;
      this.shakeDuration = Math.max(1, durationMs);
      this.shakeTimer = durationMs;
    }
  }

  triggerDamageFlash(strength = 0.42) {
    this.damageFlash = Math.max(this.damageFlash, strength);
  }

  addFloatingText(text: string, worldX: number, worldY: number, color = colors.yellow0, size = 4, duration = 1100) {
    this.floatingTexts.push({ text, worldX, worldY, color, size, elapsed: 0, duration });
  }

  clearEffects() {
    this.shakeTimer = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.damageFlash = 0;
    this.floatingTexts = [];
  }

  updateEffects(delta: number) {
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - delta);
      const decay = this.shakeTimer / this.shakeDuration;
      const mag = this.shakeIntensity * decay;
      this.shakeX = Math.round((Math.random() * 2 - 1) * mag);
      this.shakeY = Math.round((Math.random() * 2 - 1) * mag);
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }

    if (this.damageFlash > 0) {
      this.damageFlash = Math.max(0, this.damageFlash - delta / 550);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.elapsed += delta;
      if (ft.elapsed >= ft.duration) {
        this.floatingTexts.splice(i, 1);
      }
    }
  }

  drawEffects() {
    if (this.damageFlash > 0) {
      const ctx = this.ctx3;
      const border = 26;
      ctx.save();
      ctx.fillStyle = `rgba(179, 77, 146, ${(this.damageFlash * 0.75).toFixed(3)})`;
      ctx.fillRect(0, 0, this.canvasWidth, border);
      ctx.fillRect(0, this.canvasHeight - border, this.canvasWidth, border);
      ctx.fillRect(0, border, border, this.canvasHeight - border * 2);
      ctx.fillRect(this.canvasWidth - border, border, border, this.canvasHeight - border * 2);
      ctx.restore();
    }

    for (const ft of this.floatingTexts) {
      const progress = ft.elapsed / ft.duration;
      const pos = this.worldToScreen(ft.worldX, ft.worldY, this.zoom);
      const riseY = Math.round(progress * 44);
      const alpha = progress > 0.7 ? Math.max(0, 1 - (progress - 0.7) / 0.3) : 1;
      this.ctx3.save();
      this.ctx3.globalAlpha = alpha;
      this.drawText(ft.text, pos.x + 2, pos.y - riseY + 2, colors.black, 1, 1, ft.size, 1, this.ctx3);
      this.drawText(ft.text, pos.x, pos.y - riseY, ft.color, 1, 1, ft.size, 1, this.ctx3);
      this.ctx3.restore();
    }
  }

  // eslint-disable-next-line class-methods-use-this
  drawCircumference(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    radiusX: number,
    radiusY: number,
    color: string,
    strokeWidth: number,
  ) {
    ctx.save();
    ctx.beginPath();
    makeCircle(ctx, centerX, centerY, radiusX, radiusY);
    makeCircle(ctx, centerX, centerY, radiusX - strokeWidth, radiusY - strokeWidth);
    ctx.clip('evenodd');
    ctx.beginPath();
    ctx.fillStyle = color;
    ctx.fillRect(centerX - radiusX, centerY - radiusY, radiusX * 2, radiusY * 2);
    ctx.fill();
    ctx.restore();
  }

  drawText(
    text: string,
    x: number,
    y: number,
    color?: string,
    textAlign = 0,
    textBaseline = 0,
    size = 2,
    space = 1,
    context?: CanvasRenderingContext2D,
  ) {
    drawText(context || this.ctx1, text, x, y, color, textAlign, textBaseline, size, space);
  }

  static drawImage(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    x: number,
    y: number,
    mirrored?: boolean,
    imgWidth?: number,
    imgWeight?: number,
  ) {
    if (mirrored) {
      ctx.save();
      ctx.scale(-1, 1);
      x = -x - (imgWidth ?? img.width);
    }
    ctx.drawImage(
      img,
      x,
      y,
      imgWidth ?? img.width,
      imgWeight ?? img.height,
    );
    if (mirrored) {
      ctx.restore();
    }
  }

  drawBackgroundImage(
    img: HTMLImageElement,
    x: number,
    y: number,
    mirrored?: boolean,
    imgWidth?: number,
    imgHeight?: number,
  ) {
    DrawEngine.drawImage(this.ctx1, img, x, y, mirrored, imgWidth, imgHeight);
  }

  setCamera(x: number, y: number, zoom: number = 1, immediate = false) {
    this.targetCameraX = x;
    this.targetCameraY = y;
    this.targetZoom = zoom;
    const cx = this.canvasWidth / 2 - 32 + this.shakeX;
    const cy = this.canvasHeight / 2 - 64 + this.shakeY;
    if (immediate) {
      this.cameraX = x;
      this.cameraY = y;
      this.zoom = zoom;
    }
    this.ctx1.setTransform(
      this.zoom, 0, 0, this.zoom,
      cx - this.cameraX * this.zoom,
      cy - this.cameraY * this.zoom,
    );
  }

  updateCamera() {
    if (this.moveCameraLinearly) {
      const deltaX = this.targetCameraX - this.cameraX;
      const deltaY = this.targetCameraY - this.cameraY;
      const deltaZoom = this.targetZoom - this.zoom;
      const step = this.cameraLerpSpeed * 10;

      if (Math.abs(deltaX) < 0.01) {
        this.cameraX = this.targetCameraX;
      } else {
        this.cameraX += Math.sign(deltaX) * Math.min(Math.abs(deltaX), step);
      }

      if (Math.abs(deltaY) < 0.01) {
        this.cameraY = this.targetCameraY;
      } else {
        this.cameraY += Math.sign(deltaY) * Math.min(Math.abs(deltaY), step);
      }

      if (Math.abs(deltaZoom) < 0.02) {
        this.zoom = this.targetZoom;
      } else {
        this.zoom += Math.sign(deltaZoom) * Math.min(Math.abs(deltaZoom), step * 0.1);
      }
    } else {
      this.cameraX += (this.targetCameraX - this.cameraX) * this.cameraLerpSpeed;
      if (Math.abs(this.targetCameraX - this.cameraX) < 0.01) {
        this.cameraX = this.targetCameraX;
      }
      this.cameraY += (this.targetCameraY - this.cameraY) * this.cameraLerpSpeed;
      if (Math.abs(this.targetCameraY - this.cameraY) < 0.01) {
        this.cameraY = this.targetCameraY;
      }
      this.zoom += (this.targetZoom - this.zoom) * this.cameraLerpSpeed;
      if (Math.abs(this.targetZoom - this.zoom) < 0.02) {
        this.zoom = this.targetZoom;
      }
    }
  }

  resetCamera() {
    this.ctx1.setTransform(1, 0, 0, 1, 0, 0);
  }

  clear() {
    this.resetCamera();
    this.ctx1.clearRect(0, 0, this.canvasWidth, this.canvasHeight);
    this.ctx1.fillStyle = colors.green3;
    this.ctx1.fillRect(0, 0, this.canvasWidth, this.canvasHeight);
    this.ctx2.clearRect(0, 0, this.canvasWidth, this.canvasHeight);
    this.ctx3.clearRect(0, 0, this.canvasWidth, this.canvasHeight);
  }

  worldToScreen(worldX: number, worldY: number, zoom: number = 7): { x: number; y: number } {
    const cx = this.canvasWidth / 2 - 32 + this.shakeX;
    const cy = this.canvasHeight / 2 - 64 + this.shakeY;

    return {
      x: cx + (worldX - this.cameraX) * zoom,
      y: cy + (worldY - this.cameraY) * zoom,
    };
  }
}

export const drawEngine = new DrawEngine();
