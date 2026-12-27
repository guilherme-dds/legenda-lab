import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import { captionUntil } from '@/core/caption-flow';
import { snapBlock, snapTo, stackStairs } from '@/core/timeline';
import type { Caption } from '@/core/types';
import { wordExit } from '@/core/word-animation';
import { cn } from '@/lib/utils';
import { TextEditor } from '@/features/editor/TextEditor';
import { useEditorStore } from '@/store/editor-store';
import { endGesture, startGesture } from '@/store/history';

const DRAG_THRESHOLD = 3;
const SNAP_DISTANCE = 6;
/** Narrower blocks have no room for text; zooming in brings it back. */
const MIN_TEXT_WIDTH = 24;
const MIN_HANDLES_WIDTH = 14;
/** Pixels per second below which words are too small to grab, so each caption is one block. */
const MIN_WORD_ZOOM = 12;
const ROW_HEIGHT = 20;
const MIN_ROWS = 4;
/** Longer captions, which only come from imported files, start again from the bottom. */
const MAX_ROWS = 12;

type Edge = 'start' | 'end';
type Drag = {
  x: number;
  wordId: string;
  /** Words that change along, which include the dragged one. */
  group: ReadonlySet<string>;
  edge: Edge | null;
  wholeCaption: boolean;
  /** Began by adding to the selection, so a click must leave it as it is. */
  adding: boolean;
  start: number;
  end: number;
  moved: boolean;
};

type Shared = {
  pixelsPerSecond: number;
  videoRef: RefObject<HTMLVideoElement | null>;
  onSeek: (time: number) => void;
};
type StairsProps = Shared & {
  caption: Caption;
  until: number;
  /** Row of the first word, from the bottom. */
  base: number;
  rows: number;
  animated: boolean;
  uppercase: boolean;
};

