import { lazy, Suspense } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useEditorStore } from '@/store/editor-store';
import { CaptionList } from './CaptionList';
import { StylePanel } from './StylePanel';
import { TaskStatus } from './TaskStatus';

// Brings the database along, which the first screen does not wait for.
const ProjectList = lazy(() =>
  import('./ProjectList').then((module) => ({ default: module.ProjectList })),
);

export function SidePanel({ onSeek }: { onSeek: (time: number) => void }) {
  const count = useEditorStore((state) => state.captions.length);
  const hasVideo = useEditorStore((state) => state.video !== null);
  const busy = useEditorStore((state) => state.task !== null);

  return (
    <aside aria-label="Edição" className="flex w-96 shrink-0 flex-col border-l">
      {hasVideo ? (
        <Tabs defaultValue="captions" className="min-h-0 flex-1 gap-0">
          <TabsList variant="line" className="h-11! w-full shrink-0 gap-4 border-b px-4">
            <TabsTrigger value="captions" className="flex-none px-0 after:bottom-0!">
              Legendas
              {count > 0 && (
                <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
              )}
            </TabsTrigger>
            <TabsTrigger value="style" className="mr-auto flex-none px-0 after:bottom-0!">
              Estilo
            </TabsTrigger>
          </TabsList>
          <TaskStatus />
          {/* Both stay mounted, so switching tabs keeps the scroll position of the list. */}
          <TabsContent
            forceMount
            value="captions"
            inert={busy}
            className="min-h-0 overflow-y-auto data-[state=inactive]:hidden"
          >
            <CaptionList onSeek={onSeek} />
          </TabsContent>
          <TabsContent
            forceMount
            value="style"
            inert={busy}
            className="min-h-0 overflow-y-auto data-[state=inactive]:hidden"
          >
            <StylePanel />
          </TabsContent>
        </Tabs>
      ) : (
        <>
          <h2 className="flex h-11 shrink-0 items-center border-b px-4 text-sm font-medium">
            Projetos
          </h2>
          <TaskStatus />
          <Suspense>
            <ProjectList />
          </Suspense>
        </>
      )}
    </aside>
  );
}
