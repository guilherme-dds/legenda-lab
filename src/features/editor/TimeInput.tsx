import { formatTime, parseTime } from '@/core/time';
import { DraftInput } from './DraftInput';

type Props = { label: string; value: number; onCommit: (value: number) => void };

export function TimeInput({ label, value, onCommit }: Props) {
  return (
    <DraftInput
      label={label}
      text={formatTime(value)}
      parse={parseTime}
      className="w-19"
      onCommit={onCommit}
    />
  );
}
