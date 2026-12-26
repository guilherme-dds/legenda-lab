import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { formatTime, parseTime } from '@/core/time';

type Props = { label: string; value: number; onCommit: (value: number) => void };

/** Time field that applies on Enter or blur, discards on Escape and flags unreadable text. */
export function TimeInput({ label, value, onCommit }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && parseTime(draft) === null;

  function commit() {
    const time = draft === null ? null : parseTime(draft);
    // Unchanged text is skipped, or rounding to hundredths would shift the caption.
    if (time !== null && draft !== formatTime(value)) onCommit(time);
    setDraft(null);
  }

  return (
    <Input
      aria-label={label}
      aria-invalid={invalid}
      inputMode="decimal"
      className="h-7 w-19 px-1.5 text-center text-xs tabular-nums md:text-xs"
      value={draft ?? formatTime(value)}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') setDraft(null);
      }}
    />
  );
}
