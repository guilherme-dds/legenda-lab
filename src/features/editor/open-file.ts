import { useEditorStore } from '@/store/editor-store';

export const VIDEO_ACCEPT = 'video/*,.mkv';
export const SRT_ACCEPT = '.srt';
export const FONT_ACCEPT = '.otf,.ttf,.woff,.woff2';

/** There is no undo or autosave yet, so replacing captions always asks first. */
export function confirmReplace(): boolean {
  if (useEditorStore.getState().captions.length === 0) return true;
  return window.confirm('As legendas atuais serão substituídas. Deseja continuar?');
}

/** Opens a chosen or dropped file: SRT and fonts by extension, anything else as video. */
export function openFile(file: File): void {
  const { task, video, importFont, importSrt, openVideo, setMessage } = useEditorStore.getState();
  if (task) return;
  if (/\.(otf|ttf|woff2?)$/i.test(file.name)) {
    void importFont(file);
  } else if (!file.name.toLowerCase().endsWith('.srt')) {
    if (confirmReplace()) void openVideo(file);
  } else if (!video) {
    setMessage({ kind: 'info', text: 'Abra um vídeo antes de importar o SRT.' });
  } else if (confirmReplace()) {
    void importSrt(file);
  }
}
