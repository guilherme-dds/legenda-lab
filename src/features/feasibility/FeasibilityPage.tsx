import { useEffect, useRef, useState } from 'react';
import { groupWords } from '../../core/captions';
import type { Word } from '../../core/types';
import { exportVideo } from '../../export/export-video';
import { extractAudio } from '../../media/extract-audio';
import type { WhisperDevice, WhisperModel } from '../../transcription/whisper-protocol';
import { WhisperTranscriber, type WhisperAttempt } from '../../transcription/whisper-transcriber';
import { describeError, findMissingFeatures } from './messages';

const DEVICE_CHOICES: Record<string, readonly WhisperDevice[]> = {
  auto: ['webgpu', 'wasm'],
  webgpu: ['webgpu'],
  wasm: ['wasm'],
};

type Metrics = {
  duration?: number;
  extractMs?: number;
  attempts?: WhisperAttempt[];
  exportMs?: number;
  exportBytes?: number;
  exportAudio?: string;
};

const missingFeatures = findMissingFeatures();
const percent = (value: number) => `${Math.round(value * 100)}%`;

export function FeasibilityPage() {
  const [file, setFile] = useState<File | null>(null);
  const [model, setModel] = useState<WhisperModel>('turbo');
  const [device, setDevice] = useState('auto');
  const [language, setLanguage] = useState('pt');
  const [status, setStatus] = useState('Escolha um vídeo de cerca de 30 segundos.');
  const [busy, setBusy] = useState(false);
  const [words, setWords] = useState<Word[]>([]);
  const [metrics, setMetrics] = useState<Metrics>({});
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);
  useEffect(
    () => () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    },
    [videoUrl],
  );

  async function run(task: (signal: AbortSignal) => Promise<void>) {
    controller.current = new AbortController();
    setBusy(true);
    try {
      await task(controller.current.signal);
    } catch (error) {
      setStatus(describeError(error));
    } finally {
      setBusy(false);
    }
  }

  const transcribe = (source: File) =>
    run(async (signal) => {
      setWords([]);
      setVideoUrl(null);
      const attempts: WhisperAttempt[] = [];

      const extractStart = performance.now();
      const audio = await extractAudio(source, {
        signal,
        onProgress: (progress) => setStatus(`Extraindo áudio: ${percent(progress)}`),
      });
      const base = { duration: audio.duration, extractMs: performance.now() - extractStart };
      setMetrics(base);

      setStatus('Preparando o modelo…');
      const transcriber = new WhisperTranscriber({
        model,
        devices: model === 'turbo' ? ['webgpu'] : DEVICE_CHOICES[device],
        onDownload: (loaded, total) =>
          setStatus(`Carregando modelo: ${percent(loaded / total)} de ${Math.round(total / 1e6)} MB`),
        onAttempt: (attempt) => {
          attempts.push(attempt);
          setMetrics({ ...base, attempts: [...attempts] });
        },
      });
      const result = await transcriber.transcribe(audio.samples, {
        language,
        signal,
        onProgress: (progress) => setStatus(`Transcrevendo: ${percent(progress)}`),
      });
      setWords(result);
      setStatus(`Transcrição concluída: ${result.length} palavras.`);
    });

  const exportMp4 = (source: File) =>
    run(async (signal) => {
      const result = await exportVideo(source, groupWords(words), {
        signal,
        onProgress: (progress) => setStatus(`Exportando: ${percent(progress)}`),
      });
      setVideoUrl(URL.createObjectURL(result.video));
      setMetrics((current) => ({
        ...current,
        exportMs: result.exportMs,
        exportBytes: result.video.size,
        exportAudio: result.audio,
      }));
      setStatus('Exportação concluída.');
    });

  return (
    <main style={{ maxWidth: 720, margin: '2rem auto', fontFamily: 'system-ui' }}>
      <h1>Legenda Lab: teste de viabilidade</h1>
      <p>O vídeo não sai do seu computador. O modelo é baixado na primeira vez.</p>
      {missingFeatures.length > 0 && (
        <p role="alert">
          Recursos ausentes neste navegador: {missingFeatures.join(', ')}. Use o Chrome ou o Edge.
        </p>
      )}

      <fieldset disabled={busy}>
        <legend>Entrada</legend>
        <label>
          Vídeo{' '}
          <input
            type="file"
            accept="video/*"
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
              setWords([]);
              setMetrics({});
              setVideoUrl(null);
            }}
          />
        </label>{' '}
        <label>
          Idioma{' '}
          <select value={language} onChange={(event) => setLanguage(event.target.value)}>
            <option value="pt">Português</option>
            <option value="en">Inglês</option>
          </select>
        </label>{' '}
        <label>
          Modelo{' '}
          <select value={model} onChange={(event) => setModel(event.target.value as WhisperModel)}>
            <option value="base">base</option>
            <option value="small">small</option>
            <option value="turbo">large-v3-turbo (só WebGPU)</option>
          </select>
        </label>{' '}
        <label>
          Processamento{' '}
          <select value={device} onChange={(event) => setDevice(event.target.value)}>
            <option value="auto">automático</option>
            <option value="webgpu">só WebGPU</option>
            <option value="wasm">só WASM</option>
          </select>
        </label>
      </fieldset>

      <p>
        <button disabled={!file || busy} onClick={() => file && void transcribe(file)}>
          Transcrever
        </button>{' '}
        <button
          disabled={!file || busy || words.length === 0}
          onClick={() => file && void exportMp4(file)}
        >
          Exportar MP4
        </button>{' '}
        <button disabled={!busy} onClick={() => controller.current?.abort()}>
          Cancelar
        </button>
      </p>
      <p role="status">{status}</p>

      {videoUrl && (
        <section>
          <video src={videoUrl} controls style={{ maxHeight: 480 }} />
          <p>
            <a href={videoUrl} download="legenda-lab.mp4">
              Baixar MP4
            </a>
          </p>
        </section>
      )}

      <h2>Medições</h2>
      <pre id="metrics">{JSON.stringify(metrics, null, 2)}</pre>
      <h2>Palavras</h2>
      <ol id="words">
        {words.map((word) => (
          <li key={word.id}>
            {word.start.toFixed(2)}–{word.end.toFixed(2)} {word.text}
          </li>
        ))}
      </ol>
    </main>
  );
}
