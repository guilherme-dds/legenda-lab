import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { hasWebGpu } from '@/lib/browser-support';
import { useEditorStore, type Language } from '@/store/editor-store';
import { FileButton } from './FileButton';
import { SRT_ACCEPT } from './open-file';

const MODEL_NOTE = hasWebGpu
  ? 'Na primeira vez, baixa um modelo de cerca de 570 MB. Depois ele fica salvo neste computador.'
  : 'WebGPU não está disponível aqui, então a transcrição usa um modelo menor (cerca de 250 MB) e pode errar mais.';

export function TranscribeForm() {
  const hasAudio = useEditorStore((state) => state.video?.hasAudio ?? false);
  const language = useEditorStore((state) => state.language);
  const setLanguage = useEditorStore((state) => state.setLanguage);
  const transcribe = useEditorStore((state) => state.transcribe);

  return (
    <div className="flex flex-col gap-6 p-4">
      {hasAudio ? (
        <div className="flex flex-col gap-3">
          <label htmlFor="language" className="text-sm font-medium">
            Idioma da fala
          </label>
          <Select value={language} onValueChange={(value) => setLanguage(value as Language)}>
            <SelectTrigger id="language" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="pt">Português</SelectItem>
              <SelectItem value="en">Inglês</SelectItem>
            </SelectContent>
          </Select>
          <Button size="lg" onClick={() => void transcribe()}>
            Transcrever
          </Button>
          <p className="text-xs leading-relaxed text-pretty text-muted-foreground">{MODEL_NOTE}</p>
        </div>
      ) : (
        <p className="text-sm text-pretty text-muted-foreground">
          Este vídeo não tem áudio para transcrever, mas você pode importar legendas prontas.
        </p>
      )}
      <div className="flex flex-col gap-3 border-t pt-4">
        <p className="text-sm text-muted-foreground">Já tem as legendas?</p>
        <FileButton accept={SRT_ACCEPT} variant="secondary">
          Importar SRT
        </FileButton>
      </div>
    </div>
  );
}
