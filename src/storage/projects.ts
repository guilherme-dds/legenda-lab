import { completeStyle } from '@/core/caption-style';
import { extendHolds } from '@/core/captions';
import { db, watch, type ProjectSummary, type ProjectWork } from './database';

/** Room left for captions and the transcription model when a video is copied. */
const SPARE_BYTES = 100e6;

export const watchProjects = watch(() => db.projects.orderBy('updatedAt').reverse().toArray());

type NewProject = Omit<ProjectSummary, 'updatedAt' | 'captionCount' | 'hasVideo'>;

export async function createProject(project: NewProject, work: ProjectWork): Promise<void> {
  // Asks the browser not to clear this data when the disk is full. It may refuse.
  void navigator.storage.persist();
  await db.transaction('rw', db.projects, db.works, async () => {
    await db.projects.add({
      ...project,
      updatedAt: Date.now(),
      captionCount: work.captions.length,
      hasVideo: false,
    });
    await db.works.add({ ...work, projectId: project.id });
  });
}

export async function saveWork(id: string, work: ProjectWork): Promise<void> {
  await db.transaction('rw', db.projects, db.works, async () => {
    await db.works.put({ ...work, projectId: id });
    await db.projects.update(id, { updatedAt: Date.now(), captionCount: work.captions.length });
  });
}

/** Copies the video into the browser, which cannot reopen a file of the computer by itself. */
export async function saveVideo(projectId: string, file: File): Promise<boolean> {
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

export async function loadProject(id: string) {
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
