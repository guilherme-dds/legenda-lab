import { useCallback, useMemo, useRef, type RefObject } from 'react';
import { outputSize, placeSource } from '@/core/frame';
import { cn } from '@/lib/utils';
import { drawCaption } from '@/rendering/draw-caption';
import { useEditorStore, type LoadedVideo } from '@/store/editor-store';
import { PositionOverlay } from './PositionOverlay';
import { PreviewZoomBar } from './PreviewZoomBar';
import { usePreviewZoom } from './use-preview-zoom';
import { useVideoClock } from './use-video-clock';

type Props = { video: LoadedVideo; videoRef: RefObject<HTMLVideoElement | null> };

const percent = (part: number, whole: number) => `${(part / whole) * 100}%`;

/** The framed video with a canvas on top, which has the size of the exported file. */
export function VideoPreview({ video, videoRef }: Props) {
  const captions = useEditorStore((state) => state.captions);
  const style = useEditorStore((state) => state.style);
  const framing = useEditorStore((state) => state.framing);
  const fontFiles = useEditorStore((state) => state.fontFiles);
  const { setPlayhead, setMessage } = useEditorStore.getState();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { zoom, zoomBy, scrollerRef, frameRef } = usePreviewZoom();

  const frame = useMemo(() => outputSize(video.size, framing.format), [video.size, framing.format]);
  const picture = placeSource(video.size, frame, framing);

  const drawAt = useCallback(
    (time: number) => {
      setPlayhead(time);
      const ctx = canvasRef.current?.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, frame.width, frame.height);
      drawCaption(ctx, frame, captions, style, time);
    },
    [setPlayhead, frame, captions, style],
  );
  // A font that has just loaded changes the drawing too.
  useVideoClock(videoRef, drawAt, fontFiles);

  return (
    <div className="group/stage relative size-full [container-type:size]">
      <div
        ref={scrollerRef}
        className={cn(
          'flex size-full [scrollbar-width:thin]',
          zoom > 1 ? 'overflow-auto' : 'overflow-hidden',
        )}
      >
        <div
          ref={frameRef}
          className="relative m-auto shrink-0 overflow-hidden rounded-sm bg-black"
          style={{
            width: `calc(min(100cqw, 100cqh * ${frame.width / frame.height}) * ${zoom})`,
            aspectRatio: `${frame.width} / ${frame.height}`,
          }}
        >
          <video
            ref={videoRef}
            src={video.url}
            className="absolute max-w-none"
            style={{
              left: percent(picture.x, frame.width),
              top: percent(picture.y, frame.height),
              width: percent(picture.width, frame.width),
              height: percent(picture.height, frame.height),
            }}
            onError={() =>
              setMessage({
                kind: 'error',
                text: 'O navegador não conseguiu reproduzir este vídeo.',
              })
            }
          />
          <canvas
            ref={canvasRef}
            width={frame.width}
            height={frame.height}
            className="pointer-events-none absolute inset-0 size-full"
          />
          <PositionOverlay
            frame={frame}
            videoRef={videoRef}
            canvasRef={canvasRef}
            scrollerRef={scrollerRef}
          />
        </div>
      </div>
      <PreviewZoomBar zoom={zoom} zoomBy={zoomBy} />
    </div>
  );
}
