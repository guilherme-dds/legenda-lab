import { useEffect, useState } from 'react';
import type { Watch } from '@/storage/database';

/** Stored data that follows its changes, or null while it loads. */
export function useStored<T>(watch: Watch<T>): T | null {
  const [value, setValue] = useState<T | null>(null);
  useEffect(() => watch(setValue), [watch]);
  return value;
}
