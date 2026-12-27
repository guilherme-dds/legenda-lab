import { useEffect, useRef, type CSSProperties } from 'react';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

type Props = {
  label: string;
  value: string;
  className?: string;
  style?: CSSProperties;
  onCommit: (text: string) => void;
  onClose: () => void;
};

/** Field that opens over a text. Enter or leaving it saves, and Escape gives up. */
export function TextEditor({ label, value, className, style, onCommit, onClose }: Props) {
  const field = useRef<HTMLTextAreaElement>(null);
  /** Closing takes the focus away, which would save again. */
  const closed = useRef(false);

  useEffect(() => {
    field.current?.focus({ preventScroll: true });
    field.current?.select();
  }, []);

  function close(save: boolean) {
    if (closed.current) return;
    closed.current = true;
    if (save && field.current) onCommit(field.current.value);
    onClose();
  }

  return (
    <Textarea
      ref={field}
      aria-label={label}
      rows={1}
      defaultValue={value}
      className={cn('min-h-0 resize-none bg-popover dark:bg-popover', className)}
      style={style}
      // The timeline would take the pointer to move the playhead.
      onPointerDown={(event) => event.stopPropagation()}
      onBlur={() => close(true)}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key !== 'Enter' && event.key !== 'Escape') return;
        event.preventDefault();
        close(event.key === 'Enter');
      }}
    />
  );
}
