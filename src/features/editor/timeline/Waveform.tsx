import { useEffect, useRef, type RefObject } from 'react';
import type WaveSurfer from 'wavesurfer.js';

type Props = {
  peaks: Float32Array<ArrayBuffer>;
  duration: number;
  pixelsPerSecond: number;
  /** Element that scrolls the whole timeline; the waveform follows it. */
  scrollerRef: RefObject<HTMLElement | null>;
};

/**
 * Draws ready peaks, so wavesurfer never decodes the file. It stays the size of the visible area
 * and draws only the part on screen, which keeps long videos cheap.
 */
export function Waveform({ peaks, duration, pixelsPerSecond, scrollerRef }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const waveRef = useRef<WaveSurfer>(null);
  const zoomRef = useRef(pixelsPerSecond);

  useEffect(() => {
    const container = containerRef.current;
    const scroller = scrollerRef.current;
    if (!container || !scroller) return;
    let closed = false;
    const follow = () => waveRef.current?.setScroll(scroller.scrollLeft);

    // Loaded on demand: the page opens without waiting for it.
    import('wavesurfer.js').then(({ default: WaveSurfer }) => {
      if (closed) return;
      const wave = WaveSurfer.create({
        container,
        peaks: [peaks],
        duration,
        height: 'auto',
        minPxPerSec: zoomRef.current,
        barWidth: 2,
        barGap: 1,
        barRadius: 1,
        waveColor: getComputedStyle(container).color,
        cursorWidth: 0,
        interact: false,
        hideScrollbar: true,
        autoScroll: false,
      });
      waveRef.current = wave;
      wave.once('ready', follow);
    }, console.error);
    scroller.addEventListener('scroll', follow, { passive: true });
    return () => {
      closed = true;
      scroller.removeEventListener('scroll', follow);
      waveRef.current?.destroy();
      waveRef.current = null;
    };
  }, [peaks, duration, scrollerRef]);

  useEffect(() => {
    zoomRef.current = pixelsPerSecond;
    const wave = waveRef.current;
    if (!wave || !scrollerRef.current || wave.getDuration() === 0) return;
    wave.zoom(pixelsPerSecond);
    wave.setScroll(scrollerRef.current.scrollLeft);
  }, [pixelsPerSecond, scrollerRef]);

  return <div ref={containerRef} className="size-full text-foreground/30" aria-hidden />;
}
