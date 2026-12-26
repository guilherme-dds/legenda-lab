import { useEditorStore } from '@/store/editor-store';

export const VIDEO_ACCEPT = 'video/*,.mkv';
export const SRT_ACCEPT = '.srt';
export const FONT_ACCEPT = '.otf,.ttf,.woff,.woff2';

/** Another video starts a new history, so unlike other edits this cannot be undone. */
function confirmDiscard(): boolean {
  if (useEditorStore.getState().captions.length === 0) return true;
  return window.confirm('As legendas do vídeo atual serão descartadas. Deseja continuar?');
}

/** Opens a chosen or dropped file: SRT and fonts by extension, anything else as video. */
export function openFile(file: File): void {
  const { task, video, importFont, importSrt, openVideo, setMessage } = useEditorStore.getState();
  if (task) return;
  if (/\.(otf|ttf|woff2?)$/i.test(file.name)) {
    void importFont(file);
  } else if (!file.name.toLowerCase().endsWith('.srt')) {
    if (confirmDiscard()) void openVideo(file);
  } else if (!video) {
    setMessage({ kind: 'info', text: 'Abra um vídeo antes de importar o SRT.' });
  } else {
    void importSrt(file);
  }
}
