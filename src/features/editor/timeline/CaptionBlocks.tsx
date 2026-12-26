import { memo, useEffect, useRef, type PointerEvent, type RefObject } from 'react';
import { captionText } from '@/core/captions';
import { snapBlock, snapTime } from '@/core/timeline';
import type { Caption } from '@/core/types';
import { cn } from '@/lib/utils';
import { useEditorStore } from '@/store/editor-store';
import { endGesture, startGesture } from '@/store/history';

const DRAG_THRESHOLD = 3;
const SNAP_DISTANCE = 6;
/** Narrower blocks have no room for text and handles; zooming in brings them back. */
const MIN_DETAILED_WIDTH = 28;

type Edge = 'start' | 'end';
type Drag = { x: number; edge: Edge | null; start: number; end: number; moved: boolean };

type BlockProps = {
  caption: Caption;
  pixelsPerSecond: number;
  videoRef: RefObject<HTMLVideoElement | null>;
  onSeek: (time: number) => void;
};

const CaptionBlock = memo(function CaptionBlock(props: BlockProps) {
  const { caption, pixelsPerSecond, videoRef, onSeek } = props;
  const active = useEditorStore((state) => state.activeCaptionId === caption.id);
  const selected = useEditorStore((state) => state.selectedCaptionId === caption.id);
  const { move, select, setTimes } = useEditorStore.getState();
  const drag = useRef<Drag>(null);
  const width = (caption.end - caption.start) * pixelsPerSecond;
  const detailed = width >= MIN_DETAILED_WIDTH;

  // A block that disappears in the middle of a drag never gets the final pointer event.
  useEffect(
    () => () => {
      if (drag.current?.moved) endGesture();
    },
    [],
  );

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const edge = (event.target as HTMLElement).dataset.edge as Edge | undefined;
    const { start, end } = caption;
    drag.current = { x: event.clientX, edge: edge ?? null, start, end, moved: false };
    select(caption.id);
  }

  function onPointerMove(event: PointerEvent) {
    const current = drag.current;
    if (!current) return;
    const distance = event.clientX - current.x;
    if (!current.moved) {
      if (Math.abs(distance) < DRAG_THRESHOLD) return;
      current.moved = true;
      startGesture(useEditorStore.getState());
    }
    const shift = distance / pixelsPerSecond;
    const targets = [videoRef.current?.currentTime ?? 0];
    const tolerance = SNAP_DISTANCE / pixelsPerSecond;
    if (current.edge) {
      const time = snapTime(current[current.edge] + shift, targets, tolerance);
      setTimes(caption.id, { [current.edge]: time });
    } else {
      const duration = current.end - current.start;
      move(caption.id, snapBlock(current.start + shift, duration, targets, tolerance));
    }
  }

  function finish() {
    if (drag.current?.moved) endGesture();
    drag.current = null;
  }

  function onPointerUp() {
    const time = videoRef.current?.currentTime ?? 0;
    const clicked = drag.current && !drag.current.moved;
    if (clicked && (time < caption.start || time >= caption.end)) onSeek(caption.start);
    finish();
  }

  const handle = 'absolute inset-y-0 w-2 cursor-ew-resize';
  return (
    <div
      data-caption={caption.id}
      className={cn(
        'absolute inset-y-0 cursor-grab touch-none overflow-hidden rounded-sm border border-foreground/20 bg-foreground/8 select-none hover:bg-foreground/14 active:cursor-grabbing',
        active && 'border-primary/60 bg-primary/12 hover:bg-primary/18',
        selected && 'z-10 border-primary bg-primary/22 hover:bg-primary/22',
      )}
      style={{ left: caption.start * pixelsPerSecond, width }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={finish}
    >
      {detailed && (
        <>
          <span className="pointer-events-none block truncate px-2 pt-1 text-xs font-medium">
            {captionText(caption)}
          </span>
          <span data-edge="start" className={`${handle} left-0`} />
          <span data-edge="end" className={`${handle} right-0`} />
        </>
      )}
    </div>
  );
});

type Props = Omit<BlockProps, 'caption'> & { from: number; to: number };

/** Only the captions between `from` and `to` are in the page, however long the video is. */
export function CaptionBlocks({ from, to, ...props }: Props) {
  const captions = useEditorStore((state) => state.captions);
  const busy = useEditorStore((state) => state.task !== null);
  return (
    <div inert={busy}>
      {captions.map((caption) =>
        caption.end > from && caption.start < to ? (
          <CaptionBlock key={caption.id} caption={caption} {...props} />
        ) : null,
      )}
    </div>
  );
}
