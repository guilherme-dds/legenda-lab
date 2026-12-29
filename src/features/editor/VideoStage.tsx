import { isTauri } from '@tauri-apps/api/core';
import { FilmIcon } from 'lucide-react';
import type { RefObject } from 'react';
import { Button } from '@/components/ui/button';
import { useEditorStore } from '@/store/editor-store';
import { FileButton } from './FileButton';
import { chooseVideo, VIDEO_ACCEPT } from './open-file';
import { VideoPreview } from './VideoPreview';

export function VideoStage({ videoRef }: { videoRef: RefObject<HTMLVideoElement | null> }) {
  const video = useEditorStore((state) => state.video);
  const missingVideo = useEditorStore((state) => state.missingVideo);
  const busy = useEditorStore((state) => state.task !== null);

  if (!video) {
    return (
      <section className="grid min-h-0 flex-1 place-items-center bg-screen p-6">
        <div className="flex max-w-sm flex-col items-center gap-3 text-center">
          <FilmIcon className="size-8 text-muted-foreground" aria-hidden />
          <h2 className="text-xl font-semibold text-balance">
            {missingVideo ? 'Escolha o vídeo de novo' : 'Arraste um vídeo para cá'}
          </h2>
          <p className="mb-2 text-sm text-pretty text-muted-foreground">
            {missingVideo
              ? `As legendas de "${missingVideo.name}" estão salvas, mas ${missingVideo.videoPath ? 'o vídeo não está mais no mesmo lugar' : 'não há cópia do vídeo'}. Arraste ou escolha o arquivo ${missingVideo.videoName}.`
              : 'MP4, MOV, MKV ou WebM de até 2 GB. O vídeo não sai do seu computador.'}
          </p>
          {isTauri() ? (
            <Button size="lg" disabled={busy} onClick={() => void chooseVideo()}>
              Escolher vídeo
            </Button>
          ) : (
            <FileButton accept={VIDEO_ACCEPT} size="lg" disabled={busy}>
              Escolher vídeo
            </FileButton>
          )}
          {missingVideo && (
            <Button variant="ghost" onClick={() => useEditorStore.setState({ missingVideo: null })}>
              Cancelar
            </Button>
          )}
        </div>
      </section>
    );
  }

  return (
    // The key resets the player and its controls when another video is opened.
    <section key={video.url} className="min-w-0 flex-1 bg-screen p-4">
      <VideoPreview video={video} videoRef={videoRef} />
    </section>
  );
}
