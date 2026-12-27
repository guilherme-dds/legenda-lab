import { completeStyle, type CaptionStyle } from '@/core/caption-style';
import { db, watch } from './database';

export const watchStyles = watch(async () => {
  const styles = await db.styles.orderBy('name').toArray();
  return styles.map((saved) => ({ ...saved, style: completeStyle(saved.style) }));
});

/** Saving under a name that exists replaces that style. */
export async function saveStyle(name: string, style: CaptionStyle): Promise<void> {
  await db.transaction('rw', db.styles, async () => {
    const existing = await db.styles.where('name').equals(name).first();
    await db.styles.put({ id: existing?.id ?? crypto.randomUUID(), name, style });
  });
}

export async function deleteStyle(id: string): Promise<void> {
  await db.styles.delete(id);
}
