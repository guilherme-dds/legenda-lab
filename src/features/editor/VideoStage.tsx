import { FilmIcon } from 'lucide-react';
import type { RefObject } from 'react';
import { useEditorStore } from '@/store/editor-store';
import { FileButton } from './FileButton';
import { VIDEO_ACCEPT } from './open-file';
import { Transport } from './Transport';
import { VideoPreview } from './VideoPreview';

export function VideoStage({ videoRef }: { videoRef: RefObject<HTMLVideoElement | null> }) {
  const video = useEditorStore((state) => state.video);
  const busy = useEditorStore((state) => state.task !== null);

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
    // The key resets the player and its controls when another video is opened.
    <section key={video.url} className="flex min-w-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 bg-screen p-4">
        <VideoPreview video={video} videoRef={videoRef} />
      </div>
      <Transport videoRef={videoRef} duration={video.duration} />
    </section>
  );
}
