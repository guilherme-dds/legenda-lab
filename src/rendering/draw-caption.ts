import { canvasFont, type CaptionStyle } from '@/core/caption-style';
import { keepInside } from '@/core/caption-position';
import { findVisibleCaptions, type VisibleCaption } from '@/core/caption-flow';
import type { Size } from '@/core/frame';
import type { Caption } from '@/core/types';
import { animateWord, spokenWordIndex } from '@/core/word-animation';
import { layoutCaption, LINE_HEIGHT, placeBlock, type CaptionLayout } from './layout-caption';

type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Blur radii as fractions of the font size: a bright halo by the letters and a wide soft one. */
const GLOW_RADII = [0.25, 1];
/** Blur and distance below the letters, as fractions of the font size. */
const SHADOW_BLUR = 0.16;
const SHADOW_OFFSET = 0.07;

/**
 * Draws the captions visible at `time` over whatever is on the canvas. The preview and the export
 * both call this, and every measure derives from the frame size, so they look the same.
 */
export function drawCaption(
  ctx: Context2D,
  frame: Size,
  captions: readonly Caption[],
  style: CaptionStyle,
  time: number,
): void {
  for (const visible of findVisibleCaptions(captions, time, style.animated)) {
    drawVisible(ctx, frame, visible, style, time);
  }
}

type PlacedCaption = CaptionLayout & { left: number; top: number };

/** Lays the caption out and finds its place: its own, or the one given by the style. */
function placeCaption(
  ctx: Context2D,
  frame: Size,
  { caption, lane, first }: VisibleCaption,
  style: CaptionStyle,
): PlacedCaption {
  const requestedSize = Math.min(frame.width, frame.height) * style.size;
  ctx.font = canvasFont(style.font, requestedSize);
  const arrange = ({ words }: Caption) =>
    layoutCaption(
      words.map(({ text }) => (style.uppercase ? text.toLocaleUpperCase() : text)),
      frame.width,
      { fontSize: requestedSize, measure: (text) => ctx.measureText(text).width },
    );
  const layout = arrange(caption);
  const { width, height } = layout;
  const { x, y } = caption.position ?? style.position;
  const left = keepInside(x, width / frame.width) * frame.width - width / 2;
  const top = placeBlock(frame.height, {
    lane: caption.position ? null : lane,
    height,
    firstHeight: first === caption ? height : arrange(first).height,
    position: y,
    lineHeight: requestedSize * LINE_HEIGHT,
  });
  return { ...layout, left, top };
}

export type CaptionBox = {
  caption: Caption;
  left: number;
  top: number;
  width: number;
  height: number;
};

/** Where the captions visible at `time` are drawn, in pixels of the frame. */
export function findCaptionBoxes(
  ctx: Context2D,
  frame: Size,
  captions: readonly Caption[],
  style: CaptionStyle,
  time: number,
): CaptionBox[] {
  ctx.save();
  const boxes = findVisibleCaptions(captions, time, style.animated).map((visible) => {
    const { left, top, width, height } = placeCaption(ctx, frame, visible, style);
    return { caption: visible.caption, left, top, width, height };
  });
  ctx.restore();
  return boxes;
}

function drawVisible(
  ctx: Context2D,
  frame: Size,
  visible: VisibleCaption,
  style: CaptionStyle,
  time: number,
): void {
  const { caption, until } = visible;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  const { words, fontSize, left, top } = placeCaption(ctx, frame, visible, style);
  ctx.font = canvasFont(style.font, fontSize);
  ctx.lineWidth = fontSize * style.outline;
  ctx.strokeStyle = style.outlineColor;

  const spoken = style.highlightColor ? spokenWordIndex(caption, time) : -1;
  /** Only the blur lands on the frame. Text drawn along with it would spoil the fading words. */
  const blurText = (text: string, color: string, radius: number, offset = 0) => {
    const away = frame.width * 2;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowOffsetX = away;
    ctx.shadowOffsetY = fontSize * offset;
    ctx.shadowBlur = fontSize * radius;
    ctx.fillText(text, -away / ctx.getTransform().a, 0);
  };
  // One layer at a time, or the outline and glow of a word would cover its neighbours.
  const layers: ((text: string, color: string) => void)[] = [];
  if (style.glow > 0) {
    layers.push((text, color) => {
      ctx.globalAlpha *= style.glow;
      for (const radius of GLOW_RADII) blurText(text, color, radius);
    });
  }
  // Over the glow, which would wash it out, and right behind the letters.
  if (style.shadow > 0) {
    layers.push((text) => {
      ctx.globalAlpha *= style.shadow;
      blurText(text, '#000000', SHADOW_BLUR, SHADOW_OFFSET);
    });
  }
  if (style.outline > 0) layers.push((text) => ctx.strokeText(text, 0, 0));
  layers.push((text, color) => {
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
  });

  for (const drawLayer of layers) {
    words.forEach(({ text, x, y }, index) => {
      const { animated } = style;
      const { opacity, scale } = animateWord(caption, index, time, { until, animated });
      if (opacity <= 0) return;
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.translate(left + x, top + y);
      ctx.scale(scale, scale);
      drawLayer(text, (index === spoken && style.highlightColor) || style.color);
      ctx.restore();
    });
  }
  ctx.restore();
}
