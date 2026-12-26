import { useEffect, useRef } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { STYLE_PRESETS, type StylePreset } from '@/core/caption-style';
import { drawCaption } from '@/rendering/draw-caption';
import { useEditorStore } from '@/store/editor-store';

const NAMES: Record<StylePreset, string> = {
  classic: 'Clássico',
  highlight: 'Destaque',
  cinema: 'Cinema',
  glow: 'Glow',
};
const SAMPLE = {
  id: 'sample',
  start: 0,
  end: 10,
  words: [
    { id: 'a', text: 'Sua', start: 0, end: 1 },
    { id: 'b', text: 'legenda', start: 1, end: 2 },
  ],
};
/** Relative to the thumbnail; wide fonts are smaller so the sample fits on one line. */
const SAMPLE_SIZES: Record<StylePreset, number> = {
  classic: 0.4,
  highlight: 0.3,
  cinema: 0.4,
  glow: 0.29,
};
const SAMPLE_FRAME = { width: 300, height: 100 };

/** Thumbnail made by the real renderer, so it always matches what the style does. */
function PresetSample({ preset }: { preset: StylePreset }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fontFiles = useEditorStore((state) => state.fontFiles);
  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, SAMPLE_FRAME.width, SAMPLE_FRAME.height);
    const style = {
      ...STYLE_PRESETS[preset],
      size: SAMPLE_SIZES[preset],
      position: { x: 0.5, y: 0.5 },
    };
    drawCaption(ctx, SAMPLE_FRAME, [SAMPLE], style, 3);
    // A font that has just loaded changes the sample too.
  }, [preset, fontFiles]);
  return <canvas ref={canvasRef} {...SAMPLE_FRAME} aria-hidden className="w-full" />;
}

export function PresetPicker() {
  const preset = useEditorStore((state) => state.style.preset);
  const applyPreset = useEditorStore((state) => state.applyPreset);
  return (
    <ToggleGroup
      type="single"
      aria-label="Estilo pronto"
      className="grid w-full grid-cols-2"
      value={preset}
      // Radix sends '' when the current item is clicked; that click restores the preset.
      onValueChange={(value) => applyPreset((value || preset) as StylePreset)}
    >
      {(Object.keys(NAMES) as StylePreset[]).map((name) => (
        <ToggleGroupItem
          key={name}
          value={name}
          className="h-auto flex-col gap-0.5 border bg-screen px-2 pt-1 pb-1.5 text-xs text-muted-foreground hover:bg-screen data-[state=on]:border-primary data-[state=on]:bg-screen data-[state=on]:text-foreground"
        >
          <PresetSample preset={name} />
          {NAMES[name]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
