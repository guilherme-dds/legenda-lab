import { ArrowLeftIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useEditorStore } from '@/store/editor-store';
import { closeProject } from '@/store/projects';
import { FileButton } from './FileButton';
import { SRT_ACCEPT } from './open-file';

const SAVE_LABELS = {
  saved: 'Salvo',
  saving: 'Salvando…',
  failed: 'Não salvo',
  locked: 'Aberto em outra aba',
};

export function EditorHeader() {
  const video = useEditorStore((state) => state.video);
  const name = useEditorStore((state) => state.project?.name);
  const saveState = useEditorStore((state) => state.saveState);
  const hasCaptions = useEditorStore((state) => state.captions.length > 0);
  const busy = useEditorStore((state) => state.task !== null);
  const { transcribe, exportSrt, exportMp4 } = useEditorStore.getState();

  return (
    <header className="flex h-12 shrink-0 items-center gap-4 border-b px-4">
      <h1 className="text-sm font-bold tracking-tight">Legenda Lab</h1>
      {video && (
        <>
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => void closeProject().catch(console.error)}
          >
            <ArrowLeftIcon />
            Projetos
          </Button>
          <span className="min-w-0 truncate text-sm">{name ?? video.file.name}</span>
          {name && (
            <span
              className={cn(
                'shrink-0 text-xs text-muted-foreground',
                saveState === 'failed' && 'text-destructive',
              )}
            >
              {SAVE_LABELS[saveState]}
            </span>
          )}
          <div className="ml-auto flex shrink-0 gap-2">
            {hasCaptions && (
              <>
                {video.hasAudio && (
                  <Button variant="ghost" disabled={busy} onClick={() => void transcribe()}>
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
