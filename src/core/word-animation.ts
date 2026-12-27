import type { Caption, Exit } from './types';

export type WordLook = { opacity: number; scale: number };

const FADE_IN = 0.07;
const ZOOM_IN = 0.3;
const ZOOM_FROM = 0.9;
const FADE_OUT = 0.6;
const FADE_OUT_STAGGER = 0.35;
/** Shortest time for the whole exit. */
const MIN_EXIT = 0.25;

/** How long the words of a caption take to leave one after the other without hurry. */
export const exitDuration = (wordCount: number) => FADE_OUT_STAGGER * (wordCount - 1) + FADE_OUT;

const progress = (time: number, start: number, duration: number) =>
  Math.min(Math.max((time - start) / duration, 0), 1);

/** Index of the word being spoken, or of the last one spoken; -1 before the first. */
export function spokenWordIndex(caption: Caption, time: number): number {
  return caption.words.findLastIndex((word) => word.start <= time);
}

/**
 * When a word leaves the screen. By default the words of an animated caption fade in reading
 * order once the last one is in, squeezed to be over at `until`; the others leave together,
 * fading only past the end of the caption. Exits set by hand win, but never go past `until`.
 */
export function wordExit(caption: Caption, index: number, until: number, animated: boolean): Exit {
  const exit = caption.words[index]?.exit;
  if (exit) return { start: Math.min(exit.start, until), end: Math.min(exit.end, until) };
  if (!animated) return { start: Math.min(caption.end, until), end: until };

  const lastStart = caption.words.at(-1)?.start ?? caption.start;
  const fullExit = exitDuration(caption.words.length);
  const earliest = Math.min(lastStart + ZOOM_IN, until - MIN_EXIT);
  const exitStart = Math.max(until - fullExit, earliest, lastStart);
  const squeeze = Math.max(0, until - exitStart) / fullExit;
  const start = exitStart + index * FADE_OUT_STAGGER * squeeze;
  return { start, end: start + FADE_OUT * squeeze };
}

/** Opacity left by the exit. Without room for a fade the word leaves at once. */
function remaining({ start, end }: Exit, time: number): number {
  return end > start ? 1 - progress(time, start, end - start) : Number(time < end);
}

/** Look of one word at `time`: it zooms in when spoken, in animated styles, and then fades. */
export function animateWord(
  caption: Caption,
  index: number,
  time: number,
  { until = caption.end, animated = true } = {},
): WordLook {
  const word = caption.words[index];
  if (!word) return { opacity: 0, scale: 1 };
  const opacity = remaining(wordExit(caption, index, until, animated), time);
  if (!animated) return { opacity, scale: 1 };
  if (time < word.start) return { opacity: 0, scale: ZOOM_FROM };

  const zoom = 1 - (1 - progress(time, word.start, ZOOM_IN)) ** 3;
  const fadeIn = progress(time, word.start, FADE_IN);
  return { opacity: fadeIn * opacity, scale: ZOOM_FROM + (1 - ZOOM_FROM) * zoom };
}
