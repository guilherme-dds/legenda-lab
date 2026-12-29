import { PROJECT_EXTENSION } from '@/core/project-file';
import { fileName, openLocalVideo, pickLocalVideo, readLocalFile } from '@/lib/local-videos';
import type { VideoFile } from '@/media/video-file';
import { useEditorStore } from '@/store/editor-store';
import { importProject, openNewVideo, openProject } from '@/store/projects';

export const VIDEO_ACCEPT = 'video/*,.mkv';
export const SRT_ACCEPT = '.srt';
export const FONT_ACCEPT = '.otf,.ttf,.woff,.woff2';
export const PROJECT_ACCEPT = PROJECT_EXTENSION;

const isFont = (name: string) => /\.(otf|ttf|woff2?)$/i.test(name);
const isSrt = (name: string) => /\.srt$/i.test(name);
const isProject = (name: string) => name.toLowerCase().endsWith(PROJECT_EXTENSION);

function openVideoFile(file: VideoFile): void {
  const { missingVideo } = useEditorStore.getState();
  if (!missingVideo) {
    openNewVideo(file).catch(console.error);
    return;
  }
  const same =
    file.size === missingVideo.videoSize ||
    window.confirm(
      `Este arquivo é diferente do usado no projeto (${missingVideo.videoName}). Deseja usá-lo mesmo assim?`,
    );
  if (same) openProject(missingVideo.id, file).catch(console.error);
}

/** Opens a chosen or dropped file: projects, SRT and fonts by extension, anything else as video. */
export function openFile(file: File): void {
  const { task, video, importFont, importSrt, setMessage } = useEditorStore.getState();
  if (task) return;
  if (isFont(file.name)) {
    void importFont(file);
  } else if (isProject(file.name)) {
    void importProject(file);
  } else if (!isSrt(file.name)) {
    openVideoFile(file);
  } else if (!video) {
    setMessage({ kind: 'info', text: 'Abra um vídeo antes de importar o SRT.' });
  } else {
    void importSrt(file);
  }
}

async function openFound(find: () => Promise<VideoFile | null>, missing?: string): Promise<void> {
  const { setMessage, task } = useEditorStore.getState();
  if (task) return;
  try {
    const video = await find();
    if (video) openVideoFile(video);
    else if (missing) setMessage({ kind: 'error', text: missing });
  } catch (error) {
    console.error(error);
    setMessage({ kind: 'error', text: 'Não foi possível abrir este arquivo.' });
  }
}

/** Asks for a video in the desktop app, which then reads it from where it is. */
export const chooseVideo = () => openFound(pickLocalVideo);

/** Like `openFile`, for the path of a file dropped on the desktop app. */
export function openPath(path: string): Promise<void> {
  const name = fileName(path);
  if (!isFont(name) && !isSrt(name) && !isProject(name)) {
    return openFound(() => openLocalVideo(path), 'Solte um arquivo de vídeo, não uma pasta.');
  }
  return readLocalFile(path).then(openFile, (error: unknown) => {
    console.error(error);
    const text = 'Não foi possível abrir este arquivo.';
    useEditorStore.getState().setMessage({ kind: 'error', text });
  });
}
