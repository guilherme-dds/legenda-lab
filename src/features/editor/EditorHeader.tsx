import { Button } from '@/components/ui/button';
import { useEditorStore } from '@/store/editor-store';
import { FileButton } from './FileButton';
import { confirmReplace, SRT_ACCEPT, VIDEO_ACCEPT } from './open-file';

export function EditorHeader() {
  const video = useEditorStore((state) => state.video);
  const hasCaptions = useEditorStore((state) => state.captions.length > 0);
  const busy = useEditorStore((state) => state.task !== null);
  const { transcribe, exportSrt, exportMp4 } = useEditorStore.getState();

  return (
    <header className="flex h-12 shrink-0 items-center gap-4 border-b px-4">
      <h1 className="text-sm font-bold tracking-tight">Legenda Lab</h1>
      {video && (
        <>
          <span className="min-w-0 truncate text-sm text-muted-foreground">{video.file.name}</span>
          <div className="ml-auto flex shrink-0 gap-2">
            <FileButton accept={VIDEO_ACCEPT} variant="ghost" disabled={busy}>
              Trocar vídeo
            </FileButton>
            {hasCaptions && (
              <>
                {video.hasAudio && (
                  <Button
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      if (confirmReplace()) void transcribe();
                    }}
                  >
                    Transcrever de novo
                  </Button>
                )}
                <FileButton accept={SRT_ACCEPT} variant="ghost" disabled={busy}>
                  Importar SRT
                </FileButton>
                <Button variant="ghost" disabled={busy} onClick={exportSrt}>
                  Exportar SRT
                </Button>
                <Button disabled={busy} onClick={() => void exportMp4()}>
                  Exportar MP4
                </Button>
              </>
            )}
          </div>
        </>
      )}
    </header>
  );
}
