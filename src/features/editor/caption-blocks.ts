import type { Block } from '@/core/caption-position';
import type { Size } from '@/core/frame';
import type { Caption } from '@/core/types';
import { findCaptionBoxes } from '@/rendering/draw-caption';
import { useEditorStore } from '@/store/editor-store';

type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Where captions are over the video, even the ones that are not on screen now. */
export function findBlocks(ctx: Context2D, frame: Size, targets: readonly Caption[]): Block[] {
  const { captions, style } = useEditorStore.getState();
  return targets.flatMap((target) => {
    const box = findCaptionBoxes(ctx, frame, captions, style, target.start).find(
      ({ caption }) => caption.id === target.id,
    );
    if (!box) return [];
    const size = { x: box.width / frame.width, y: box.height / frame.height };
    const position = {
      x: box.left / frame.width + size.x / 2,
      y: box.top / frame.height + size.y / 2,
    };
    return [{ id: target.id, position, size }];
  });
}
