import Dexie, { liveQuery, type EntityTable } from 'dexie';
import type { CaptionStyle } from '@/core/caption-style';
import type { Framing } from '@/core/frame';
import type { Caption } from '@/core/types';

/** What the list of projects shows. The heavy parts live in their own tables. */
export type ProjectSummary = {
  id: string;
  name: string;
  updatedAt: number;
  duration: number;
  captionCount: number;
  videoName: string;
  videoSize: number;
  /** False when there was no room for a copy of the video. */
  hasVideo: boolean;
};
export type ProjectWork = { captions: readonly Caption[]; style: CaptionStyle; framing: Framing };
export type SavedStyle = { id: string; name: string; style: CaptionStyle };

/** The schema only lists the indexes; every other field is stored too. */
export const db = new Dexie('legenda-lab') as Dexie & {
  projects: EntityTable<ProjectSummary, 'id'>;
  works: EntityTable<ProjectWork & { projectId: string }, 'projectId'>;
  videos: EntityTable<{ projectId: string; file: File }, 'projectId'>;
  styles: EntityTable<SavedStyle, 'id'>;
};
db.version(1).stores({
  projects: 'id, updatedAt',
  works: 'projectId',
  videos: 'projectId',
  styles: 'id, name',
});

export type Watch<T> = (onChange: (value: T) => void) => () => void;

/** Calls back with the result now and whenever it changes, even from another tab. */
export function watch<T>(query: () => Promise<T>): Watch<T> {
  return (onChange) => {
    const subscription = liveQuery(query).subscribe(onChange, console.error);
    return () => subscription.unsubscribe();
  };
}
