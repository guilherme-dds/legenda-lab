import { canvasFont, type CaptionStyle } from '@/core/caption-style';
import { keepInside } from '@/core/caption-position';
import { findVisibleCaptions, type VisibleCaption } from '@/core/caption-flow';
import type { Size } from '@/core/frame';
import type { Caption } from '@/core/types';
import { animateWord, spokenWordIndex } from '@/core/word-animation';
import { layoutCaption, LINE_HEIGHT, placeBlock, type CaptionLayout } from './layout-caption';

type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/**
 * Blur radii as fractions of the font size: a bright halo by the letters and a faint wide one.
 * Chosen to follow the fall of the glow measured in a finished edit.
 */
const GLOW_RADII = [0.35, 2];
/** The shadow is a blurred thick outline, so it is even around the letters and between them. */
const SHADOW_BLUR = 0.75;
const SHADOW_WIDTH = 0.4;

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
  const visible = findVisibleCaptions(captions, time, style.animated);
  if (visible.length === 0) return;
  ctx.save();
  const placed = visible.map((item) => ({ ...item, ...placeCaption(ctx, frame, item, style) }));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  // One layer at a time for all the words, or the shadow of one would cover its neighbours, even
  // the ones of another caption.
  for (const drawLayer of createLayers(ctx, frame, style)) {
    for (const caption of placed) drawWords(ctx, caption, style, time, drawLayer);
  }
  ctx.restore();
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

/** Draws a word centred at the origin. */
type DrawLayer = (text: string, color: string, fontSize: number) => void;

/** What a word is made of, from back to front. */
function createLayers(ctx: Context2D, frame: Size, style: CaptionStyle): DrawLayer[] {
  /** Only the blur lands on the frame. Text drawn along with it would spoil the fading words. */
  const drawBlur = (color: string, blur: number, draw: (x: number) => void) => {
    const away = frame.width * 2;
    ctx.shadowColor = color;
    ctx.shadowOffsetX = away;
    ctx.shadowBlur = blur;
    draw(-away / ctx.getTransform().a);
  };
  const layers: DrawLayer[] = [];
  // Behind the glow: it darkens the picture around the text and the light stays whole.
  if (style.shadow > 0) {
    layers.push((text, _, fontSize) => {
      ctx.globalAlpha *= style.shadow;
      ctx.lineWidth = fontSize * SHADOW_WIDTH;
      drawBlur('#000000', fontSize * SHADOW_BLUR, (x) => ctx.strokeText(text, x, 0));
    });
  }
  if (style.glow > 0) {
    layers.push((text, color, fontSize) => {
      ctx.globalAlpha *= style.glow;
      for (const radius of GLOW_RADII) {
        drawBlur(color, fontSize * radius, (x) => ctx.fillText(text, x, 0));
      }
    });
  }
  if (style.outline > 0) {
    layers.push((text, _, fontSize) => {
      ctx.lineWidth = fontSize * style.outline;
      ctx.strokeStyle = style.outlineColor;
      ctx.strokeText(text, 0, 0);
    });
  }
  layers.push((text, color) => {
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
  });
  return layers;
}

function drawWords(
  ctx: Context2D,
  { caption, until, words, fontSize, left, top }: VisibleCaption & PlacedCaption,
  style: CaptionStyle,
  time: number,
  drawLayer: DrawLayer,
): void {
  const { animated } = style;
  const spoken = style.highlightColor ? spokenWordIndex(caption, time) : -1;
  ctx.font = canvasFont(style.font, fontSize);
  words.forEach(({ text, x, y }, index) => {
    const { opacity, scale, drop } = animateWord(caption, index, time, { until, animated });
    if (opacity <= 0) return;
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.translate(left + x, top + y + drop * fontSize);
    ctx.scale(scale, scale);
    drawLayer(text, (index === spoken && style.highlightColor) || style.color, fontSize);
    ctx.restore();
  });
}
