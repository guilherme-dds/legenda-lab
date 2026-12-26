import { FilmIcon } from 'lucide-react';
import { useEffect, type RefObject } from 'react';
import { useEditorStore } from '@/store/editor-store';
import { FileButton } from './FileButton';
import { VIDEO_ACCEPT } from './open-file';

/** Follows the playhead on every frame; `timeupdate` alone fires only about 4 times a second. */
function usePlayhead(videoRef: RefObject<HTMLVideoElement | null>, url: string | undefined) {
  const setPlayhead = useEditorStore((state) => state.setPlayhead);
  const captions = useEditorStore((state) => state.captions);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let frame = 0;
    const update = () => setPlayhead(video.currentTime);
    const loop = () => {
      update();
      frame = requestAnimationFrame(loop);
    };
    const start = () => {
      cancelAnimationFrame(frame);
      loop();
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      update();
    };
    video.addEventListener('play', start);
    video.addEventListener('pause', stop);
    video.addEventListener('seeking', update);
    if (video.paused) update();
    else start();
    return () => {
      cancelAnimationFrame(frame);
      video.removeEventListener('play', start);
      video.removeEventListener('pause', stop);
      video.removeEventListener('seeking', update);
    };
  }, [videoRef, url, captions, setPlayhead]);
}

export function VideoStage({ videoRef }: { videoRef: RefObject<HTMLVideoElement | null> }) {
  const video = useEditorStore((state) => state.video);
  const busy = useEditorStore((state) => state.task !== null);
  const setMessage = useEditorStore((state) => state.setMessage);
  usePlayhead(videoRef, video?.url);

  if (!video) {
    return (
      <section className="grid min-h-0 flex-1 place-items-center bg-screen p-6">
        <div className="flex max-w-sm flex-col items-center gap-3 text-center">
          <FilmIcon className="size-8 text-muted-foreground" aria-hidden />
          <h2 className="text-xl font-semibold text-balance">Arraste um vídeo para cá</h2>
          <p className="mb-2 text-sm text-pretty text-muted-foreground">
            MP4, MOV, MKV ou WebM de até 2 GB. O vídeo não sai do seu computador.
          </p>
          <FileButton accept={VIDEO_ACCEPT} size="lg" disabled={busy}>
            Escolher vídeo
          </FileButton>
        </div>
      </section>
    );
  }

  return (
    <section className="grid min-h-0 min-w-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center bg-screen p-4">
      <video
        key={video.url}
        ref={videoRef}
        src={video.url}
        controls
        className="max-h-full max-w-full rounded-sm"
        onError={() =>
          setMessage({ kind: 'error', text: 'O navegador não conseguiu reproduzir este vídeo.' })
        }
      />
    </section>
  );
}
