import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import { dragPosition, GRID, moveBlocks, surround, type Block } from '@/core/caption-position';
import { captionText } from '@/core/captions';
import type { Size } from '@/core/frame';
import { selectedCaptions } from '@/core/selection';
import type { Caption } from '@/core/types';
import { togglePlay } from '@/lib/video';
import { cn } from '@/lib/utils';
import { findCaptionBoxes, type CaptionBox } from '@/rendering/draw-caption';
import { useEditorStore } from '@/store/editor-store';
import { endGesture, startGesture } from '@/store/history';
import { findBlocks } from './caption-blocks';
import { TextEditor } from './TextEditor';

/** Distances in pixels of the screen. */
const DRAG_THRESHOLD = 3;
const SNAP_DISTANCE = 8;
const GRAB_MARGIN = 8;

type Drag = {
  x: number;
  y: number;
  /** Null when the drag began outside the captions, which moves a zoomed picture. */
  caption: Caption | null;
  /** Where the zoomed picture was scrolled to. */
  scroll: { left: number; top: number };
  /** Everything that moves along, once the drag starts. */
  blocks: Block[];
  moved: boolean;
};
/** The area being dragged. */
type Placing = Omit<Block, 'id'>;

type Props = {
  frame: Size;
  videoRef: RefObject<HTMLVideoElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  scrollerRef: RefObject<HTMLElement | null>;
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

/**
 * Covers the picture: drags the captions over it, edits one on a double click and plays or pauses
 * on a click elsewhere.
 */
export function PositionOverlay({ frame, videoRef, canvasRef, scrollerRef }: Props) {
  const drag = useRef<Drag>(null);
  const [placing, setPlacing] = useState<Placing | null>(null);
  const [editing, setEditing] = useState<{ caption: Caption; block: Block } | null>(null);

  // Another video may open in the middle of a drag, which then never gets its final event.
  useEffect(
    () => () => {
      if (drag.current?.moved && drag.current.caption) endGesture();
    },
    [],
  );

  function findBox(event: MouseEvent<HTMLElement>): CaptionBox | undefined {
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
    const caption = findBox(event)?.caption ?? null;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      caption,
      scroll: {
        left: scrollerRef.current?.scrollLeft ?? 0,
        top: scrollerRef.current?.scrollTop ?? 0,
      },
      blocks: [],
      moved: false,
    };
  }

  /** What moves with `caption`: the whole selection when it is part of it. */
  function startDrag(caption: Caption): Block[] {
    const ctx = canvasRef.current?.getContext('2d');
    const state = useEditorStore.getState();
    const selected = selectedCaptions(state.captions, state);
    const together = selected.some(({ id }) => id === caption.id);
    if (!together) state.select(caption.id);
    // Playing on would take the caption away from under the pointer.
    videoRef.current?.pause();
    startGesture(state);
    return ctx ? findBlocks(ctx, frame, together ? selected : [caption]) : [];
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const current = drag.current;
    if (!current) {
      if (event.buttons === 0) event.currentTarget.style.cursor = findBox(event) ? 'grab' : '';
      return;
    }
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    const { caption } = current;
    if (!caption) {
      pan(current, event);
      return;
    }
    if (!current.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      current.moved = true;
      event.currentTarget.style.cursor = 'grabbing';
      current.blocks = startDrag(caption);
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const { position: from, size } = surround(current.blocks);
    const { setPositions, style } = useEditorStore.getState();
    const position = dragPosition({
      target: { x: from.x + dx / rect.width, y: from.y + dy / rect.height },
      size,
      tolerance: { x: SNAP_DISTANCE / rect.width, y: SNAP_DISTANCE / rect.height },
      usual: style.position,
    });
    setPositions(moveBlocks(current.blocks, position));
    setPlacing({ position, size });
  }

  function pan(current: Drag, event: PointerEvent<HTMLElement>) {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    const zoomed =
      scroller.scrollWidth > scroller.clientWidth || scroller.scrollHeight > scroller.clientHeight;
    if (!zoomed || (!current.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD)) return;
    current.moved = true;
    event.currentTarget.style.cursor = 'grabbing';
    // From the start of the drag, because scrolling rounds and the errors would add up.
    scroller.scrollTo(current.scroll.left - dx, current.scroll.top - dy);
  }

  function finish(event: PointerEvent<HTMLElement>) {
    if (drag.current?.moved && drag.current.caption) endGesture();
    drag.current = null;
    event.currentTarget.style.cursor = '';
    setPlacing(null);
  }

  function onPointerUp(event: PointerEvent<HTMLElement>) {
    const current = drag.current;
    if (event.button !== 0 || !current) return;
    if (!current.moved) {
      if (current.caption) useEditorStore.getState().select(current.caption.id);
      else togglePlay(videoRef.current);
    }
    finish(event);
  }

  function onDoubleClick(event: MouseEvent<HTMLElement>) {
    const ctx = canvasRef.current?.getContext('2d');
    const caption = findBox(event)?.caption;
    const [block] = ctx && caption ? findBlocks(ctx, frame, [caption]) : [];
    if (!caption || !block) return;
    videoRef.current?.pause();
    setEditing({ caption, block });
  }

  return (
    <>
      <div
        data-overlay
        className="absolute inset-0 touch-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={finish}
        onDoubleClick={onDoubleClick}
      >
        {placing && <Grid {...placing} />}
      </div>
      {editing && (
        <TextEditor
          key={editing.caption.id}
          label="Texto da legenda no vídeo"
          value={captionText(editing.caption)}
          onCommit={(text) => useEditorStore.getState().setText(editing.caption.id, text)}
          onClose={() => setEditing(null)}
          className="absolute z-10 w-(--width) -translate-1/2 text-center text-base md:text-base"
          style={
            {
              '--width': `min(100% - 1rem, max(14rem, ${percent(editing.block.size.x)}))`,
              left: `clamp(var(--width) / 2 + 0.5rem, ${percent(editing.block.position.x)}, 100% - var(--width) / 2 - 0.5rem)`,
              top: percent(editing.block.position.y),
            } as CSSProperties
          }
        />
      )}
    </>
  );
}
