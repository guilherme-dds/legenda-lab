/** A video that the desktop app reads from where it is, through an address instead of a copy. */
export type LocalVideo = { path: string; name: string; size: number; url: string };

/** Browsers only hand over files, and the desktop app also knows where they are. */
export type VideoFile = File | LocalVideo;

export const isLocalVideo = (file: VideoFile): file is LocalVideo => !(file instanceof Blob);
