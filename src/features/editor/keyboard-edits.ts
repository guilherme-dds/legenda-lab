import { keepInside } from '@/core/caption-position';
import { outputSize } from '@/core/frame';
import { findCaptionBoxes } from '@/rendering/draw-caption';
import { useEditorStore } from '@/store/editor-store';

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

/** Moves the caption over the video by fractions of the frame. */
export function nudgeCaption(dx: number, dy: number): void {
  const { framing, setPosition, style, video } = useEditorStore.getState();
  const caption = currentCaption();
  const ctx = new OffscreenCanvas(1, 1).getContext('2d');
  if (!caption || !video || !ctx) return;
  const frame = outputSize(video.size, framing.format);
  const [box] = findCaptionBoxes(ctx, frame, [caption], style, caption.start);
  if (!box) return;
  const width = box.width / frame.width;
  const height = box.height / frame.height;
  setPosition(caption.id, {
    x: keepInside(box.left / frame.width + width / 2 + dx, width),
    y: keepInside(box.top / frame.height + height / 2 + dy, height),
  });
}
