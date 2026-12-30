import { isTauri } from '@tauri-apps/api/core';
import { lazy, Suspense, useState } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { needsFraming, outputSize, type FrameFormat, type Framing } from '@/core/frame';
import { findInstalledFonts } from '@/lib/installed-fonts';
import { useEditorStore } from '@/store/editor-store';
import { FileButton } from './FileButton';
import { FONT_ACCEPT } from './open-file';
import { ColorField, Section, SliderField } from './controls';
import { PresetPicker } from './PresetPicker';

const SavedStyles = lazy(() =>
  import('./SavedStyles').then((module) => ({ default: module.SavedStyles })),
);

const FORMATS: FrameFormat[] = ['original', '9:16', '1:1', '16:9'];

function FrameSection() {
  const size = useEditorStore((state) => state.video?.size);
  const framing = useEditorStore((state) => state.framing);
  const updateFraming = useEditorStore((state) => state.updateFraming);
  if (!size) return null;

  const output = outputSize(size, framing.format);
  const cropsSides = size.width / size.height > output.width / output.height;
  return (
    <Section title="Quadro">
      <ToggleGroup
        type="single"
        variant="outline"
        spacing={0}
        aria-label="Formato do vídeo"
        className="w-full"
        value={framing.format}
        onValueChange={(format) => {
          if (format) updateFraming({ format: format as FrameFormat });
        }}
      >
        {FORMATS.map((format) => (
          <ToggleGroupItem key={format} value={format} className="flex-1">
            {format === 'original' ? 'Original' : format}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {needsFraming(size, output) && (
        <>
          <ToggleGroup
            type="single"
            variant="outline"
            spacing={0}
            aria-label="Ajuste ao quadro"
            className="w-full"
            value={framing.mode}
            onValueChange={(mode) => {
              if (mode) updateFraming({ mode: mode as Framing['mode'] });
            }}
          >
            <ToggleGroupItem value="fill" className="flex-1">
              Preencher
            </ToggleGroupItem>
            <ToggleGroupItem value="fit" className="flex-1">
              Encaixar
            </ToggleGroupItem>
          </ToggleGroup>
          {framing.mode === 'fill' && (
            <SliderField
              label={cropsSides ? 'Corte lateral' : 'Corte vertical'}
              value={framing.focus}
              max={1}
              onChange={(focus) => updateFraming({ focus })}
            />
          )}
        </>
      )}
      <p className="text-xs text-muted-foreground tabular-nums">
        MP4 em {output.width} × {output.height}
      </p>
    </Section>
  );
}

function TextSection() {
  const style = useEditorStore((state) => state.style);
  const updateStyle = useEditorStore((state) => state.updateStyle);
  const [installed] = useState(findInstalledFonts);
  const fontFiles = useEditorStore((state) => state.fontFiles);
  const available = [...new Set([...fontFiles.map(({ name }) => name), ...installed])];
  const missing = !available.includes(style.font);

  return (
    <Section title="Texto">
      <div className="grid grid-cols-[6.5rem_1fr] items-center gap-3 text-sm">
        <label htmlFor="font" className="text-muted-foreground">
          Fonte
        </label>
        <Select value={style.font} onValueChange={(font) => updateStyle({ font })}>
          <SelectTrigger id="font" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(missing ? [style.font, ...available] : available).map((font) => (
              <SelectItem key={font} value={font}>
                {font}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {missing && (
        <p role="status" className="text-xs text-pretty text-destructive">
          A fonte {style.font} não foi encontrada, então outra será usada.{' '}
          {!isTauri() && 'Alguns navegadores, como o Brave, escondem as fontes instaladas. '}
          Carregue o arquivo dela para usá-la.
        </p>
      )}
      <FileButton accept={FONT_ACCEPT} variant="secondary" size="sm" className="self-start">
        Carregar arquivo de fonte
      </FileButton>
      <SliderField
        label="Tamanho"
        value={style.size}
        min={0.02}
        max={0.2}
        onChange={(size) => updateStyle({ size })}
      />
      <SliderField
        label="Horizontal"
        value={style.position.x}
        max={1}
        onChange={(x) => updateStyle({ position: { ...style.position, x } })}
      />
      <SliderField
        label="Altura"
        value={style.position.y}
        max={1}
        onChange={(y) => updateStyle({ position: { ...style.position, y } })}
      />
      <label className="grid grid-cols-[6.5rem_1fr] items-center gap-3 text-sm">
        <span className="text-muted-foreground">Maiúsculas</span>
        <input
          type="checkbox"
          checked={style.uppercase}
          onChange={(event) => updateStyle({ uppercase: event.target.checked })}
          className="size-4 accent-primary"
        />
      </label>
      <ColorField label="Cor" value={style.color} onChange={(color) => updateStyle({ color })} />
      {style.highlightColor !== null && (
        <ColorField
          label="Palavra falada"
          value={style.highlightColor}
          onChange={(highlightColor) => updateStyle({ highlightColor })}
        />
      )}
      <SliderField
        label="Contorno"
        value={style.outline}
        max={0.4}
        onChange={(outline) => updateStyle({ outline })}
      />
      {style.outline > 0 && (
        <ColorField
          label="Cor do contorno"
          value={style.outlineColor}
          onChange={(outlineColor) => updateStyle({ outlineColor })}
        />
      )}
      <SliderField
        label="Brilho"
        value={style.glow}
        max={1}
        onChange={(glow) => updateStyle({ glow })}
      />
      <SliderField
        label="Opacidade da sombra"
        value={style.shadow}
        max={1}
        onChange={(shadow) => updateStyle({ shadow })}
      />
    </Section>
  );
}

export function StylePanel() {
  return (
    <>
      <FrameSection />
      <Section title="Estilo">
        <PresetPicker />
        <Suspense>
          <SavedStyles />
        </Suspense>
      </Section>
      <TextSection />
    </>
  );
}
