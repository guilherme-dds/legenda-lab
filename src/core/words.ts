import type { Segment } from './segments';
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

/** Keeps the text of a segment with unusable times by spreading its words evenly over it. */
function spreadEvenly(raw: readonly RawWord[], duration: number): RawWord[] {
  const step = duration / raw.length;
  return raw.map(({ text }, index) => ({ text, timestamp: [index * step, (index + 1) * step] }));
}

/**
 * Tells whether the times are bad in most segments, which points to a faulty backend. A few
 * bad segments are normal: noises and very short sounds confuse the model.
 */
export function findWidespreadProblem(
  raw: readonly (readonly RawWord[])[],
  segments: readonly Segment[],
): TimingProblem | null {
  const problems = segments.flatMap(({ start, end }, index) => {
    const problem = findTimingProblem(raw[index] ?? [], end - start);
    return problem ? [problem] : [];
  });
  return problems.length > segments.length / 2 ? (problems[0] ?? null) : null;
}

/** Places the words of each segment on the timeline of the whole audio. */
export function joinSegments(
  raw: readonly (readonly RawWord[])[],
  segments: readonly Segment[],
  delay = 0,
): Word[] {
  return segments
    .flatMap(({ start, end }, index) => {
      const duration = end - start;
      const words = raw[index] ?? [];
      const placed = findTimingProblem(words, duration)
        ? toWords(spreadEvenly(words, duration), duration)
        : toWords(words, duration, delay);
      return placed.map((word) => ({ ...word, start: start + word.start, end: start + word.end }));
    })
    .map((word, index) => ({ ...word, id: `word-${index}` }));
}
