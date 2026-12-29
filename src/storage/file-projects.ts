import { invoke } from '@tauri-apps/api/core';
import {
  formatProject,
  parseHeader,
  parseProject,
  toFileName,
  type ProjectFile,
  type ProjectWork,
} from '@/core/project-file';
import { isLocalVideo, type VideoFile } from '@/media/video-file';
import * as browser from './browser-projects';
import type { NewProject, ProjectSummary, StoredProject, Watch } from './database';

/** The desktop side is in src-tauri/src/projects.rs. The name of a file is also its id. */
type Entry = { name: string; modified: number; header: string };

/** Fires when this window changes the folder. */
const changes = new EventTarget();
const changed = () => changes.dispatchEvent(new Event('change'));

/** What the open project has on the disk, so saving does not have to read it first. */
let current: { id: string; file: ProjectFile } | null = null;

/** Writes one at a time, so an older one never lands last. */
let writing: Promise<unknown> = Promise.resolve();
function inOrder<T>(write: () => Promise<T>): Promise<T> {
  const result = writing.then(write);
  writing = result.catch(() => {});
  return result;
}

const read = async (id: string): Promise<ProjectFile> =>
  parseProject(await invoke<string>('read_project', { name: id }));

function update(id: string, change: (file: ProjectFile) => ProjectFile): Promise<void> {
  return inOrder(async () => {
    const file = change(current?.id === id ? current.file : await read(id));
    await invoke('save_project', { name: id, content: formatProject(file) });
    current = { id, file };
  });
}

function toHeader(project: NewProject, work: ProjectWork) {
  const { duration, videoName, videoPath, videoSize } = project;
  return { duration, videoName, videoSize, videoPath, captionCount: work.captions.length };
}

async function create(project: NewProject, work: ProjectWork): Promise<string> {
  const file = { header: toHeader(project, work), work };
  const id = await invoke<string>('create_project', {
    name: toFileName(project.name),
    content: formatProject(file),
  });
  current = { id, file };
  return id;
}

const moved = (id: string) => `legenda-lab:moved:${id}`;

/**
 * Earlier versions of the app kept projects in the database of its window. They become files, and
 * the originals stay where they were.
 */
async function moveOldProjects(): Promise<void> {
  const old = (await browser.listProjects()).filter(({ id }) => !localStorage.getItem(moved(id)));
  // The oldest goes first, so the list keeps its order.
  for (const { id } of old.reverse()) {
    const stored = await browser.loadProject(id);
    if (stored) await create(stored.summary, stored.work);
    localStorage.setItem(moved(id), 'yes');
  }
}

let moving: Promise<void> | null = null;

function toSummary({ header, modified, name }: Entry): ProjectSummary[] {
  try {
    const { videoPath, ...details } = parseHeader(header);
    const hasVideo = videoPath !== undefined;
    return [{ ...details, id: name, name, updatedAt: modified, hasVideo, videoPath }];
  } catch (error) {
    console.warn(`Ignored the project "${name}"`, error);
    return [];
  }
}

async function listProjects(): Promise<ProjectSummary[]> {
  moving ??= moveOldProjects().catch(console.error);
  await moving;
  const entries = await invoke<Entry[]>('list_projects');
  return entries.flatMap(toSummary).sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Looks at the folder again when the window comes back, as files may have changed meanwhile. */
export const watchProjects: Watch<ProjectSummary[]> = (onChange) => {
  let last = 0;
  const refresh = () => {
    const turn = ++last;
    listProjects().then((projects) => {
      if (turn === last) onChange(projects);
    }, console.error);
  };
  refresh();
  window.addEventListener('focus', refresh);
  changes.addEventListener('change', refresh);
  return () => {
    last = -1;
    window.removeEventListener('focus', refresh);
    changes.removeEventListener('change', refresh);
  };
};

export async function createProject(project: NewProject, work: ProjectWork) {
  const id = await inOrder(() => create(project, work));
  changed();
  return { id, name: id };
}

export const saveWork = (id: string, work: ProjectWork): Promise<void> =>
  update(id, ({ header }) => ({ header: { ...header, captionCount: work.captions.length }, work }));

/** Keeps where the video is. The app only knows that when it opened the video itself. */
export async function saveVideo(id: string, video: VideoFile): Promise<boolean> {
  if (isLocalVideo(video)) {
    const { name, path, size } = video;
    await update(id, ({ header, work }) => ({
      header: { ...header, videoName: name, videoSize: size, videoPath: path },
      work,
    }));
  }
  return true;
}

export async function loadProject(id: string): Promise<StoredProject> {
  const file = await inOrder(() => read(id));
  current = { id, file };
  const { videoPath } = file.header;
  const hasVideo = videoPath !== undefined;
  const summary = { ...file.header, id, name: id, updatedAt: Date.now(), hasVideo };
  return { summary, work: file.work };
}

/** The project with this name and content, which was opened from the folder itself. */
export async function findSameProject(name: string, text: string): Promise<string | null> {
  const entries = await invoke<Entry[]>('list_projects');
  if (!entries.some((entry) => entry.name === name)) return null;
  return (await invoke<string>('read_project', { name })) === text ? name : null;
}

export async function renameProject(id: string, name: string): Promise<void> {
  await inOrder(() => invoke('rename_project', { name: id, newName: toFileName(name) }));
  if (current?.id === id) current = null;
  changed();
}

export async function deleteProject(id: string): Promise<void> {
  await inOrder(() => invoke('delete_project', { name: id }));
  if (current?.id === id) current = null;
  changed();
}
