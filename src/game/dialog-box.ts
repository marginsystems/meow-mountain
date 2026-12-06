import { drawEngine } from '@/core/draw-engine';
import { on } from '@/core/event';
import { StoryEngineEvent } from '@/core/story-engine';
import { colors } from '@/core/util/color';

export class DialogBox {
  dialog: string | null = null;

  constructor() {
    on(StoryEngineEvent.STORY_DIALOG, (dialog) => {
      this.dialog = dialog;
    });

    on(StoryEngineEvent.STORY_STATE_EXIT, () => {
      this.dialog = null;
    });
  }

  draw() {
    if (this.dialog) {
      const boxHeight = 160;
      const margin = 20;
      const maxWidth = Math.min(980, c3.width - boxHeight - margin * 3);
      const boxWidth = Math.max(460, maxWidth);
      const x = margin;
      const y = c3.height - boxHeight - margin;
      drawEngine.ctx3.fillStyle = colors.purple4;
      drawEngine.ctx3.fillRect(x + 5, y + 5, boxWidth, boxHeight);
      drawEngine.ctx3.fillStyle = colors.purple0;
      drawEngine.ctx3.fillRect(x, y, boxWidth - 5, boxHeight - 5);

      this.dialog.split('\n').forEach((line, i) => {
        drawEngine.drawText(
          line,
          x + margin * 2,
          y + margin * 1.8 + i * 40,
          line[0] === '>' ? colors.purple4 : colors.black,
          0,
          0,
          5,
          1,
          drawEngine.ctx3,
        );
      });

      drawEngine.drawText(
        'press (space) or click to continue',
        x + boxWidth - margin,
        y + boxHeight - margin,
        colors.purple4,
        2,
        2,
        3,
        1,
        drawEngine.ctx3,
      );
    }
  }
}
