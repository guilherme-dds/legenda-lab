import { isTauri } from '@tauri-apps/api/core';
import { useEffect, useState, type DragEvent, type ReactNode } from 'react';
import { openFile, openPath } from './open-file';

const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files');

/**
 * In the desktop app the window takes the drop before the page does, because only the window knows
 * the path of the file.
 */
function useWindowDrop(setDragging: (dragging: boolean) => void) {
  useEffect(() => {
    if (!isTauri()) return;
    const listening = import('@tauri-apps/api/webview').then(({ getCurrentWebview }) =>
      getCurrentWebview().onDragDropEvent(({ payload }) => {
        if (payload.type === 'over') return;
        setDragging(payload.type === 'enter' && payload.paths.length > 0);
        const path = payload.type === 'drop' && payload.paths[0];
        if (path) void openPath(path);
      }),
    );
    listening.catch(console.error);
    return () => void listening.then((stop) => stop()).catch(console.error);
  }, [setDragging]);
}

/** Accepts files dropped anywhere on the page. */
export function DropArea({ children }: { children: ReactNode }) {
  const [dragging, setDragging] = useState(false);
  useWindowDrop(setDragging);
  return (
    <div
      className="relative flex h-dvh flex-col"
      onDragOver={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        // Moving between children also fires dragleave.
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setDragging(false);
        const file = event.dataTransfer.files[0];
        if (file) openFile(file);
      }}
    >
      {children}
      {dragging && (
        <div className="pointer-events-none absolute inset-3 z-50 grid place-items-center rounded-lg border-2 border-dashed border-primary bg-background/85 text-lg font-semibold">
          Solte o vídeo, o projeto, o SRT ou a fonte
        </div>
      )}
    </div>
  );
}
