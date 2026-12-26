import type { Lane } from '@/core/caption-flow';
import { EDGE_MARGIN } from '@/core/caption-position';

export type PlacedWord = { text: string; x: number; y: number };
/** Word positions are measured from the top left corner of the block. */
export type CaptionLayout = {
  words: PlacedWord[];
  fontSize: number;
  width: number;
  height: number;
};

type Options = {
  fontSize: number;
  /** Width of a text at the requested font size. */
  measure: (text: string) => number;
};

const MAX_LINE_WIDTH = 0.86;
export const LINE_HEIGHT = 1.2;

function wrap(widths: readonly number[], space: number, maxWidth: number): number[][] {
  const lines: number[][] = [];
  let used = 0;
  widths.forEach((width, index) => {
    const line = lines.at(-1);
    if (line && used + space + width <= maxWidth) {
      line.push(index);
      used += space + width;
    } else {
      lines.push([index]);
      used = width;
    }
  });
  return lines;
}

/** Narrows the block while the line count stays the same, so lines end up with similar widths. */
function wrapBalanced(widths: readonly number[], space: number, maxWidth: number): number[][] {
  const count = wrap(widths, space, maxWidth).length;
  let low = Math.max(...widths);
  let high = maxWidth;
  while (high - low > 1) {
    const middle = (low + high) / 2;
    if (wrap(widths, space, middle).length > count) low = middle;
    else high = middle;
  }
  return wrap(widths, space, high);
}

/** Gives every word its centre point, with centred lines. A word wider than the frame shrinks the whole caption. */
export function layoutCaption(
  texts: readonly string[],
  frameWidth: number,
  options: Options,
): CaptionLayout {
  if (texts.length === 0) return { words: [], fontSize: options.fontSize, width: 0, height: 0 };
  const maxWidth = frameWidth * MAX_LINE_WIDTH;
  const natural = texts.map(options.measure);
  const shrink = Math.min(1, maxWidth / Math.max(...natural));
  const fontSize = options.fontSize * shrink;
  const widths = natural.map((width) => width * shrink);
  const space = options.measure(' ') * shrink;

  const lines = wrapBalanced(widths, space, maxWidth);
  const lineHeight = fontSize * LINE_HEIGHT;

  const lineWidths = lines.map(
    (line) =>
      line.reduce((sum, index) => sum + (widths[index] ?? 0), 0) + space * (line.length - 1),
  );
  const blockWidth = Math.max(...lineWidths);

  const words = lines.flatMap((line, lineIndex) => {
    let x = (blockWidth - (lineWidths[lineIndex] ?? 0)) / 2;
    const y = (lineIndex + 0.5) * lineHeight;
    return line.map((index) => {
      const width = widths[index] ?? 0;
      const placed = { text: texts[index] ?? '', x: x + width / 2, y };
      x += width + space;
      return placed;
    });
  });
  return { words, fontSize, width: blockWidth, height: lines.length * lineHeight };
}

type Placement = {
  lane: Lane | null;
  height: number;
  /** Height of the first caption of the sequence, the one placed at `position`. */
  firstHeight: number;
  /** Vertical centre, from 0 to 1. */
  position: number;
  lineHeight: number;
};

/**
 * Top of a caption block. In a quick sequence, every upper caption ends and every lower one
 * begins at the same height, which leaves room for two lines on each side.
 */
export function placeBlock(frameHeight: number, placement: Placement): number {
  const { lane, height, firstHeight, position, lineHeight } = placement;
  const margin = frameHeight * EDGE_MARGIN;
  const keepInside = (value: number, above: number, below: number) =>
    Math.max(margin + above, Math.min(value, frameHeight - margin - below));

  const centre = frameHeight * position;
  if (!lane) return keepInside(centre - height / 2, 0, height);
  const seam = keepInside(centre + firstHeight / 2, 2 * lineHeight, 2 * lineHeight);
  return lane === 'upper' ? seam - height : seam;
}
