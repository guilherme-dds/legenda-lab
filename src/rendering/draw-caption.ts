import { findCaptionAt } from '../core/captions';
import type { Caption } from '../core/types';

type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Size = { width: number; height: number };

function wrapLines(ctx: Context2D, words: readonly string[], maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Draws the caption active at `time` over whatever is on the canvas. Every measure derives
 * from the frame size, so the preview and the export look the same at any resolution.
 */
export function drawCaption(
  ctx: Context2D,
  { width, height }: Size,
  captions: readonly Caption[],
  time: number,
): void {
  const caption = findCaptionAt(captions, time);
  if (!caption) return;

  const fontSize = Math.round(Math.min(width, height) * 0.075);
  const lineHeight = fontSize * 1.2;

  ctx.save();
  ctx.font = `800 ${fontSize}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = fontSize * 0.2;
  ctx.strokeStyle = '#000';
  ctx.fillStyle = '#fff';

  const lines = wrapLines(ctx, caption.words.map((word) => word.text), width * 0.85);
  const firstLineY = height * 0.72 - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, index) => {
    const y = firstLineY + index * lineHeight;
    ctx.strokeText(line, width / 2, y);
    ctx.fillText(line, width / 2, y);
  });
  ctx.restore();
}
