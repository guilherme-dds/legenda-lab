import { isTauri } from '@tauri-apps/api/core';
import { DownloadIcon, FolderOpenIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatAgo, formatBytes } from '@/core/format';
import { formatTime } from '@/core/time';
import type { ProjectSummary } from '@/storage/database';
import { renameProject, watchProjects } from '@/storage/projects';
import { useEditorStore } from '@/store/editor-store';
import { deleteProject, exportProject, openProject } from '@/store/projects';
import { FileButton } from './FileButton';
import { PROJECT_ACCEPT } from './open-file';
import { useStored } from './use-stored';

function RenameField({ project, onDone }: { project: ProjectSummary; onDone: () => void }) {
  const [name, setName] = useState(project.name);

  function commit() {
    const trimmed = name.trim();
    if (trimmed && trimmed !== project.name) {
      renameProject(project.id, trimmed).catch(console.error);
    }
    onDone();
  }

  return (
    <Input
      autoFocus
      aria-label="Nome do projeto"
      className="h-8 flex-1"
      value={name}
      onFocus={(event) => event.target.select()}
      onChange={(event) => setName(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) commit();
        if (event.key === 'Escape') onDone();
      }}
    />
  );
}

function ProjectRow({ project, now }: { project: ProjectSummary; now: number }) {
  const busy = useEditorStore((state) => state.task !== null);
  const [renaming, setRenaming] = useState(false);
  const { captionCount, duration, hasVideo, id, name, updatedAt, videoSize } = project;

  function remove() {
    const question = `Excluir o projeto "${name}"? Isso não pode ser desfeito. O vídeo original continua no seu computador.`;
    if (window.confirm(question)) deleteProject(id).catch(console.error);
  }

  return (
    <li className="flex items-center gap-1 border-b py-1.5 pr-3 pl-2">
      {renaming ? (
        <RenameField project={project} onDone={() => setRenaming(false)} />
      ) : (
        <>
          <button
            type="button"
            disabled={busy}
            onClick={() => void openProject(id).catch(console.error)}
            className="min-w-0 flex-1 rounded-md px-2 py-1.5 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex items-baseline gap-3">
              <span className="truncate text-sm font-medium">{name}</span>
              <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                {formatAgo(updatedAt, now)}
              </span>
            </span>
            <span className="block truncate text-xs text-muted-foreground tabular-nums">
              {formatTime(duration).split('.')[0]} · {captionCount}{' '}
              {captionCount === 1 ? 'legenda' : 'legendas'} ·{' '}
              {hasVideo ? formatBytes(videoSize) : 'falta o vídeo'}
            </span>
          </button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            aria-label={`Exportar ${name}`}
            title="Exportar projeto"
            onClick={() => void exportProject(id)}
          >
            <DownloadIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            aria-label={`Renomear ${name}`}
            title="Renomear"
            onClick={() => setRenaming(true)}
          >
            <PencilIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            aria-label={`Excluir ${name}`}
            title="Excluir"
            onClick={remove}
          >
            <Trash2Icon />
          </Button>
        </>
      )}
    </li>
  );
}

function StorageUse({ projects }: { projects: ProjectSummary[] }) {
  const [estimate, setEstimate] = useState<StorageEstimate | null>(null);
  useEffect(() => {
    navigator.storage.estimate().then(setEstimate, console.error);
  }, [projects]);
  if (!estimate?.quota) return null;
  return (
    <p className="px-4 pb-4 text-xs text-pretty text-muted-foreground">
      {formatBytes(estimate.usage ?? 0)} usados de {formatBytes(estimate.quota)}, com o modelo de
      transcrição. Limpar os dados do navegador apaga os projetos.
    </p>
  );
}

function OpenProjectButton() {
  const busy = useEditorStore((state) => state.task !== null);
  return (
    <FileButton
      accept={PROJECT_ACCEPT}
      variant="secondary"
      size="sm"
      className="m-4 self-start"
      disabled={busy}
    >
      <FolderOpenIcon />
      Abrir projeto
    </FileButton>
  );
}

export function ProjectList() {
  const projects = useStored(watchProjects);
  const [now] = useState(() => Date.now());
  if (!projects) return null;
  if (projects.length === 0) {
    return (
      <>
        <p className="px-4 pt-4 text-sm text-pretty text-muted-foreground">
          Seus projetos aparecem aqui. Eles são salvos sozinhos{' '}
          {isTauri() ? 'em Documentos\\Legenda Lab' : 'neste navegador'} assim que o vídeo tem
          legendas.
        </p>
        <OpenProjectButton />
      </>
    );
  }
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <ul>
        {projects.map((project) => (
          <ProjectRow key={project.id} project={project} now={now} />
        ))}
      </ul>
      <OpenProjectButton />
      {isTauri() ? (
        <p className="px-4 pb-4 text-xs text-pretty text-muted-foreground">
          Cada projeto é um arquivo em Documentos\Legenda Lab.
        </p>
      ) : (
        <StorageUse projects={projects} />
      )}
    </div>
  );
}
