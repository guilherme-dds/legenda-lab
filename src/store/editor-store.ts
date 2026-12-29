import { temporal } from 'zundo';
import { create, type StateCreator } from 'zustand';
import { STYLE_PRESETS, type CaptionStyle, type StylePreset } from '@/core/caption-style';
import { setCaptionPositions } from '@/core/caption-position';
import { findCaptionAt, groupWords, cleanPunctuation } from '@/core/captions';
import {
  cutCaptions,
  mergeWithNext,
  moveCaption,
  removeCaption,
  setCaptionText,
  setCaptionTimes,
  setWordText,
  splitCaption,
} from '@/core/edit-captions';
import { moveWords, removeWords, resizeWords, setWordTimes } from '@/core/edit-words';
import { DEFAULT_FRAMING, type Framing } from '@/core/frame';
import { NO_GROUP, toggleWords, type Selection } from '@/core/selection';
import { formatSrt, parseSrt } from '@/core/srt';
import type { Caption, Position } from '@/core/types';
import { spokenWordIndex } from '@/core/word-animation';
import { exportVideo } from '@/export/export-video';
import { describeError, isAbort } from '@/lib/error-messages';
import { readTextFile, saveFile } from '@/lib/files';
import { loadLocalFonts } from '@/lib/local-fonts';
import { extractAudio } from '@/media/extract-audio';
import { extractPeaks } from '@/media/extract-peaks';
import type { VideoInfo } from '@/media/inspect-video';
import { isLocalVideo, type VideoFile } from '@/media/video-file';
import { registerFont, type FontFile } from '@/rendering/register-font';
import { loadFontFiles, saveFontFile } from '@/storage/font-files';
import type { ProjectSummary } from '@/storage/database';
import { WhisperTranscriber } from '@/transcription/whisper-transcriber';
import { gestureCaptions, historyOptions, isGestureActive, type Work } from './history';

export type Language = 'pt' | 'en';
export type LoadedVideo = VideoInfo & { file: VideoFile; url: string };
type Message = { kind: 'error' | 'info'; text: string };
/** `progress` goes from 0 to 1 and is null while it cannot be measured. */
type Task = { label: string; progress: number | null };

/** `locked` means that another tab has the project, so this one does not save. */
type SaveState = 'saved' | 'saving' | 'failed' | 'locked';
type StoredProject = Work & { project: { id: string; name: string }; saveState: SaveState };

type EditorState = Selection & {
  video: LoadedVideo | null;
  /** Null until the video has something worth saving. */
  project: { id: string; name: string } | null;
  saveState: SaveState;
  /** Project chosen in the list whose video must be picked again. */
  missingVideo: ProjectSummary | null;
  /** Loudness over time for the waveform; null while it loads or without audio. */
  peaks: Float32Array<ArrayBuffer> | null;
  captions: readonly Caption[];
  style: CaptionStyle;
  framing: Framing;
  /** Fonts loaded from files; installed ones may be hidden by the browser. */
  fontFiles: FontFile[];
  language: Language;
  task: Task | null;
  message: Message | null;
  /** Caption and word at the playhead. Kept as ids so rows only render when they change. */
  activeCaptionId: string | null;
  activeWordId: string | null;

  /** Starts from scratch, or from a stored project. */
  openVideo: (file: VideoFile, stored?: StoredProject) => Promise<void>;
  closeVideo: () => void;
  transcribe: () => Promise<void>;
  cancelTask: () => void;
  importSrt: (file: File) => Promise<void>;
  exportSrt: () => void;
  exportMp4: () => Promise<void>;

  importFont: (file: File) => Promise<void>;
  restoreFonts: () => Promise<void>;

  setLanguage: (language: Language) => void;
  setMessage: (message: Message | null) => void;
  applyPreset: (preset: StylePreset) => void;
  updateStyle: (change: Partial<CaptionStyle>) => void;
  updateFraming: (change: Partial<Framing>) => void;
  setPlayhead: (time: number) => void;
  select: (captionId: string | null, wordId?: string) => void;
  /** Adds words to the selection or takes them out of it. */
  toggleSelected: (wordIds: readonly string[]) => void;
  undo: () => void;
  redo: () => void;

  setText: (id: string, text: string) => void;
  setWordText: (wordId: string, text: string) => void;
  setTimes: (id: string, times: { start?: number; end?: number }) => void;
  move: (id: string, start: number) => void;
  setWordTimes: (wordId: string, times: { start?: number; end?: number }) => void;
  moveWords: (wordIds: ReadonlySet<string>, shift: number) => void;
  resizeWords: (wordIds: ReadonlySet<string>, edge: 'start' | 'end', shift: number) => void;
  /** By caption id. Null puts a caption back where the style says. */
  setPositions: (positions: ReadonlyMap<string, Position | null>) => void;
  /** Makes the position of one caption the usual one, for all of them. */
  applyPositionToAll: (id: string) => void;
  cutAt: (time: number) => void;
  split: (id: string, wordIndex: number) => void;
  merge: (id: string) => void;
  remove: (id: string) => void;
  /** Removes the selected words, or the whole selected caption. */
  removeSelected: () => void;
};

