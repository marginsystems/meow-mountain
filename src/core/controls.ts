import { drawEngine } from './draw-engine';

const enum XboxControllerButton {
  A,
  B,
  X,
  Y,
  LeftBumper,
  RightBumper,
  LeftTrigger,
  RightTrigger,
  Select,
  Start,
  L3,
  R3,
  DpadUp,
  DpadDown,
  DpadLeft,
  DpadRight,
}

const PREVENT_SCROLL_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
]);

export interface CanvasClick {
  x: number;
  y: number;
}

class Controls {
  isUp = false;
  isDown = false;
  isLeft = false;
  isRight = false;
  isConfirm = false;
  isEscape = false;
  isPause = false;
  isMute = false;
  isRestart = false;
  isFullscreen = false;
  isAction1 = false;
  isMoving = false;
  inputDirection: DOMPoint;

  keyMap: Map<string, boolean> = new Map();
  previousState = {
    isUp: false,
    isDown: false,
    isConfirm: false,
    isEscape: false,
    isPause: false,
    isMute: false,
    isRestart: false,
    isFullscreen: false,
    isAction1: false,
  };

  private virtualDirs = { up: false, down: false, left: false, right: false };
  private virtualAct = false;
  private virtualPause = false;
  private pendingClick: CanvasClick | null = null;

  constructor() {
    document.addEventListener('keydown', (event) => this.toggleKey(event, true));
    document.addEventListener('keyup', (event) => this.toggleKey(event, false));
    window.addEventListener('blur', () => {
      this.keyMap.clear();
      this.virtualDirs = { up: false, down: false, left: false, right: false };
      this.virtualAct = false;
      this.virtualPause = false;
    });
    this.inputDirection = new DOMPoint();
    this.bindPointerAndTouch();
  }

  private bindPointerAndTouch() {
    const stage = document.getElementById('stage') || document.body;
    stage.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement)?.closest('#touch-ui')) return;
      const rect = c3.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = ((e.clientX - rect.left) / rect.width) * drawEngine.canvasWidth;
      const y = ((e.clientY - rect.top) / rect.height) * drawEngine.canvasHeight;
      this.pendingClick = { x, y };
    });

    const buttons = document.querySelectorAll<HTMLButtonElement>('#touch-ui [data-dir], #touch-ui [data-action]');
    buttons.forEach((btn) => {
      const dir = btn.dataset.dir as keyof typeof this.virtualDirs | undefined;
      const action = btn.dataset.action;

      const setDown = (down: boolean) => {
        btn.classList.toggle('is-down', down);
        if (dir && dir in this.virtualDirs) this.virtualDirs[dir] = down;
        if (action === 'act') this.virtualAct = down;
        if (action === 'pause') this.virtualPause = down;
      };

      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        try { btn.setPointerCapture(e.pointerId); } catch { /* ignore */ }
        setDown(true);
      });
      const up = (e: Event) => {
        e.preventDefault();
        setDown(false);
      };
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('lostpointercapture', up);
    });
  }

  consumeClick(): CanvasClick | null {
    const click = this.pendingClick;
    this.pendingClick = null;
    return click;
  }

  peekClick(): CanvasClick | null {
    return this.pendingClick;
  }

  clearClick() {
    this.pendingClick = null;
  }

  queryController() {
    this.previousState.isUp = this.isUp;
    this.previousState.isDown = this.isDown;
    this.previousState.isConfirm = this.isConfirm;
    this.previousState.isEscape = this.isEscape;
    this.previousState.isPause = this.isPause;
    this.previousState.isMute = this.isMute;
    this.previousState.isRestart = this.isRestart;
    this.previousState.isFullscreen = this.isFullscreen;
    this.previousState.isAction1 = this.isAction1;

    let gamepad: Gamepad | null = null;
    try {
      const pads = navigator.getGamepads?.();
      gamepad = pads ? pads[0] ?? null : null;
    } catch {
      gamepad = null;
    }
    const isButtonPressed = (button: XboxControllerButton) => Boolean(gamepad?.buttons[button]?.pressed);
    const axisX = gamepad?.axes[0] ?? 0;
    const axisY = gamepad?.axes[1] ?? 0;

    const leftVal = (
      this.keyMap.get('KeyA')
      || this.keyMap.get('KeyQ')
      || this.keyMap.get('ArrowLeft')
      || this.virtualDirs.left
      || isButtonPressed(XboxControllerButton.DpadLeft)
      || axisX < -0.35
    ) ? -1 : 0;
    const rightVal = (
      this.keyMap.get('KeyD')
      || this.keyMap.get('ArrowRight')
      || this.virtualDirs.right
      || isButtonPressed(XboxControllerButton.DpadRight)
      || axisX > 0.35
    ) ? 1 : 0;
    const upVal = (
      this.keyMap.get('KeyW')
      || this.keyMap.get('KeyZ')
      || this.keyMap.get('ArrowUp')
      || this.virtualDirs.up
      || isButtonPressed(XboxControllerButton.DpadUp)
      || axisY < -0.35
    ) ? -1 : 0;
    const downVal = (
      this.keyMap.get('KeyS')
      || this.keyMap.get('ArrowDown')
      || this.virtualDirs.down
      || isButtonPressed(XboxControllerButton.DpadDown)
      || axisY > 0.35
    ) ? 1 : 0;

    this.inputDirection.x = (leftVal + rightVal) || 0;
    this.inputDirection.y = (upVal + downVal) || 0;

    const deadzone = 0.1;
    if (Math.hypot(this.inputDirection.x, this.inputDirection.y) < deadzone) {
      this.inputDirection.x = 0;
      this.inputDirection.y = 0;
    }

    this.isUp = this.inputDirection.y < 0;
    this.isDown = this.inputDirection.y > 0;
    this.isLeft = this.inputDirection.x < 0;
    this.isRight = this.inputDirection.x > 0;
    this.isMoving = this.inputDirection.x !== 0 || this.inputDirection.y !== 0;
    this.isConfirm = Boolean(this.keyMap.get('Enter')) || isButtonPressed(XboxControllerButton.Start);
    this.isEscape = Boolean(this.keyMap.get('Escape')) || isButtonPressed(XboxControllerButton.Select);
    this.isPause = Boolean(this.keyMap.get('KeyP')) || this.isEscape || this.virtualPause;
    this.isMute = Boolean(this.keyMap.get('KeyM'));
    this.isRestart = Boolean(this.keyMap.get('KeyR'));
    this.isFullscreen = Boolean(this.keyMap.get('KeyF'));
    this.isAction1 = Boolean(this.keyMap.get('Space')) || this.virtualAct || isButtonPressed(XboxControllerButton.A);
  }

  get pauseJustPressed(): boolean {
    return this.isPause && !this.previousState.isPause;
  }

  get muteJustPressed(): boolean {
    return this.isMute && !this.previousState.isMute;
  }

  get restartJustPressed(): boolean {
    return this.isRestart && !this.previousState.isRestart;
  }

  get fullscreenJustPressed(): boolean {
    return this.isFullscreen && !this.previousState.isFullscreen;
  }

  get confirmJustPressed(): boolean {
    return this.isConfirm && !this.previousState.isConfirm;
  }

  get actionJustPressed(): boolean {
    return this.isAction1 && !this.previousState.isAction1;
  }

  private toggleKey(event: KeyboardEvent, isPressed: boolean) {
    if (PREVENT_SCROLL_KEYS.has(event.code)) {
      event.preventDefault();
    }
    this.keyMap.set(event.code, isPressed);
  }
}

export const controls = new Controls();
