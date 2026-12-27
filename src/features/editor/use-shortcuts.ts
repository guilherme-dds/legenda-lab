import { useEffect, type RefObject } from 'react';
import { findCaptionAt } from '@/core/captions';
import { stepFrames } from '@/core/time';
import { togglePlay } from '@/lib/video';
import { useEditorStore } from '@/store/editor-store';
import { endGesture, startGesture } from '@/store/history';
import { nudgeCaptions, selectNeighbourWord, setEdgeAt } from './keyboard-edits';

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

/** How far a key press moves the captions, as a fraction of the frame. */
const NUDGE = 0.01;
const NUDGES: Record<string, [number, number]> = {
  arrowleft: [-NUDGE, 0],
  arrowright: [NUDGE, 0],
  arrowup: [0, -NUDGE],
  arrowdown: [0, NUDGE],
};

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
    let nudging = false;
    const onPointerDown = () => {
      focusedByPointer = true;
    };

    /** Returns whether the key was a shortcut. */
    function run(event: KeyboardEvent, video: HTMLVideoElement): boolean {
      const { cutAt, redo, removeSelected, undo, video: info } = useEditorStore.getState();
      const key = event.key.toLowerCase();
      if (event.ctrlKey || event.metaKey) {
        if (key === 'z') (event.shiftKey ? redo : undo)();
        else if (key === 'y') redo();
        else if (NUDGES[key]) {
          // Holding the key is one undo step, as a drag is.
          if (!nudging) startGesture(useEditorStore.getState());
          nudging = true;
          nudgeCaptions(...NUDGES[key]);
        } else return false;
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
        case ',':
        case '.':
          video.pause();
          selectNeighbourWord(key === '.' ? 1 : -1, seek);
          return true;
        case 'i':
        case 'o':
          setEdgeAt(key === 'i' ? 'start' : 'end', video.currentTime);
          return true;
        case 's':
          cutAt(video.currentTime);
          return true;
        case 'delete':
          removeSelected();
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

    function stopNudging() {
      if (nudging) endGesture();
      nudging = false;
    }

    // Capturing, so a tab or option left focused by a click does not react to the same key.
    window.addEventListener('keydown', onKeyDown, { capture: true });
    window.addEventListener('pointerdown', onPointerDown, { capture: true });
    window.addEventListener('keyup', stopNudging);
    window.addEventListener('blur', stopNudging);
    return () => {
      stopNudging();
      window.removeEventListener('keyup', stopNudging);
      window.removeEventListener('blur', stopNudging);
      window.removeEventListener('keydown', onKeyDown, { capture: true });
      window.removeEventListener('pointerdown', onPointerDown, { capture: true });
    };
  }, [videoRef, seek, showShortcuts]);
}
