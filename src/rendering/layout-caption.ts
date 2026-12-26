import type { Size } from '../core/frame';

export type PlacedWord = { text: string; x: number; y: number };
export type CaptionLayout = { words: PlacedWord[]; fontSize: number };

type Options = {
  fontSize: number;
  /** Vertical centre of the block, from 0 to 1. */
  position: number;
  /** Width of a text at the requested font size. */
  measure: (text: string) => number;
};

const MAX_LINE_WIDTH = 0.86;
const LINE_HEIGHT = 1.2;
const EDGE_MARGIN = 0.03;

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

/** Gives every word its centre point. A word wider than the frame shrinks the whole caption. */
export function layoutCaption(texts: readonly string[], frame: Size, options: Options): CaptionLayout {
  if (texts.length === 0) return { words: [], fontSize: options.fontSize };
  const maxWidth = frame.width * MAX_LINE_WIDTH;
  const natural = texts.map(options.measure);
  const shrink = Math.min(1, maxWidth / Math.max(...natural));
  const fontSize = options.fontSize * shrink;
  const widths = natural.map((width) => width * shrink);
  const space = options.measure(' ') * shrink;

  const lines = wrapBalanced(widths, space, maxWidth);
  const lineHeight = fontSize * LINE_HEIGHT;
  const halfBlock = (lines.length * lineHeight) / 2;
  const margin = frame.height * EDGE_MARGIN + halfBlock;
  const centre = Math.max(margin, Math.min(frame.height * options.position, frame.height - margin));

  const words = lines.flatMap((line, lineIndex) => {
    const lineWidth =
      line.reduce((sum, index) => sum + (widths[index] ?? 0), 0) + space * (line.length - 1);
    let x = (frame.width - lineWidth) / 2;
    const y = centre - halfBlock + (lineIndex + 0.5) * lineHeight;
    return line.map((index) => {
      const width = widths[index] ?? 0;
      const placed = { text: texts[index] ?? '', x: x + width / 2, y };
      x += width + space;
      return placed;
    });
  });
  return { words, fontSize };
}
