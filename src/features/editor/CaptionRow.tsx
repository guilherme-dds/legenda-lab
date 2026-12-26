import { CombineIcon, ScissorsIcon, Trash2Icon } from 'lucide-react';
import { memo, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { captionText } from '@/core/captions';
import { toTexts } from '@/core/spread-words';
import type { Caption } from '@/core/types';
import { cn } from '@/lib/utils';
import { useEditorStore } from '@/store/editor-store';
import { PositionActions } from './PositionActions';
import { TimeInput } from './TimeInput';
import { WordStrip } from './WordStrip';

type Props = { caption: Caption; number: number; isLast: boolean; onSeek: (time: number) => void };

export const CaptionRow = memo(function CaptionRow({ caption, number, isLast, onSeek }: Props) {
  const active = useEditorStore((state) => state.activeCaptionId === caption.id);
  const selected = useEditorStore((state) => state.selectedCaptionId === caption.id);
  const { setText, setTimes, split, merge, remove, select } = useEditorStore.getState();
  const [draft, setDraft] = useState<string | null>(null);
  const row = useRef<HTMLLIElement>(null);
  const wordsBeforeCaret = useRef(0);

  useEffect(() => {
    // Never scroll away from a field the user is typing in.
    const typing = row.current?.parentElement?.contains(document.activeElement);
    if ((active || selected) && !typing) row.current?.scrollIntoView({ block: 'nearest' });
  }, [active, selected]);

  function commitText() {
    if (draft !== null) setText(caption.id, draft);
    setDraft(null);
  }

  function splitAtCaret() {
    const count = caption.words.length;
    const caret = wordsBeforeCaret.current;
    split(caption.id, caret > 0 && caret < count ? caret : Math.ceil(count / 2));
    wordsBeforeCaret.current = 0;
  }

  return (
    <li
      ref={row}
      aria-current={active || undefined}
      onFocus={() => select(caption.id)}
      className={cn(
        '[contain-intrinsic-size:auto_6.8rem] [content-visibility:auto] flex scroll-my-2 flex-col gap-0.5 border-b border-l-2 border-l-transparent px-4 pt-2.5 pb-1.5',
        active && 'border-l-primary',
        (active || selected) && 'bg-card',
      )}
    >
      <div className="flex items-center gap-1.5">
        <span className="w-6 text-xs text-muted-foreground tabular-nums">{number}</span>
        <TimeInput
          label={`Início da legenda ${number}`}
          value={caption.start}
          onCommit={(start) => setTimes(caption.id, { start })}
        />
        <TimeInput
          label={`Fim da legenda ${number}`}
          value={caption.end}
          onCommit={(end) => setTimes(caption.id, { end })}
        />
        <div className="ml-auto flex text-muted-foreground">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Dividir legenda ${number}`}
            title="Dividir no cursor"
            disabled={caption.words.length < 2}
            onClick={splitAtCaret}
          >
            <ScissorsIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Juntar legenda ${number} com a próxima`}
            title="Juntar com a próxima"
            disabled={isLast}
            onClick={() => merge(caption.id)}
          >
            <CombineIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Excluir legenda ${number}`}
            title="Excluir"
            onClick={() => remove(caption.id)}
          >
            <Trash2Icon />
          </Button>
        </div>
      </div>
      <Textarea
        aria-label={`Texto da legenda ${number}`}
        rows={1}
        className="min-h-0 resize-none border-transparent bg-transparent px-2 py-1 text-[0.95rem] font-medium hover:border-input dark:bg-transparent"
        value={draft ?? captionText(caption)}
        onFocus={() => {
          if (!active) onSeek(caption.start);
        }}
        onChange={(event) => setDraft(event.target.value)}
        onSelect={(event) => {
          const { value, selectionStart } = event.currentTarget;
          wordsBeforeCaret.current = toTexts(value.slice(0, selectionStart)).length;
        }}
        onBlur={commitText}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.currentTarget.blur();
          }
          if (event.key === 'Escape') setDraft(null);
        }}
      />
      <div className="px-2">
        <WordStrip caption={caption} active={active} onSeek={onSeek} />
        <PositionActions caption={caption} />
      </div>
    </li>
  );
});
