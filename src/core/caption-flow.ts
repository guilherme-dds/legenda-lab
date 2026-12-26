import type { Caption } from './types';

/** Silence between two captions below which the second follows the first without a cut. */
const CLOSE_GAP = 0.6;
/** How long a caption may stay on screen after the next one starts. */
const ANIMATED_LINGER = 0.8;
const STILL_LINGER = 0.3;

/** `lower` captions go right below the line where the `upper` ones end. */
export type Lane = 'upper' | 'lower';
export type VisibleCaption = {
  caption: Caption;
  /** When it is completely gone, which may be after the next caption starts. */
  until: number;
  /** Null when the caption stands alone and keeps its usual place. */
  lane: Lane | null;
  /** First of the quick sequence it belongs to, which sets the height of the whole sequence. */
  first: Caption;
};

/** When the last word leaves, in captions whose exits were set by hand. */
function manualEnd({ words }: Caption): number | null {
  const ends = words.flatMap(({ exit }) => (exit ? [exit.end] : []));
  return ends.length > 0 && ends.length === words.length ? Math.max(...ends) : null;
}

function isClose(caption: Caption | undefined, next: Caption | undefined): boolean {
  if (!caption || !next) return false;
  if ((manualEnd(caption) ?? 0) > next.start) return true;
  return next.start - (caption.words.at(-1)?.end ?? caption.end) < CLOSE_GAP;
}

/** When the caption at `index` is completely gone, which may be after the next one starts. */
export function captionUntil(
  captions: readonly Caption[],
  index: number,
  animated: boolean,
): number {
  const caption = captions[index];
  const next = captions[index + 1];
  if (!caption) return 0;
  // Always gone before the next one ends, because the third caption reuses this lane.
  const limit = next?.end ?? Infinity;
  const manual = manualEnd(caption);
  if (manual !== null) return Math.min(manual, limit);
  if (!next || !isClose(caption, next)) return caption.end;
  const linger = animated ? ANIMATED_LINGER : STILL_LINGER;
  return Math.max(caption.end, Math.min(next.start + linger, limit));
}

/**
 * Captions on screen at `time`. In quick speech the previous caption is still leaving when the
 * next one enters, so they take turns in two lanes and never cover each other.
 */
export function findVisibleCaptions(
  captions: readonly Caption[],
  time: number,
  animated: boolean,
): VisibleCaption[] {
  return captions.flatMap((caption, index) => {
    const next = captions[index + 1];
    const followed = isClose(caption, next);
    const until = captionUntil(captions, index, animated);
    if (time < caption.start || time >= until) return [];

    let firstIndex = index;
    while (isClose(captions[firstIndex - 1], captions[firstIndex])) firstIndex--;
    const alone = firstIndex === index && !followed;
    const lane = (index - firstIndex) % 2 === 0 ? 'upper' : 'lower';
    return [{ caption, until, lane: alone ? null : lane, first: captions[firstIndex] ?? caption }];
  });
}
