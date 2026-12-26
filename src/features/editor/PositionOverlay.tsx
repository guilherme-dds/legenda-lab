import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { dragPosition, GRID } from '@/core/caption-position';
import type { Size } from '@/core/frame';
import type { Position } from '@/core/types';
import { togglePlay } from '@/lib/video';
import { cn } from '@/lib/utils';
import { findCaptionBoxes, type CaptionBox } from '@/rendering/draw-caption';
import { useEditorStore } from '@/store/editor-store';
import { endGesture, startGesture } from '@/store/history';

/** Distances in pixels of the screen. */
const DRAG_THRESHOLD = 3;
const SNAP_DISTANCE = 8;
const GRAB_MARGIN = 8;

type Drag = { x: number; y: number; box: CaptionBox; moved: boolean };
/** The dragged block as fractions of the frame; its position is the centre. */
type Placing = { position: Position; size: Position };

type Props = {
  frame: Size;
  videoRef: RefObject<HTMLVideoElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
};

const percent = (fraction: number) => `${fraction * 100}%`;

function Grid({ position, size }: Placing) {
  const usual = useEditorStore((state) => state.style.position);
  const linesOf = (axis: 'x' | 'y') =>
    // The usual place only shows up when the caption is on it.
    [...new Set(position[axis] === usual[axis] ? [...GRID, usual[axis]] : GRID)].map((line) => (
      <span
        key={`${axis}${line}`}
        className={cn(
          'absolute',
          axis === 'x' ? 'inset-y-0 border-l' : 'inset-x-0 border-t',
          line === 0.5 ? 'border-white/60' : 'border-white/30',
          position[axis] === line && 'border-primary',
        )}
        style={{ [axis === 'x' ? 'left' : 'top']: percent(line) }}
      />
    ));

  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {linesOf('x')}
      {linesOf('y')}
      <span
        className="absolute rounded-xs border border-dashed border-white/80"
        style={{
          left: percent(position.x - size.x / 2),
          top: percent(position.y - size.y / 2),
          width: percent(size.x),
          height: percent(size.y),
        }}
      />
    </div>
  );
}

/** Covers the picture: drags the captions over it and plays or pauses on a click elsewhere. */
export function PositionOverlay({ frame, videoRef, canvasRef }: Props) {
  const drag = useRef<Drag>(null);
  const [placing, setPlacing] = useState<Placing | null>(null);

  // Another video may open in the middle of a drag, which then never gets its final event.
  useEffect(
    () => () => {
      if (drag.current?.moved) endGesture();
    },
    [],
  );

  function findBox(event: PointerEvent<HTMLElement>): CaptionBox | undefined {
    const ctx = canvasRef.current?.getContext('2d');
    const { captions, style, task } = useEditorStore.getState();
    if (!ctx || task) return undefined;
    const rect = event.currentTarget.getBoundingClientRect();
    const scale = frame.width / rect.width;
    const x = (event.clientX - rect.left) * scale;
    const y = (event.clientY - rect.top) * scale;
    const margin = GRAB_MARGIN * scale;
    const time = videoRef.current?.currentTime ?? 0;
    // The last one is drawn on top.
    return findCaptionBoxes(ctx, frame, captions, style, time).findLast(
      ({ left, top, width, height }) =>
        x >= left - margin &&
        x <= left + width + margin &&
        y >= top - margin &&
        y <= top + height + margin,
    );
  }

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0) return;
    const box = findBox(event);
    if (!box) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, box, moved: false };
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const current = drag.current;
    if (!current) {
      if (event.buttons === 0) event.currentTarget.style.cursor = findBox(event) ? 'grab' : '';
      return;
    }
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    const { box } = current;
    const { select, setPosition, style } = useEditorStore.getState();
    if (!current.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      current.moved = true;
      event.currentTarget.style.cursor = 'grabbing';
      // Playing on would take the caption away from under the pointer.
      videoRef.current?.pause();
      select(box.caption.id);
      startGesture(useEditorStore.getState());
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const size = { x: box.width / frame.width, y: box.height / frame.height };
    const position = dragPosition({
      target: {
        x: box.left / frame.width + size.x / 2 + dx / rect.width,
        y: box.top / frame.height + size.y / 2 + dy / rect.height,
      },
      size,
      tolerance: { x: SNAP_DISTANCE / rect.width, y: SNAP_DISTANCE / rect.height },
      usual: style.position,
    });
    setPosition(box.caption.id, position);
    setPlacing({ position, size });
  }

  function finish(event: PointerEvent<HTMLElement>) {
    if (drag.current?.moved) endGesture();
    drag.current = null;
    event.currentTarget.style.cursor = '';
    setPlacing(null);
  }

  function onPointerUp(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0) return;
    const current = drag.current;
    if (!current) togglePlay(videoRef.current);
    else if (!current.moved) useEditorStore.getState().select(current.box.caption.id);
    finish(event);
  }

  return (
    <div
      data-overlay
      className="absolute inset-0 touch-none"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={finish}
    >
      {placing && <Grid {...placing} />}
    </div>
  );
}
