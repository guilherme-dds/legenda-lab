import { useEditorStore } from '@/store/editor-store';
import { openNewVideo, openProject } from '@/store/projects';

export const VIDEO_ACCEPT = 'video/*,.mkv';
export const SRT_ACCEPT = '.srt';
export const FONT_ACCEPT = '.otf,.ttf,.woff,.woff2';

function openVideoFile(file: File): void {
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

/** Opens a chosen or dropped file: SRT and fonts by extension, anything else as video. */
export function openFile(file: File): void {
  const { task, video, importFont, importSrt, setMessage } = useEditorStore.getState();
  if (task) return;
  if (/\.(otf|ttf|woff2?)$/i.test(file.name)) {
    void importFont(file);
  } else if (!file.name.toLowerCase().endsWith('.srt')) {
    openVideoFile(file);
  } else if (!video) {
    setMessage({ kind: 'info', text: 'Abra um vídeo antes de importar o SRT.' });
  } else {
    void importSrt(file);
  }
}
