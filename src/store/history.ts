import type { ZundoOptions } from 'zundo';
import type { CaptionStyle } from '@/core/caption-style';
import type { Framing } from '@/core/frame';
import type { Caption } from '@/core/types';

/** What undo restores. Edits never mutate, so a step only keeps references to old objects. */
export type Work = { captions: readonly Caption[]; style: CaptionStyle; framing: Framing };

type Gesture = { captions: readonly Caption[]; recorded: boolean };
let gesture: Gesture | null = null;

/** Until `endGesture`, every change counts as one undo step, as in a drag. */
export function startGesture(work: Work): void {
  gesture = { captions: work.captions, recorded: false };
}

export function endGesture(): void {
  gesture = null;
}

export const isGestureActive = () => gesture !== null;

/**
 * Captions that the current gesture started from. Edits in a drag always apply to these, because
 * squeezing words little by little and stretching them back would lose their timing.
 */
export const gestureCaptions = () => gesture?.captions;

export const historyOptions = <State extends Work>(): ZundoOptions<State, Work> => ({
  limit: 100,
  partialize: ({ captions, style, framing }) => ({ captions, style, framing }),
  equality: (past, current) =>
    past.captions === current.captions &&
    past.style === current.style &&
    past.framing === current.framing,
  handleSet: (record) => (past) => {
    if (gesture?.recorded) return;
    if (gesture) gesture.recorded = true;
    record(past);
  },
});
