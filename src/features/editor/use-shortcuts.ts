import { useEffect, type RefObject } from 'react';
import { findCaptionAt } from '@/core/captions';
import { stepFrames } from '@/core/time';
import { togglePlay } from '@/lib/video';
import { useEditorStore } from '@/store/editor-store';

const TEXT_FIELDS = 'textarea, select, input:not([type=checkbox], [type=color])';
const SLIDERS = '[role=slider]:not([data-seek])';

/** Whether the focused element has its own use for the key. */
function belongsToFocus(event: KeyboardEvent, focusedByPointer: boolean): boolean {
  const { target, key } = event;
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest(`${TEXT_FIELDS}, [role=dialog], [role=listbox]`)) return true;
  if (event.ctrlKey || event.metaKey) return false;
  if (target.closest(SLIDERS)) return key.startsWith('Arrow');
  // A button reached with Tab keeps its keys; one left focused by a click does not.
  return !focusedByPointer && target.closest('button, input') !== null;
}

/** Selects the caption before or after the current one and goes to it. */
function selectNeighbour(time: number, step: 1 | -1, seek: (time: number) => void) {
  const { captions, selectedCaptionId, select } = useEditorStore.getState();
  const current =
    captions.find(({ id }) => id === selectedCaptionId) ?? findCaptionAt(captions, time);
  const next = current
    ? captions[captions.indexOf(current) + step]
    : step > 0
      ? captions.find(({ start }) => start > time)
      : captions.findLast(({ end }) => end <= time);
  if (!next) return;
  select(next.id);
  seek(next.start);
}

export function useShortcuts(
  videoRef: RefObject<HTMLVideoElement | null>,
  seek: (time: number) => void,
  showShortcuts: () => void,
): void {
  useEffect(() => {
    let focusedByPointer = true;
    const onPointerDown = () => {
      focusedByPointer = true;
    };

    /** Returns whether the key was a shortcut. */
    function run(event: KeyboardEvent, video: HTMLVideoElement): boolean {
      const {
        cutAt,
        redo,
        remove,
        selectedCaptionId,
        undo,
        video: info,
      } = useEditorStore.getState();
      const key = event.key.toLowerCase();
      if (event.ctrlKey || event.metaKey) {
        if (key === 'z') (event.shiftKey ? redo : undo)();
        else if (key === 'y') redo();
        else return false;
        return true;
      }
      const direction = key === 'arrowright' || key === 'arrowdown' ? 1 : -1;
      switch (key) {
        case ' ':
          if (!event.repeat) togglePlay(video);
          return true;
        case 'arrowleft':
        case 'arrowright':
          video.pause();
          seek(
            event.shiftKey
              ? video.currentTime + direction
              : stepFrames(video.currentTime, info?.frameRate ?? 30, direction),
          );
          return true;
        case 'arrowup':
        case 'arrowdown':
          selectNeighbour(video.currentTime, direction, seek);
          return true;
        case 's':
          cutAt(video.currentTime);
          return true;
        case 'delete':
          if (selectedCaptionId) remove(selectedCaptionId);
          return true;
        case '?':
          showShortcuts();
          return true;
        default:
          return false;
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Tab') focusedByPointer = false;
      const video = videoRef.current;
      if (!video || event.altKey || event.isComposing) return;
      if (belongsToFocus(event, focusedByPointer)) return;
      if (!run(event, video)) return;
      event.preventDefault();
      event.stopPropagation();
    }

    // Capturing, so a tab or option left focused by a click does not react to the same key.
    window.addEventListener('keydown', onKeyDown, { capture: true });
    window.addEventListener('pointerdown', onPointerDown, { capture: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown, { capture: true });
      window.removeEventListener('pointerdown', onPointerDown, { capture: true });
    };
  }, [videoRef, seek, showShortcuts]);
}
