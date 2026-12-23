import type { Word } from './types';

/** Word as returned by Whisper; the last word of a chunk may have no end. */
export type RawWord = { text: string; timestamp: [number, number | null] };

export type TimingProblem =
  | 'non-finite'
  | 'end-before-start'
  | 'out-of-order'
  | 'beyond-duration'
  | 'collapsed';

const DURATION_TOLERANCE = 0.5;
const MIN_WORDS_FOR_COLLAPSE = 5;
const MAX_REPEATED_START_RATIO = 0.3;
const FALLBACK_WORD_DURATION = 0.3;

/** Detects timestamps that cannot be trusted, such as those a faulty GPU backend produces. */
export function findTimingProblem(raw: readonly RawWord[], duration: number): TimingProblem | null {
  let previousStart = -Infinity;
  let repeatedStarts = 0;

  for (const { timestamp } of raw) {
    const [start, end] = timestamp;
    if (!Number.isFinite(start) || (end !== null && !Number.isFinite(end))) return 'non-finite';
    if (start < 0 || start > duration + DURATION_TOLERANCE) return 'beyond-duration';
    if (end !== null && end < start) return 'end-before-start';
    if (start < previousStart) return 'out-of-order';
    if (start === previousStart) repeatedStarts++;
    previousStart = start;
  }

  const collapsed =
    raw.length >= MIN_WORDS_FOR_COLLAPSE && repeatedStarts / raw.length > MAX_REPEATED_START_RATIO;
  return collapsed ? 'collapsed' : null;
}

/**
 * Turns raw model output into words with bounded, usable times.
 * `delay` is how late the model reports every word, in seconds.
 */
export function toWords(raw: readonly RawWord[], duration: number, delay = 0): Word[] {
  const correct = (time: number) => Math.min(Math.max(time - delay, 0), duration);

  return raw
    .map(({ text, timestamp: [start, end] }) => ({
      text: text.trim(),
      start: correct(start),
      end: correct(end ?? start + FALLBACK_WORD_DURATION),
    }))
    .filter((word) => word.text !== '')
    .map((word, index, all) => ({
      id: `word-${index}`,
      ...word,
      // Words merged from two audio windows can overlap by a few hundredths of a second.
      end: Math.min(word.end, all[index + 1]?.start ?? word.end),
    }));
}
