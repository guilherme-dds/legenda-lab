import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import type { LocalVideo } from '@/media/video-file';

/** The desktop side of these commands is in src-tauri/src/videos.rs. */
type Found = Omit<LocalVideo, 'url'>;

/** The time makes the address new, so a video edited since the last time is read again. */
const withUrl = (found: Found | null): LocalVideo | null =>
  found && { ...found, url: `${convertFileSrc(found.path)}?opened=${Date.now()}` };

/** Asks for a video. Null when the user gives up. */
export const pickLocalVideo = async (): Promise<LocalVideo | null> =>
  withUrl(await invoke<Found | null>('pick_video'));

/** Opens a video dropped on the window. Null when it is not a file. */
export const openLocalVideo = async (path: string): Promise<LocalVideo | null> =>
  withUrl(await invoke<Found | null>('open_video', { path }));

/** Opens the video of a project again. Null when it is not there any more. */
export const reopenLocalVideo = async (path: string): Promise<LocalVideo | null> =>
  withUrl(await invoke<Found | null>('reopen_video', { path }));

/** Reads a small dropped file, such as an SRT or a font. */
export async function readLocalFile(path: string): Promise<File> {
  const response = await fetch(convertFileSrc(path));
  if (!response.ok) throw new Error(`Cannot read the dropped file: ${response.status}`);
  return new File([await response.blob()], fileName(path));
}

export const fileName = (path: string): string => path.split(/[\\/]/).at(-1) ?? path;
