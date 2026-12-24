import { useEditorStore } from '@/store/editor-store';

export const VIDEO_ACCEPT = 'video/*,.mkv';
export const SRT_ACCEPT = '.srt';

/** There is no undo or autosave yet, so replacing captions always asks first. */
export function confirmReplace(): boolean {
  if (useEditorStore.getState().captions.length === 0) return true;
  return window.confirm('As legendas atuais serão substituídas. Deseja continuar?');
}

/** Opens a chosen or dropped file: an SRT becomes captions, anything else is read as video. */
export function openFile(file: File): void {
  const { task, video, importSrt, openVideo, setMessage } = useEditorStore.getState();
  if (task) return;
  if (!file.name.toLowerCase().endsWith('.srt')) {
    if (confirmReplace()) void openVideo(file);
  } else if (!video) {
    setMessage({ kind: 'info', text: 'Abra um vídeo antes de importar o SRT.' });
  } else if (confirmReplace()) {
    void importSrt(file);
  }
}
