import { useEditorStore } from '@/store/editor-store';
import { CaptionRow } from './CaptionRow';
import { TaskStatus } from './TaskStatus';
import { TranscribeForm } from './TranscribeForm';

export function CaptionPanel({ onSeek }: { onSeek: (time: number) => void }) {
  const captions = useEditorStore((state) => state.captions);
  const hasVideo = useEditorStore((state) => state.video !== null);
  const busy = useEditorStore((state) => state.task !== null);

  return (
    <aside aria-label="Legendas" className="flex w-96 shrink-0 flex-col border-l">
      <div className="flex h-11 shrink-0 items-center justify-between border-b px-4">
        <h2 className="text-sm font-semibold">Legendas</h2>
        {captions.length > 0 && (
          <span className="text-xs text-muted-foreground tabular-nums">{captions.length}</span>
        )}
      </div>
      <TaskStatus />
      {captions.length > 0 ? (
        <ol inert={busy} className="min-h-0 flex-1 overflow-y-auto">
          {captions.map((caption, index) => (
            <CaptionRow
              key={caption.id}
              caption={caption}
              number={index + 1}
              isLast={index === captions.length - 1}
              onSeek={onSeek}
            />
          ))}
        </ol>
      ) : (
        !busy &&
        (hasVideo ? (
          <TranscribeForm />
        ) : (
          <p className="p-4 text-sm text-pretty text-muted-foreground">
            As legendas aparecem aqui depois que você abrir um vídeo.
          </p>
        ))
      )}
    </aside>
  );
}