/** One caption as a staircase: each word is a block that lasts while it is on screen. */
const WordStairs = memo(function WordStairs(props: StairsProps) {
  const { caption, until, base, rows, animated, uppercase, pixelsPerSecond, videoRef, onSeek } =
    props;
  const active = useEditorStore((state) => state.activeCaptionId === caption.id);
  const activeWordId = useEditorStore((state) => (active ? state.activeWordId : null));
  const selected = useEditorStore((state) => state.selectedCaptionId === caption.id);
  const selectedWordId = useEditorStore((state) => (selected ? state.selectedWordId : null));
  // Null for the captions out of the group, so changing it only renders the ones in it.
  const group = useEditorStore(({ groupWordIds }) =>
    groupWordIds.size > 0 && caption.words.some(({ id }) => groupWordIds.has(id))
      ? groupWordIds
      : null,
  );
  const { move, moveWords, resizeWords, select, setWordText, toggleSelected } =
    useEditorStore.getState();
  const [editingId, setEditingId] = useState<string | null>(null);
  const editingIndex = caption.words.findIndex(({ id }) => id === editingId);
  const editingWord = caption.words[editingIndex];
  const drag = useRef<Drag>(null);

  // Blocks that disappear in the middle of a drag never get the final pointer event.
  useEffect(
    () => () => {
      if (drag.current?.moved) endGesture();
    },
    [],
  );

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    const target = event.target as HTMLElement;
    const block = target.closest<HTMLElement>('[data-word]');
    const index = caption.words.findIndex(({ id }) => id === block?.dataset.word);
    const word = caption.words[index];
    if (event.button !== 0 || !block || !word) return;
    event.stopPropagation();
    const adding = event.ctrlKey || event.metaKey;
    const wholeCaption = event.shiftKey && !adding;
    if (adding) {
      toggleSelected(event.shiftKey ? caption.words.map(({ id }) => id) : [word.id]);
      const { groupWordIds, selectedWordId } = useEditorStore.getState();
      if (!groupWordIds.has(word.id) && selectedWordId !== word.id) return;
    } else if (wholeCaption) {
      select(caption.id);
    } else if (!group?.has(word.id)) {
      select(caption.id, word.id);
    }
    const { groupWordIds } = useEditorStore.getState();
    block.setPointerCapture(event.pointerId);
    drag.current = {
      x: event.clientX,
      wordId: word.id,
      group: groupWordIds.has(word.id) ? groupWordIds : new Set([word.id]),
      edge: (!event.shiftKey && !adding && (target.dataset.edge as Edge | undefined)) || null,
      wholeCaption,
      adding,
      start: wholeCaption ? caption.start : word.start,
      end: wholeCaption ? caption.end : wordExit(caption, index, until, animated).end,
      moved: false,
    };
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
    const { edge, end, group, start, wholeCaption } = current;
    const shift = distance / pixelsPerSecond;
    const targets = [videoRef.current?.currentTime ?? 0];
    const tolerance = SNAP_DISTANCE / pixelsPerSecond;
    if (edge) {
      const time = snapTo(current[edge] + shift, targets, tolerance);
      resizeWords(group, edge, time - current[edge]);
      return;
    }
    const snapped = snapBlock(start + shift, end - start, targets, tolerance);
    if (wholeCaption) move(caption.id, snapped);
    else moveWords(group, snapped - start);
  }

  function finish() {
    if (drag.current?.moved) endGesture();
    drag.current = null;
  }

  function onPointerUp() {
    const current = drag.current;
    const time = videoRef.current?.currentTime ?? 0;
    if (current && !current.moved && !current.adding) {
      if (!current.wholeCaption) select(caption.id, current.wordId);
      if (time < current.start || time >= current.end) onSeek(current.start);
    }
    finish();
  }

  function onDoubleClick(event: MouseEvent<HTMLElement>) {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    const block = (event.target as HTMLElement).closest<HTMLElement>('[data-word]');
    if (!block?.dataset.word) return;
    // Playing on could scroll the field out of the page.
    videoRef.current?.pause();
    setEditingId(block.dataset.word);
  }

  const bottomOf = (index: number) => `${(((base + index) % rows) * 100) / rows}%`;

  if (pixelsPerSecond < MIN_WORD_ZOOM) {
    return (
      <div
        className={cn(
          'absolute rounded-xs bg-foreground/25',
          active && 'bg-primary/60',
          selected && 'bg-primary',
        )}
        style={{
          left: caption.start * pixelsPerSecond,
          width: Math.max(1, (caption.end - caption.start) * pixelsPerSecond - 1),
          height: `${(100 * Math.min(caption.words.length, rows)) / rows}%`,
          bottom: 0,
        }}
      />
    );
  }

  return (
    <div
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={finish}
      onDoubleClick={onDoubleClick}
    >
      {caption.words.map((word, index) => {
        const exit = wordExit(caption, index, until, animated);
        const width = (exit.end - word.start) * pixelsPerSecond;
        const picked = group
          ? group.has(word.id)
          : selected && (selectedWordId === null || selectedWordId === word.id);
        const lit = picked || word.id === activeWordId;
        return (
          <div
            key={word.id}
            data-word={word.id}
            className={cn(
              'absolute cursor-grab touch-none overflow-hidden rounded-xs border border-screen bg-secondary text-[0.6875rem] font-medium select-none hover:brightness-125 active:cursor-grabbing',
              active && 'bg-primary/35',
              lit && 'bg-primary text-primary-foreground hover:brightness-100',
              picked && 'z-10 border-foreground',
            )}
            style={{
              left: word.start * pixelsPerSecond,
              width,
              height: `${100 / rows}%`,
              bottom: bottomOf(index),
            }}
          >
            {width >= MIN_TEXT_WIDTH && (
              <span className="pointer-events-none flex h-full items-center px-2 whitespace-nowrap">
                {uppercase ? word.text.toLocaleUpperCase() : word.text}
              </span>
            )}
            {width >= MIN_HANDLES_WIDTH && (
              <>
                {/* Ends where the word starts to fade. */}
                <span
                  className="pointer-events-none absolute bottom-0 left-0 h-0.5 bg-current opacity-40"
                  style={{ width: (exit.start - word.start) * pixelsPerSecond }}
                />
                <span
                  data-edge="start"
                  className="absolute inset-y-0 left-0 w-1.5 cursor-ew-resize"
                />
                <span
                  data-edge="end"
                  className="absolute inset-y-0 right-0 w-1.5 cursor-ew-resize"
                />
              </>
            )}
          </div>
        );
      })}
      {editingWord && (
        <TextEditor
          key={editingWord.id}
          label="Texto da palavra"
          value={editingWord.text}
          onCommit={(text) => setWordText(editingWord.id, text)}
          onClose={() => setEditingId(null)}
          className="absolute z-30 h-6 w-32 overflow-hidden rounded-xs px-2 py-0 text-xs leading-5.5 whitespace-nowrap md:text-xs"
          style={{
            left: `min(${editingWord.start * pixelsPerSecond}px, 100% - 8rem)`,
            bottom: bottomOf(editingIndex),
          }}
        />
      )}
    </div>
  );
});

type Props = Shared & { from: number; to: number };

/** Only the captions between `from` and `to` are in the page, however long the video is. */
export function WordBlocks({ from, to, ...shared }: Props) {
  const captions = useEditorStore((state) => state.captions);
  const busy = useEditorStore((state) => state.task !== null);
  const animated = useEditorStore((state) => state.style.animated);
  const uppercase = useEditorStore((state) => state.style.uppercase);
  const { untils, bases, rows } = useMemo(() => {
    const untils = captions.map((_, index) => captionUntil(captions, index, animated));
    const stairs = captions.map((caption, index) =>
      caption.words.map((word, i) => ({
        start: word.start,
        end: wordExit(caption, i, untils[index] ?? caption.end, animated).end,
      })),
    );
    const bases = stackStairs(stairs, MAX_ROWS);
    const tops = stairs.map((words, index) => (bases[index] ?? 0) + words.length);
    const highest = tops.reduce((most, top) => Math.max(most, top), MIN_ROWS);
    return { untils, bases, rows: Math.min(highest, MAX_ROWS) };
  }, [captions, animated]);

  return (
    <div
      inert={busy}
      className="relative"
      // Rows get thinner in small windows, so the video keeps most of the height.
      style={{ height: `min(${rows * ROW_HEIGHT}px, 24vh)` }}
    >
      {captions.map((caption, index) => {
        const until = untils[index] ?? caption.end;
        if (caption.start >= to || until <= from) return null;
        return (
          <WordStairs
            key={caption.id}
            caption={caption}
            until={until}
            base={bases[index] ?? 0}
            rows={rows}
            animated={animated}
            uppercase={uppercase}
            {...shared}
          />
        );
      })}
    </div>
  );
}
