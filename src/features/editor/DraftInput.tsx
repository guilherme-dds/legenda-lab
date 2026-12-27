import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

type Props<T> = {
  label: string;
  /** Current value as text. */
  text: string;
  /** Null for text that cannot be read, which is flagged and never applied. */
  parse: (text: string) => T | null;
  className?: string;
  onCommit: (value: T) => void;
};

/** Field that applies on Enter or blur, discards on Escape and flags unreadable text. */
export function DraftInput<T>({ label, text, parse, className, onCommit }: Props<T>) {
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && parse(draft) === null;

  function commit() {
    // Unchanged text is skipped, because what it shows may be rounded.
    const value = draft === null || draft === text ? null : parse(draft);
    if (value !== null) onCommit(value);
    setDraft(null);
  }

  return (
    <Input
      aria-label={label}
      aria-invalid={invalid}
      className={cn('h-7 px-1.5 text-center text-xs tabular-nums md:text-xs', className)}
      value={draft ?? text}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') setDraft(null);
      }}
    />
  );
}
