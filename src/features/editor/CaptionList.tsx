import { useEditorStore } from '@/store/editor-store';
import { CaptionRow } from './CaptionRow';
import { TranscribeForm } from './TranscribeForm';

export function CaptionList({ onSeek }: { onSeek: (time: number) => void }) {
  const captions = useEditorStore((state) => state.captions);
  const busy = useEditorStore((state) => state.task !== null);

  if (captions.length === 0) return busy ? null : <TranscribeForm />;
  return (
    <ol>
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
  );
}
