import {
  formatProject,
  parseProject,
  PROJECT_EXTENSION,
  type ProjectWork,
} from '@/core/project-file';
import { describeError } from '@/lib/error-messages';
import { saveFile } from '@/lib/files';
import { reopenLocalVideo } from '@/lib/local-videos';
import { isLocalVideo, type VideoFile } from '@/media/video-file';
import { lockProject } from '@/storage/project-lock';
import { useEditorStore } from './editor-store';

/** How long edits must rest before they are saved. */
const SAVE_DELAY = 800;

// Loaded on demand, so the database does not delay the first screen.
const loadStorage = () => import('@/storage/projects');

const { getState, setState, subscribe } = useEditorStore;

let timer = 0;
let saving: Promise<void> | null = null;
/** Edits never mutate, so comparing references tells whether there is something to save. */
let saved: ProjectWork | null = null;
let releaseLock: (() => void) | null = null;

const currentWork = (): ProjectWork => {
  const { captions, style, framing } = getState();
  return { captions, style, framing };
};

/** A video only becomes a project once it has captions. */
export function hasUnsavedWork(): boolean {
  const { captions, framing, project, style, video } = getState();
  if (!video) return false;
  if (!project) return captions.length > 0;
  return saved?.captions !== captions || saved.style !== style || saved.framing !== framing;
}

function setLock(release: (() => void) | null) {
  releaseLock?.();
  releaseLock = release;
}

async function keepVideo(id: string, file: VideoFile) {
  const { saveVideo } = await loadStorage();
  if (await saveVideo(id, file)) return;
  setState({
    message: {
      kind: 'info',
      text: 'Faltou espaço no navegador para guardar o vídeo. As legendas foram salvas; ao reabrir o projeto, escolha o arquivo de novo.',
    },
  });
}

async function save(): Promise<void> {
  const { project, saveState, video } = getState();
  if (!video || saveState === 'locked') return;
  if (!hasUnsavedWork()) {
    // Undoing back to what is stored leaves nothing to write.
    if (saveState === 'saving') setState({ saveState: 'saved' });
    return;
  }
  const work = currentWork();
  try {
    const storage = await loadStorage();
    if (project) {
      await storage.saveWork(project.id, work);
    } else {
      const { duration, file } = video;
      const { id, name } = await storage.createProject(
        {
          name: file.name.replace(/\.[^.]+$/, ''),
          duration,
          videoName: file.name,
          videoSize: file.size,
          videoPath: isLocalVideo(file) ? file.path : undefined,
        },
        work,
      );
      setLock(await lockProject(id));
      setState({ project: { id, name } });
      // Not awaited: a long video must not hold back the captions.
      if (!isLocalVideo(file)) keepVideo(id, file).catch(console.error);
    }
    saved = work;
    setState({ saveState: hasUnsavedWork() ? 'saving' : 'saved' });
  } catch (error) {
    console.error(error);
    setState({
      saveState: 'failed',
      message: {
        kind: 'error',
        text: 'Não foi possível salvar o projeto. Exporte o SRT para não perder as legendas.',
      },
    });
  }
}

/** Saves now what is waiting. One save runs at a time, so an old one never lands last. */
export async function saveNow(): Promise<void> {
  window.clearTimeout(timer);
  while (saving) await saving;
  saving = save().finally(() => {
    saving = null;
  });
  await saving;
}

/** Saves in the background from now on. Returns the function that stops it. */
export function startAutosave(): () => void {
  const unsubscribe = subscribe((state, previous) => {
    if (state.video !== previous.video) {
      // Just opened, so what is on screen is what is stored.
      window.clearTimeout(timer);
      saved = currentWork();
      return;
    }
    if (
      state.captions === previous.captions &&
      state.style === previous.style &&
      state.framing === previous.framing
    ) {
      return;
    }
    if (state.saveState === 'locked' || !hasUnsavedWork()) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void saveNow(), SAVE_DELAY);
    if (state.saveState !== 'saving') setState({ saveState: 'saving' });
  });
  const onHide = () => {
    if (document.visibilityState === 'hidden') void saveNow();
  };
  document.addEventListener('visibilitychange', onHide);
  return () => {
    unsubscribe();
    document.removeEventListener('visibilitychange', onHide);
  };
}

