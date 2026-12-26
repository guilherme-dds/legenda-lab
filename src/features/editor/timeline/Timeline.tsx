import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
} from 'react';
import { formatTime } from '@/core/time';
import { rulerTimes } from '@/core/timeline';
import { useEditorStore, type LoadedVideo } from '@/store/editor-store';
import { useVideoClock } from '@/features/editor/use-video-clock';
import { CaptionBlocks } from './CaptionBlocks';
import { Toolbar } from './Toolbar';
import { Waveform } from './Waveform';

const DEFAULT_ZOOM = 80;
const MAX_ZOOM = 320;
const ZOOM_STEP = 1.5;

type Props = {
  video: LoadedVideo;
  videoRef: RefObject<HTMLVideoElement | null>;
  onSeek: (time: number) => void;
  onShowShortcuts: () => void;
};

export function Timeline({ video, videoRef, onSeek, onShowShortcuts }: Props) {
  const { duration } = video;
  const peaks = useEditorStore((state) => state.peaks);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const rulerRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);
  /** Time that must stay at the same place on screen after a zoom. */
  const anchorRef = useRef<{ time: number; x: number }>(null);
  const lastTimeRef = useRef(0);
  const [width, setWidth] = useState(0);
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  /** Scroll position in whole screens, so scrolling only renders when a new one is reached. */
  const [screen, setScreen] = useState(0);

  const fit = width / duration;
  const pixelsPerSecond = Math.max(fit, Math.min(zoom, MAX_ZOOM));
  const from = ((screen - 1) * width) / pixelsPerSecond;
  const to = Math.min(duration, ((screen + 2) * width) / pixelsPerSecond);

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const observer = new ResizeObserver(() => setWidth(scroller.clientWidth));
    observer.observe(scroller);
    return () => observer.disconnect();
  }, []);

  const zoomBy = useCallback(
    (factor: number, x?: number) => {
      const scroller = scrollerRef.current;
      if (!scroller) return;
      const playhead = (videoRef.current?.currentTime ?? 0) * pixelsPerSecond - scroller.scrollLeft;
      const visible = playhead >= 0 && playhead <= scroller.clientWidth;
      const anchor = x ?? (visible ? playhead : scroller.clientWidth / 2);
      const next = Math.max(fit, Math.min(pixelsPerSecond * factor, MAX_ZOOM));
      if (next === pixelsPerSecond) return;
      anchorRef.current = { time: (scroller.scrollLeft + anchor) / pixelsPerSecond, x: anchor };
      setZoom(next);
    },
    [fit, pixelsPerSecond, videoRef],
  );

  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    if (!anchor || !scrollerRef.current) return;
    scrollerRef.current.scrollLeft = anchor.time * pixelsPerSecond - anchor.x;
    anchorRef.current = null;
  }, [pixelsPerSecond]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    // React listens to wheel passively, which would let the browser zoom the page.
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) {
        event.preventDefault();
        const x = event.clientX - scroller.getBoundingClientRect().left;
        zoomBy(Math.exp(-event.deltaY / 400), x);
      } else if (event.deltaX === 0 && !event.shiftKey) {
        event.preventDefault();
        scroller.scrollLeft += event.deltaY;
      }
    };
    scroller.addEventListener('wheel', onWheel, { passive: false });
    return () => scroller.removeEventListener('wheel', onWheel);
  }, [zoomBy]);

  // Runs on every frame while playing, so it writes to the page without rendering.
  const showTime = useCallback(
    (time: number) => {
      const scroller = scrollerRef.current;
      if (!scroller || !playheadRef.current) return;
      const x = time * pixelsPerSecond;
      playheadRef.current.style.transform = `translateX(${x}px)`;
      if (Math.floor(time) !== Math.floor(lastTimeRef.current)) {
        rulerRef.current?.setAttribute('aria-valuenow', String(Math.floor(time)));
        rulerRef.current?.setAttribute('aria-valuetext', formatTime(time));
      }
      const hidden = x < scroller.scrollLeft || x > scroller.scrollLeft + scroller.clientWidth;
      if (hidden && time !== lastTimeRef.current) {
        scroller.scrollLeft = x - scroller.clientWidth * 0.1;
      }
      lastTimeRef.current = time;
    },
    [pixelsPerSecond],
  );
  useVideoClock(videoRef, showTime);

  function seekToPointer(event: PointerEvent<HTMLElement>) {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
    onSeek(Math.max(0, Math.min(x / pixelsPerSecond, duration)));
  }

  return (
    <section aria-label="Linha do tempo" className="shrink-0 border-t">
      <Toolbar
        videoRef={videoRef}
        duration={duration}
        canZoomIn={pixelsPerSecond < MAX_ZOOM}
        canZoomOut={pixelsPerSecond > fit}
        onZoomIn={() => zoomBy(ZOOM_STEP)}
        onZoomOut={() => zoomBy(1 / ZOOM_STEP)}
        onShowShortcuts={onShowShortcuts}
      />
      <div
        ref={scrollerRef}
        className="h-26 overflow-x-scroll overflow-y-hidden bg-screen [scrollbar-width:thin]"
        onScroll={(event) => setScreen(Math.floor(event.currentTarget.scrollLeft / width))}
      >
        <div
          className="relative flex h-full flex-col overflow-x-clip"
          style={{ width: duration * pixelsPerSecond }}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            seekToPointer(event);
          }}
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) seekToPointer(event);
          }}
        >
          <div
            ref={rulerRef}
            role="slider"
            tabIndex={0}
            data-seek
            aria-label="Posição do vídeo"
            aria-valuemin={0}
            aria-valuemax={Math.floor(duration)}
            aria-valuenow={0}
            className="relative h-6 shrink-0 cursor-pointer text-[0.6875rem] text-muted-foreground tabular-nums outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            {width > 0 &&
              rulerTimes(from, to, pixelsPerSecond).map((time) => (
                <span
                  key={time}
                  className="absolute inset-y-0 border-l pt-0.5 pl-1.5"
                  style={{ left: time * pixelsPerSecond }}
                >
                  {formatTime(time).split('.')[0]}
                </span>
              ))}
          </div>
          <div className="relative mb-1.5 min-h-0 flex-1">
            <div className="sticky left-0 h-full" style={{ width }}>
              {peaks && width > 0 && (
                <Waveform
                  peaks={peaks}
                  duration={duration}
                  pixelsPerSecond={pixelsPerSecond}
                  scrollerRef={scrollerRef}
                />
              )}
            </div>
            <CaptionBlocks
              from={from}
              to={to}
              pixelsPerSecond={pixelsPerSecond}
              videoRef={videoRef}
              onSeek={onSeek}
            />
          </div>
          <div
            ref={playheadRef}
            className="pointer-events-none absolute inset-y-0 left-0 z-20 w-px bg-foreground will-change-transform before:absolute before:-left-1 before:size-2 before:rounded-b-full before:bg-foreground"
          />
        </div>
      </div>
    </section>
  );
}
