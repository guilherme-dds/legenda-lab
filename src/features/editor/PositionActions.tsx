import { Button } from '@/components/ui/button';
import type { Caption } from '@/core/types';
import { useEditorStore } from '@/store/editor-store';

/** Choices for a caption that was dragged over the video; the others need none. */
export function PositionActions({ caption }: { caption: Caption }) {
  const { applyPositionToAll, setPositions } = useEditorStore.getState();
  if (!caption.position) return null;
  return (
    <div className="flex items-center gap-1 text-xs text-muted-foreground">
      <span className="mr-auto">Posição própria</span>
      <Button variant="ghost" size="xs" onClick={() => applyPositionToAll(caption.id)}>
        Aplicar a todas
      </Button>
      <Button variant="ghost" size="xs" onClick={() => setPositions(new Map([[caption.id, null]]))}>
        Restaurar
      </Button>
    </div>
  );
}
