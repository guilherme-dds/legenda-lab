import { invoke, isTauri } from '@tauri-apps/api/core';
import { useEffect } from 'react';
import { useEditorStore } from '@/store/editor-store';
import { hasUnsavedWork, saveNow } from '@/store/projects';
import { openFile } from './open-file';

type OpenedProject = { name: string; content: string };

/** Opens the project that was double clicked, if any (see src-tauri/src/opened.rs). */
async function openRequested(): Promise<void> {
  const { setMessage } = useEditorStore.getState();
  try {
    const project = await invoke<OpenedProject | null>('take_opened_project');
    if (!project) return;
    if (useEditorStore.getState().task) {
      const text = 'Termine ou cancele a tarefa atual antes de abrir outro projeto.';
      setMessage({ kind: 'info', text });
      return;
    }
    openFile(new File([project.content], project.name));
  } catch (error) {
    console.error(error);
    setMessage({ kind: 'error', text: 'Não foi possível abrir este projeto.' });
  }
}

/** Asks only when closing would lose something. */
async function mayClose(): Promise<boolean> {
  const { task } = useEditorStore.getState();
  if (task) {
    return window.confirm(`"${task.label}" ainda não terminou e será perdido. Fechar mesmo assim?`);
  }
  await saveNow();
  return (
    !hasUnsavedWork() ||
    window.confirm('As últimas mudanças não foram salvas e serão perdidas. Fechar mesmo assim?')
  );
}

async function connect(): Promise<() => void> {
  const [{ getCurrentWindow }, { listen }] = await Promise.all([
    import('@tauri-apps/api/window'),
    import('@tauri-apps/api/event'),
  ]);
  const stops = await Promise.all([
    getCurrentWindow().onCloseRequested(async (event) => {
      if (!(await mayClose())) event.preventDefault();
    }),
    listen('project-opened', () => void openRequested()),
  ]);
  // Only now, so a project opened in the meantime is not missed.
  await openRequested();
  return () => stops.forEach((stop) => stop());
}

/** What the desktop app does besides the page: opening files from Windows and closing. */
export function useDesktopWindow(): void {
  useEffect(() => {
    if (!isTauri()) return;
    const connection = connect();
    connection.catch(console.error);
    return () => void connection.then((disconnect) => disconnect()).catch(console.error);
  }, []);
}
