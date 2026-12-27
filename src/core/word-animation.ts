import type { Caption, Exit } from './types';

export type WordLook = {
  opacity: number;
  scale: number;
  /** How far below its place the word is, as a fraction of the font size. */
  drop: number;
};

// The entrance follows the one measured, frame by frame, in a finished edit.
const FADE_IN = 0.07;
const ZOOM_IN = 0.45;
/** The entrance shortens down to this so that it ends before the word starts to leave. */
const MIN_ZOOM_IN = 0.25;
const ZOOM_FROM = 0.9;
const DROP_FROM = 0.1;
/** How long the last word is whole on screen before the exits begin, if there is time. */
const SETTLE = 0.3;
const FADE_OUT = 0.6;
const FADE_OUT_STAGGER = 0.35;
/** Shortest time for the whole exit. */
const MIN_EXIT = 0.25;

/** How long the words of a caption take to leave one after the other without hurry. */
export const exitDuration = (wordCount: number) => FADE_OUT_STAGGER * (wordCount - 1) + FADE_OUT;

const progress = (time: number, start: number, duration: number) =>
  Math.min(Math.max((time - start) / duration, 0), 1);

/** Fast at first and slower until it stops. */
const easeOut = (value: number) => 1 - (1 - value) ** 2;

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
  const earliest = Math.min(lastStart + SETTLE, until - MIN_EXIT);
  const exitStart = Math.max(until - fullExit, earliest, lastStart);
  const squeeze = Math.max(0, until - exitStart) / fullExit;
  const start = exitStart + index * FADE_OUT_STAGGER * squeeze;
  return { start, end: start + FADE_OUT * squeeze };
}

/** Opacity left by the exit. Without room for a fade the word leaves at once. */
function remaining({ start, end }: Exit, time: number): number {
  return end > start ? 1 - progress(time, start, end - start) : Number(time < end);
}

/** Look of one word at `time`: in animated styles it grows and rises when spoken; then it fades. */
export function animateWord(
  caption: Caption,
  index: number,
  time: number,
  { until = caption.end, animated = true } = {},
): WordLook {
  const word = caption.words[index];
  if (!word) return { opacity: 0, scale: 1, drop: 0 };
  const exit = wordExit(caption, index, until, animated);
  const opacity = remaining(exit, time);
  if (!animated) return { opacity, scale: 1, drop: 0 };
  if (time < word.start) return { opacity: 0, scale: ZOOM_FROM, drop: DROP_FROM };

  const duration = Math.max(MIN_ZOOM_IN, Math.min(exit.start - word.start, ZOOM_IN));
  const left = 1 - easeOut(progress(time, word.start, duration));
  return {
    opacity: easeOut(progress(time, word.start, FADE_IN)) * opacity,
    scale: 1 - (1 - ZOOM_FROM) * left,
    drop: DROP_FROM * left,
  };
}
