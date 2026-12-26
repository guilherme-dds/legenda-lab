import { canvasFont, type CaptionStyle } from '../core/caption-style';
import { findCaptionAt } from '../core/captions';
import type { Size } from '../core/frame';
import type { Caption } from '../core/types';
import { animateWord, spokenWordIndex, type WordLook } from '../core/word-animation';
import { layoutCaption } from './layout-caption';

type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const STILL: WordLook = { opacity: 1, scale: 1 };
/** Blur radii as fractions of the font size: a bright halo by the letters and a wide soft one. */
const GLOW_RADII = [0.25, 1];

/**
 * Draws the caption active at `time` over whatever is on the canvas. The preview and the export
 * both call this, and every measure derives from the frame size, so they look the same.
 */
export function drawCaption(
  ctx: Context2D,
  frame: Size,
  captions: readonly Caption[],
  style: CaptionStyle,
  time: number,
): void {
  const caption = findCaptionAt(captions, time);
  if (!caption) return;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  const requestedSize = Math.min(frame.width, frame.height) * style.size;
  ctx.font = canvasFont(style.font, requestedSize);
  const texts = caption.words.map(({ text }) => (style.uppercase ? text.toLocaleUpperCase() : text));
  const { words, fontSize } = layoutCaption(texts, frame, {
    fontSize: requestedSize,
    position: style.position,
    measure: (text) => ctx.measureText(text).width,
  });
  ctx.font = canvasFont(style.font, fontSize);
  ctx.lineWidth = fontSize * style.outline;
  ctx.strokeStyle = style.outlineColor;

  const spoken = style.highlightColor ? spokenWordIndex(caption, time) : -1;
  // One layer at a time, or the outline and glow of a word would cover its neighbours.
  const layers: ((text: string, color: string) => void)[] = [];
  if (style.glow > 0) {
    layers.push((text, color) => {
      // Only the shadow lands on the frame. Text drawn along with it would add up with the
      // fill and spoil the opacity of words that are fading.
      const away = frame.width * 2;
      ctx.globalAlpha *= style.glow;
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowOffsetX = away;
      const { a: scale } = ctx.getTransform();
      for (const radius of GLOW_RADII) {
        ctx.shadowBlur = fontSize * radius;
        ctx.fillText(text, -away / scale, 0);
      }
    });
  }
  if (style.outline > 0) layers.push((text) => ctx.strokeText(text, 0, 0));
  layers.push((text, color) => {
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
  });

  for (const drawLayer of layers) {
    words.forEach(({ text, x, y }, index) => {
      const { opacity, scale } = style.animated ? animateWord(caption, index, time) : STILL;
      if (opacity <= 0) return;
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      drawLayer(text, (index === spoken && style.highlightColor) || style.color);
      ctx.restore();
    });
  }
  ctx.restore();
}
