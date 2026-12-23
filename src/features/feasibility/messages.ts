import { AppError, type AppErrorCode } from '../../core/errors';

const MESSAGES: Record<AppErrorCode, string> = {
  'unsupported-browser': 'Seu navegador não tem os recursos necessários. Use o Chrome ou o Edge atualizado.',
  'unsupported-format': 'Não foi possível ler ou converter este formato de vídeo.',
  'no-audio': 'Este vídeo não tem áudio.',
  'no-speech': 'Nenhuma fala foi detectada.',
  'model-download': 'Falha ao baixar o modelo. Verifique sua conexão e tente de novo.',
  'out-of-memory': 'Faltou memória. Feche outras abas ou use um modelo ou vídeo menor.',
  'invalid-timestamps': 'O modelo devolveu tempos inválidos.',
  unknown: 'Algo deu errado.',
};

export function describeError(error: unknown): string {
  if (error instanceof DOMException && error.name === 'AbortError') return 'Cancelado.';
  if (error instanceof AppError) return `${MESSAGES[error.code]} (${error.message})`;
  return `${MESSAGES.unknown} (${error instanceof Error ? error.message : String(error)})`;
}

/** Names of the browser features this page needs and that are missing. */
export function findMissingFeatures(): string[] {
  const required = {
    WebCodecs: 'VideoEncoder' in window && 'AudioDecoder' in window,
    OffscreenCanvas: 'OffscreenCanvas' in window,
    WebAssembly: 'WebAssembly' in window,
  };
  return Object.entries(required).flatMap(([name, available]) => (available ? [] : [name]));
}
