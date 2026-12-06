import { createGameStateMachine, gameStateMachine } from './game-state-machine';
import { controls } from '@/core/controls';
import { drawEngine } from './core/draw-engine';
import { updateTimeEvents } from './core/timer';
import { menuState } from './game-states/menu.state';
import { isActiveGamePaused } from './game-states/game.state';
import { emit } from './core/event';
import { GameEvent } from './game/event-manifest';

const favicon = document.querySelector<HTMLLinkElement>('link[type="image/x-icon"]');
if (favicon) {
  favicon.href =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='85'%3E%F0%9F%90%B1%3C/text%3E%3C/svg%3E";
}

let previousTime = 0;

window.addEventListener('blur', () => {
  emit(GameEvent.PAUSE);
});

function tick(now: number) {
  requestAnimationFrame(tick);

  if (previousTime === 0) {
    previousTime = now;
  }
  const rawDelta = now - previousTime;
  previousTime = now;
  const delta = Math.min(Math.max(rawDelta, 0), 100);

  drawEngine.clear();

  const state = gameStateMachine.getState();
  controls.queryController();
  state.onUpdate(delta);

  if (!isActiveGamePaused()) {
    updateTimeEvents(delta);
  }
}

createGameStateMachine(menuState);
window.OWA?.ready?.();
requestAnimationFrame(tick);