/** Saves before the editor moves on, and asks only when something would be lost. */
async function canLeave(): Promise<boolean> {
  await saveNow();
  return (
    !hasUnsavedWork() ||
    window.confirm('As últimas mudanças não foram salvas e serão perdidas. Deseja continuar?')
  );
}

/** Opens a video that starts a new project. */
export async function openNewVideo(file: VideoFile): Promise<void> {
  if (!(await canLeave())) return;
  const { openVideo, video } = getState();
  await openVideo(file);
  if (getState().video !== video) setLock(null);
}

function reportError(error: unknown): void {
  console.error(error);
  setState({ message: { kind: 'error', text: describeError(error) } });
}

async function findVideo(path: string): Promise<VideoFile | null> {
  try {
    return await reopenLocalVideo(path);
  } catch (error) {
    // Choosing the video again also works when the app may no longer open it by itself.
    console.error(error);
    return null;
  }
}

/** `file` is only needed when the video of the project cannot be found. */
export async function openProject(id: string, file?: VideoFile): Promise<void> {
  if (!(await canLeave())) return;
  const { loadProject } = await loadStorage();
  const stored = await loadProject(id).catch(reportError);
  if (!stored) return;
  const { summary, work } = stored;
  const { videoPath } = summary;
  const source = file ?? stored.file ?? (videoPath ? await findVideo(videoPath) : null);
  if (!source) {
    setState({ missingVideo: summary });
    return;
  }

  const lock = await lockProject(id);
  const { openVideo, video } = getState();
  await openVideo(source, {
    project: { id, name: summary.name },
    captions: work.captions,
    style: work.style,
    framing: work.framing,
    saveState: lock ? 'saved' : 'locked',
  });
  if (getState().video === video) {
    lock?.();
    return;
  }
  setLock(lock);
  if (!lock) {
    setState({
      message: {
        kind: 'info',
        text: 'Este projeto está aberto em outra aba. O que você mudar aqui não será salvo.',
      },
    });
    return;
  }
  if (!file && source.size !== summary.videoSize) {
    setState({
      message: {
        kind: 'info',
        text: 'O vídeo mudou desde a última vez. Confira se as legendas ainda acompanham a fala.',
      },
    });
  }
  if (source !== stored.file) keepVideo(id, source).catch(console.error);
}

export async function closeProject(): Promise<void> {
  if (!(await canLeave())) return;
  getState().closeVideo();
  setLock(null);
}

export async function deleteProject(id: string): Promise<void> {
  const lock = await lockProject(id);
  if (!lock) {
    setState({
      message: { kind: 'info', text: 'Feche este projeto na outra aba antes de excluí-lo.' },
    });
    return;
  }
  await (await loadStorage()).deleteProject(id);
  lock();
}

/** Saves a copy of a project to take to another place, such as from the browser to the app. */
export async function exportProject(id: string): Promise<void> {
  try {
    const stored = await (await loadStorage()).loadProject(id);
    if (!stored) return;
    const { duration, captionCount, name, videoName, videoSize } = stored.summary;
    // Without the path, which says nothing on another computer and may have the user's name.
    const header = { duration, captionCount, videoName, videoSize };
    const text = formatProject({ header, work: stored.work });
    await saveFile(`${name}${PROJECT_EXTENSION}`, new Blob([text], { type: 'application/json' }));
  } catch (error) {
    reportError(error);
  }
}

/** Opens a project file, which joins the list unless it is already there. */
export async function importProject(file: File): Promise<void> {
  try {
    const text = await file.text();
    const { header, work } = parseProject(text);
    const { createProject, findSameProject } = await loadStorage();
    const name = file.name.slice(0, -PROJECT_EXTENSION.length);
    // The place of the video on another computer would be of no use here.
    const project = { ...header, name, videoPath: undefined };
    const id = (await findSameProject(name, text)) ?? (await createProject(project, work)).id;
    // Opening again what is already open would only undo the last seconds.
    if (getState().project?.id !== id) await openProject(id);
  } catch (error) {
    reportError(error);
  }
}