const createEditor: StateCreator<EditorState, [['temporal', unknown]]> = (set, get) => {
  let controller: AbortController | null = null;
  let peaksController: AbortController | null = null;

  /** Runs one cancellable task at a time and turns failures into messages. */
  async function runTask(label: string, work: (signal: AbortSignal) => Promise<void>) {
    if (get().task) return;
    const current = new AbortController();
    controller = current;
    set({ task: { label, progress: null }, message: null });
    try {
      await work(current.signal);
    } catch (error) {
      if (isAbort(error)) {
        set({ message: { kind: 'info', text: 'Operação cancelada.' } });
      } else {
        console.error(error);
        set({ message: { kind: 'error', text: describeError(error) } });
      }
    } finally {
      controller = null;
      set({ task: null });
    }
  }

  const baseName = () =>
    get().project?.name ?? get().video?.file.name.replace(/\.[^.]+$/, '') ?? 'legendas';

  const edit = (change: (captions: readonly Caption[]) => readonly Caption[]) => {
    if (get().task) return;
    const captions = change(gestureCaptions() ?? get().captions);
    if (captions !== get().captions) set({ captions });
  };

  const wordOptions = () => ({
    animated: get().style.animated,
    duration: get().video?.duration,
  });

  /** Replaces what is open, which also ends its history and background work. */
  function setVideo(video: LoadedVideo | null, stored?: StoredProject) {
    const previous = get().video;
    if (previous) URL.revokeObjectURL(previous.url);
    peaksController?.abort();
    set({
      video,
      project: null,
      saveState: 'saved',
      missingVideo: null,
      peaks: null,
      captions: [],
      activeCaptionId: null,
      activeWordId: null,
      selectedCaptionId: null,
      selectedWordId: null,
      groupWordIds: NO_GROUP,
      ...stored,
    });
    useEditorStore.temporal.getState().clear();
  }

  /** Runs in the background, because the waveform is a help and the editor works without it. */
  async function loadPeaks(file: VideoFile) {
    const current = new AbortController();
    peaksController = current;
    try {
      set({ peaks: await extractPeaks(file, current.signal) });
    } catch (error) {
      if (!isAbort(error)) console.error(error);
    }
  }

  return {
    video: null,
    project: null,
    saveState: 'saved',
    missingVideo: null,
    peaks: null,
    captions: [],
    style: STYLE_PRESETS.classic,
    framing: DEFAULT_FRAMING,
    fontFiles: [],
    language: 'pt',
    task: null,
    message: null,
    activeCaptionId: null,
    activeWordId: null,
    selectedCaptionId: null,
    selectedWordId: null,
    groupWordIds: NO_GROUP,

    openVideo: (file, stored) =>
      runTask('Abrindo vídeo', async () => {
        // Loaded on demand, because the video library is a large part of the code.
        const { inspectVideo } = await import('@/media/inspect-video');
        const info = await inspectVideo(file);
        const url = isLocalVideo(file) ? file.url : URL.createObjectURL(file);
        setVideo({ ...info, file, url }, stored);
        if (info.hasAudio) void loadPeaks(file);
      }),
    closeVideo: () => {
      if (!get().task) setVideo(null);
    },

    transcribe: () =>
      runTask('Extraindo áudio', async (signal) => {
        const { video, language } = get();
        if (!video) return;
        const report = (label: string) => (progress: number) => set({ task: { label, progress } });

        const audio = await extractAudio(video.file, {
          signal,
          onProgress: report('Extraindo áudio'),
        });
        set({ task: { label: 'Preparando modelo', progress: null } });
        const transcriber = new WhisperTranscriber({
          onDownload: (loaded, total) => {
            // Small configuration files come first and say nothing about the real size.
            if (total < 50e6) return;
            report(`Carregando modelo (${Math.round(total / 1e6)} MB)`)(loaded / total);
          },
          onFallback: (failed, error) => {
            console.warn('Transcription fell back from', failed, error);
            set({ task: { label: 'Trocando para o modelo menor', progress: null } });
          },
        });
        const words = await transcriber.transcribe(audio.samples, {
          language,
          signal,
          onProgress: report('Transcrevendo'),
        });
        set({ captions: cleanPunctuation(groupWords(words, video.duration)) });
      }),

    cancelTask: () => controller?.abort(),

    importSrt: (file) =>
      runTask('Importando SRT', async () => {
        const { captions, skipped } = parseSrt(await readTextFile(file));
        if (captions.length === 0) {
          set({
            message: { kind: 'error', text: 'Nenhuma legenda válida foi encontrada neste SRT.' },
          });
          return;
        }
        set({ captions: cleanPunctuation(captions) });
        if (skipped > 0) {
          const text =
            skipped === 1
              ? '1 legenda foi ignorada por ter texto vazio ou tempo inválido.'
              : `${skipped} legendas foram ignoradas por terem texto vazio ou tempo inválido.`;
          set({ message: { kind: 'info', text } });
        }
      }),

    exportSrt: () => {
      const srt = new Blob([formatSrt(get().captions)], { type: 'text/plain;charset=utf-8' });
      saveFile(`${baseName()}.srt`, srt).catch((error: unknown) => {
        console.error(error);
        set({ message: { kind: 'error', text: 'Não foi possível salvar o SRT.' } });
      });
    },

    exportMp4: () =>
      runTask('Exportando MP4', async (signal) => {
        const { video, captions, style, framing, fontFiles } = get();
        const fontFile = fontFiles.find(({ name }) => name === style.font);
        if (!video) return;
        const result = await exportVideo(
          { file: video.file, captions, style, framing, fontFile },
          {
            signal,
            onProgress: (progress) => set({ task: { label: 'Exportando MP4', progress } }),
          },
        );
        if (!(await saveFile(`${baseName()}-legendado.mp4`, result.video))) return;
        const text =
          result.audio === 'transcoded'
            ? 'MP4 exportado. O áudio precisou ser convertido.'
            : 'MP4 exportado.';
        set({ message: { kind: 'info', text } });
      }),

    importFont: async (file) => {
      const font = { name: file.name.replace(/\.[^.]+$/, ''), data: file };
      try {
        await registerFont(font);
      } catch (error) {
        console.error(error);
        set({ message: { kind: 'error', text: 'Não foi possível ler este arquivo de fonte.' } });
        return;
      }
      set((state) => ({
        fontFiles: [...state.fontFiles.filter(({ name }) => name !== font.name), font],
        style: { ...state.style, font: font.name },
        message: { kind: 'info', text: `Fonte ${font.name} carregada.` },
      }));
      // The font already works; failing to keep it only means choosing it again next time.
      await saveFontFile(font).catch(console.error);
    },

    restoreFonts: async () => {
      const sources = await Promise.allSettled([loadFontFiles(), loadLocalFonts()]);
      const found = sources.flatMap((source) =>
        source.status === 'fulfilled' ? source.value : [],
      );
      // A font chosen by hand comes first and wins over an installed one with the same name.
      const fonts = found.filter(
        (font, index) => found.findIndex(({ name }) => name === font.name) === index,
      );
      const results = await Promise.allSettled(fonts.map(registerFont));
      set({ fontFiles: fonts.filter((_, index) => results[index]?.status === 'fulfilled') });
    },

    setLanguage: (language) => set({ language }),
    setMessage: (message) => set({ message }),
    applyPreset: (preset) => set({ style: STYLE_PRESETS[preset] }),
    updateStyle: (change) => set((state) => ({ style: { ...state.style, ...change } })),
    updateFraming: (change) => set((state) => ({ framing: { ...state.framing, ...change } })),

    setPlayhead: (time) => {
      const caption = findCaptionAt(get().captions, time);
      const word = caption?.words[spokenWordIndex(caption, time)];
      const activeCaptionId = caption?.id ?? null;
      const activeWordId = word?.id ?? null;
      const state = get();
      if (state.activeCaptionId !== activeCaptionId || state.activeWordId !== activeWordId) {
        set({ activeCaptionId, activeWordId });
      }
    },

    select: (captionId, wordId) => {
      const state = get();
      const selectedWordId = wordId ?? null;
      if (
        state.selectedCaptionId !== captionId ||
        state.selectedWordId !== selectedWordId ||
        state.groupWordIds !== NO_GROUP
      ) {
        set({ selectedCaptionId: captionId, selectedWordId, groupWordIds: NO_GROUP });
      }
    },
    toggleSelected: (wordIds) => set((state) => toggleWords(state.captions, state, wordIds)),
    undo: () => {
      if (!get().task && !isGestureActive()) useEditorStore.temporal.getState().undo();
    },
    redo: () => {
      if (!get().task && !isGestureActive()) useEditorStore.temporal.getState().redo();
    },

    setText: (id, text) => edit((captions) => setCaptionText(captions, id, text)),
    setWordText: (wordId, text) => edit((captions) => setWordText(captions, wordId, text)),
    setTimes: (id, times) =>
      edit((captions) => setCaptionTimes(captions, id, times, get().video?.duration)),
    move: (id, start) =>
      edit((captions) => moveCaption(captions, id, start, get().video?.duration)),
    setWordTimes: (wordId, times) =>
      edit((captions) => setWordTimes(captions, wordId, times, wordOptions())),
    moveWords: (wordIds, shift) =>
      edit((captions) => moveWords(captions, wordIds, shift, wordOptions())),
    resizeWords: (wordIds, edge, shift) =>
      edit((captions) => resizeWords(captions, wordIds, edge, shift, wordOptions())),
    setPositions: (positions) => edit((captions) => setCaptionPositions(captions, positions)),
    applyPositionToAll: (id) => {
      const { captions, style, task } = get();
      const position = captions.find((caption) => caption.id === id)?.position;
      if (task || !position) return;
      set({
        style: { ...style, position },
        captions: captions.map((caption) => ({ ...caption, position: undefined })),
      });
    },
    cutAt: (time) => edit((captions) => cutCaptions(captions, time)),
    split: (id, wordIndex) => edit((captions) => splitCaption(captions, id, wordIndex)),
    merge: (id) => edit((captions) => mergeWithNext(captions, id)),
    remove: (id) => {
      const { captions, selectedCaptionId, select } = get();
      const index = captions.findIndex((caption) => caption.id === id);
      edit((current) => removeCaption(current, id));
      // The selection moves on, so several captions can be deleted in a row.
      if (selectedCaptionId === id && get().captions !== captions) {
        select((get().captions[index] ?? get().captions.at(-1))?.id ?? null);
      }
    },
    removeSelected: () => {
      const { captions, groupWordIds, selectedCaptionId, selectedWordId, select, remove } = get();
      if (groupWordIds.size > 0) {
        edit((current) => removeWords(current, groupWordIds));
        if (get().captions !== captions) select(null);
        return;
      }
      if (!selectedCaptionId) return;
      if (!selectedWordId) return remove(selectedCaptionId);
      const words = captions.find(({ id }) => id === selectedCaptionId)?.words ?? [];
      const index = words.findIndex(({ id }) => id === selectedWordId);
      edit((current) => removeWords(current, new Set([selectedWordId])));
      if (get().captions === captions) return;
      // Never falls back to the caption, or the next Delete would take a whole phrase.
      const neighbour = words[index + 1] ?? words[index - 1];
      if (neighbour) select(selectedCaptionId, neighbour.id);
      else select(null);
    },
  };
};

export const useEditorStore = create<EditorState>()(
  temporal(createEditor, historyOptions<EditorState>()),
);
