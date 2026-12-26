import type { Caption } from './types';

export type WordLook = { opacity: number; scale: number };

const FADE_IN = 0.07;
const ZOOM_IN = 0.3;
const ZOOM_FROM = 0.9;
const FADE_OUT = 0.6;
const FADE_OUT_STAGGER = 0.35;
/** Shortest time for the whole exit when the next caption comes right after. */
const MIN_EXIT = 0.25;

const progress = (time: number, start: number, duration: number) =>
  Math.min(Math.max((time - start) / duration, 0), 1);

/** Index of the word being spoken, or of the last one spoken; -1 before the first. */
export function spokenWordIndex(caption: Caption, time: number): number {
  return caption.words.findLastIndex((word) => word.start <= time);
}

/**
 * Entrance and exit of one word: it zooms in when spoken and, once the last word is in, the
 * words fade in reading order. The exit is squeezed to end together with the caption.
 */
export function animateWord(caption: Caption, index: number, time: number): WordLook {
  const word = caption.words[index];
  const last = caption.words.at(-1);
  if (!word || !last || time < word.start) return { opacity: 0, scale: ZOOM_FROM };

  const zoom = 1 - (1 - progress(time, word.start, ZOOM_IN)) ** 3;
  const fadeIn = progress(time, word.start, FADE_IN);

  const fullExit = FADE_OUT_STAGGER * (caption.words.length - 1) + FADE_OUT;
  const earliest = Math.min(last.start + ZOOM_IN, caption.end - MIN_EXIT);
  const exitStart = Math.max(caption.end - fullExit, earliest, last.start);
  const squeeze = (caption.end - exitStart) / fullExit;
  const fadeOut =
    squeeze > 0
      ? progress(time, exitStart + index * FADE_OUT_STAGGER * squeeze, FADE_OUT * squeeze)
      : 0;

  return { opacity: fadeIn * (1 - fadeOut), scale: ZOOM_FROM + (1 - ZOOM_FROM) * zoom };
}
