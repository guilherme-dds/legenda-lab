import { useState, type DragEvent, type ReactNode } from 'react';
import { openFile } from './open-file';

const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files');

/** Accepts files dropped anywhere on the page. */
export function DropArea({ children }: { children: ReactNode }) {
  const [dragging, setDragging] = useState(false);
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
          Solte o vídeo, o SRT ou a fonte
        </div>
      )}
    </div>
  );
}
