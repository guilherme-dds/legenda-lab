import { completeStyle } from '@/core/caption-style';
import { extendHolds } from '@/core/captions';
import { isLocalVideo, type VideoFile } from '@/media/video-file';
import type { ProjectWork } from '@/core/project-file';
import { db, watch, type NewProject, type StoredProject } from './database';

/** Room left for captions and the transcription model when a video is copied. */
const SPARE_BYTES = 100e6;

export const listProjects = () => db.projects.orderBy('updatedAt').reverse().toArray();
export const watchProjects = watch(listProjects);

export async function createProject(project: NewProject, work: ProjectWork) {
  const id = crypto.randomUUID();
  // Asks the browser not to clear this data when the disk is full. It may refuse.
  void navigator.storage.persist();
  await db.transaction('rw', db.projects, db.works, async () => {
    await db.projects.add({
      ...project,
      id,
      updatedAt: Date.now(),
      captionCount: work.captions.length,
      hasVideo: false,
    });
    await db.works.add({ ...work, projectId: id });
  });
  return { id, name: project.name };
}

export async function saveWork(id: string, work: ProjectWork): Promise<void> {
  await db.transaction('rw', db.projects, db.works, async () => {
    await db.works.put({ ...work, projectId: id });
    await db.projects.update(id, { updatedAt: Date.now(), captionCount: work.captions.length });
  });
}

/**
 * Copies the video into the browser, which cannot reopen a file of the computer by itself. False
 * when there is no room for it.
 */
export async function saveVideo(projectId: string, file: VideoFile): Promise<boolean> {
  if (isLocalVideo(file)) return false;
  const { quota = 0, usage = 0 } = await navigator.storage.estimate();
  if (quota - usage < file.size + SPARE_BYTES) return false;
  try {
    await db.transaction('rw', db.projects, db.videos, async () => {
      // The project may have been deleted while the copy waited for its turn.
      if (!(await db.projects.update(projectId, { hasVideo: true }))) return;
      await db.videos.put({ projectId, file });
    });
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}

export async function loadProject(id: string): Promise<StoredProject | undefined> {
  const [summary, work, video] = await Promise.all([
    db.projects.get(id),
    db.works.get(id),
    db.videos.get(id),
  ]);
  if (!summary || !work) return undefined;
  const captions = extendHolds(work.captions, summary.duration);
  return {
    summary,
    work: { ...work, captions, style: completeStyle(work.style) },
    file: video?.file,
  };
}

export async function renameProject(id: string, name: string): Promise<void> {
  await db.projects.update(id, { name });
}

export async function deleteProject(id: string): Promise<void> {
  await db.transaction('rw', db.projects, db.works, db.videos, async () => {
    await Promise.all([db.projects.delete(id), db.works.delete(id), db.videos.delete(id)]);
  });
}

/** Here every opened file becomes a new project, because its origin is unknown. */
export const findSameProject: (name: string, text: string) => Promise<string | null> = () =>
  Promise.resolve(null);
