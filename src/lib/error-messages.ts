import { AppError, type AppErrorCode } from '@/core/errors';

const MESSAGES: Record<AppErrorCode, string> = {
  'unsupported-browser':
    'Faltam recursos para isso aqui. Use o Chrome ou o Edge atualizado, ou atualize o Windows.',
  'unsupported-format':
    'Não foi possível ler este formato. Tente um MP4 com vídeo H.264 e áudio AAC.',
  'file-too-large': 'O arquivo passa do limite de 2 GB. Exporte uma versão menor e tente de novo.',
  'no-video': 'Este arquivo não tem imagem. Escolha um vídeo.',
  'no-audio': 'Este vídeo não tem áudio para transcrever. Você ainda pode importar um SRT.',
  'no-speech': 'Nenhuma fala foi detectada neste vídeo.',
  'model-download':
    'Falha ao baixar o modelo de transcrição. Verifique sua conexão e tente de novo.',
  'out-of-memory': 'Faltou memória. Feche outros programas ou use um vídeo menor.',
  'invalid-timestamps': 'O modelo devolveu tempos inválidos. Tente transcrever de novo.',
  'invalid-project': 'Este arquivo não é um projeto do Legenda Lab ou está danificado.',
  'newer-project':
    'Este projeto foi salvo por uma versão mais nova do Legenda Lab. Atualize o app.',
  unknown: 'Algo deu errado. Tente de novo.',
};

export function describeError(error: unknown): string {
  return MESSAGES[error instanceof AppError ? error.code : 'unknown'];
}

export function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}
