import type { Caption } from '@/core/types';
import { formatTime } from '@/core/time';
import { useEditorStore } from '@/store/editor-store';

type Props = { caption: Caption; active: boolean; onSeek: (time: number) => void };

/** Miniature of the caption's timing: one mark per word, and the spoken word lights up. */
export function WordStrip({ caption, active, onSeek }: Props) {
  const activeWordId = useEditorStore((state) => (active ? state.activeWordId : null));
  const duration = caption.end - caption.start;
  const percent = (seconds: number) => `${(seconds / duration) * 100}%`;

  return (
    <button
      type="button"
      aria-label={`Ir para ${formatTime(caption.start)}`}
      onClick={() => onSeek(caption.start)}
      className="relative h-6 w-full cursor-pointer rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {caption.words.map((word) => (
        <span
          key={word.id}
          className={`absolute top-2.5 h-1 rounded-full border-r-2 border-card bg-clip-padding ${
            word.id === activeWordId ? 'bg-primary' : 'bg-foreground/25'
          }`}
          style={{
            left: percent(word.start - caption.start),
            width: percent(word.end - word.start),
          }}
        />
      ))}
    </button>
  );
}
