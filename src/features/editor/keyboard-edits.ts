import { keepInside, moveBlocks, surround } from '@/core/caption-position';
import { outputSize } from '@/core/frame';
import { selectedCaptions } from '@/core/selection';
import { useEditorStore } from '@/store/editor-store';
import { findBlocks } from './caption-blocks';

/** Caption the keyboard acts on: the selected one, or else the one at the playhead. */
function currentCaption() {
  const { activeCaptionId, captions, selectedCaptionId } = useEditorStore.getState();
  const id = selectedCaptionId ?? activeCaptionId;
  return captions.find((caption) => caption.id === id);
}

/** Selects the word before or after the current one, even in another caption. */
export function selectNeighbourWord(step: 1 | -1, seek: (time: number) => void): void {
  const { activeWordId, captions, select, selectedWordId } = useEditorStore.getState();
  const words = captions.flatMap((caption) => caption.words.map((word) => ({ caption, word })));
  const current = words.findIndex(({ word }) => word.id === (selectedWordId ?? activeWordId));
  const first = words.findIndex(({ caption }) => caption === currentCaption());
  const next = words[current >= 0 ? current + step : Math.max(first, 0)];
  if (!next) return;
  select(next.caption.id, next.word.id);
  seek(next.word.start);
}

/** Makes the selected word, or the whole caption, start or end at `time`. */
export function setEdgeAt(edge: 'start' | 'end', time: number): void {
  const { selectedWordId, setTimes, setWordTimes } = useEditorStore.getState();
  if (selectedWordId) {
    setWordTimes(selectedWordId, { [edge]: time });
    return;
  }
  const caption = currentCaption();
  if (caption) setTimes(caption.id, { [edge]: time });
}

/** Moves the selected captions over the video by fractions of the frame. */
export function nudgeCaptions(dx: number, dy: number): void {
  const state = useEditorStore.getState();
  const { captions, framing, setPositions, video } = state;
  const selected = selectedCaptions(captions, state);
  const current = currentCaption();
  const targets = selected.length > 0 || !current ? selected : [current];
  const ctx = new OffscreenCanvas(1, 1).getContext('2d');
  if (targets.length === 0 || !video || !ctx) return;
  const blocks = findBlocks(ctx, outputSize(video.size, framing.format), targets);
  const { position, size } = surround(blocks);
  const centre = {
    x: keepInside(position.x + dx, size.x),
    y: keepInside(position.y + dy, size.y),
  };
  setPositions(moveBlocks(blocks, centre));
}
