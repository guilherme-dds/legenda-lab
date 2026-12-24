import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useEditorStore } from '@/store/editor-store';

export function TaskStatus() {
  const task = useEditorStore((state) => state.task);
  const cancelTask = useEditorStore((state) => state.cancelTask);
  if (!task) return null;

  const percent = task.progress === null ? null : Math.round(task.progress * 100);
  return (
    <div className="flex flex-col gap-3 border-b p-4">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span role="status" className="font-medium">
          {task.label}
        </span>
        {percent !== null && <span className="text-muted-foreground tabular-nums">{percent}%</span>}
      </div>
      <Progress
        value={percent}
        aria-label={task.label}
        className={percent === null ? 'animate-pulse' : undefined}
      />
      <Button variant="secondary" size="sm" className="self-start" onClick={cancelTask}>
        Cancelar
      </Button>
    </div>
  );
}
