import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export const MAX_PREVIEW_ZOOM = 6;

/** Zoom of the preview, from 1 (the whole frame). Only the size on the page changes. */
export function usePreviewZoom() {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  /** Point of the frame, in fractions of it, that must stay under the same place on screen. */
  const anchorRef = useRef<{ x: number; y: number; clientX: number; clientY: number }>(null);
  const [zoom, setZoom] = useState(1);

  /** Around the given point of the screen, or the middle of what is visible. */
  const zoomBy = useCallback(
    (factor: number, pointer?: { clientX: number; clientY: number }) => {
      const scroller = scrollerRef.current?.getBoundingClientRect();
      const frame = frameRef.current?.getBoundingClientRect();
      const next = Math.max(1, Math.min(zoom * factor, MAX_PREVIEW_ZOOM));
      if (!scroller || !frame || next === zoom) return;
      const clientX = pointer?.clientX ?? scroller.left + scroller.width / 2;
      const clientY = pointer?.clientY ?? scroller.top + scroller.height / 2;
      anchorRef.current = {
        x: (clientX - frame.left) / frame.width,
        y: (clientY - frame.top) / frame.height,
        clientX,
        clientY,
      };
      setZoom(next);
    },
    [zoom],
  );

  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    const scroller = scrollerRef.current;
    const frame = frameRef.current?.getBoundingClientRect();
    if (!anchor || !scroller || !frame) return;
    scroller.scrollLeft += frame.left + anchor.x * frame.width - anchor.clientX;
    scroller.scrollTop += frame.top + anchor.y * frame.height - anchor.clientY;
    anchorRef.current = null;
  }, [zoom]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    // React listens to wheel passively, which would let the browser zoom the page.
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      zoomBy(Math.exp(-event.deltaY / 400), event);
    };
    scroller.addEventListener('wheel', onWheel, { passive: false });
    return () => scroller.removeEventListener('wheel', onWheel);
  }, [zoomBy]);

  return { zoom, zoomBy, scrollerRef, frameRef };
}
