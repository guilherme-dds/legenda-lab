import { useRef, type ReactNode } from 'react';
import { Slider } from '@/components/ui/slider';
import { useEditorStore } from '@/store/editor-store';
import { endGesture, isGestureActive, startGesture } from '@/store/history';

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-b p-4 last:border-b-0">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

type SliderFieldProps = {
  label: string;
  value: number;
  min?: number;
  max: number;
  onChange: (value: number) => void;
};

/** A drag is one undo step, even when the pointer is released outside the slider. */
function startSliderDrag() {
  startGesture(useEditorStore.getState());
  window.addEventListener('pointerup', endGesture, { once: true });
  window.addEventListener('pointercancel', endGesture, { once: true });
}

/** Slider for a fraction, shown as a percentage. */
export function SliderField({ label, value, min = 0, max, onChange }: SliderFieldProps) {
  const text = `${Number((value * 100).toFixed(1)).toLocaleString('pt-BR')}%`;
  return (
    <div className="grid grid-cols-[6.5rem_1fr_3rem] items-center gap-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <Slider
        onPointerDown={startSliderDrag}
        aria-label={label}
        aria-valuetext={text}
        min={min}
        max={max}
        step={0.005}
        value={[value]}
        onValueChange={([next]) => {
          if (next !== undefined) onChange(next);
        }}
      />
      <span className="text-right text-xs tabular-nums">{text}</span>
    </div>
  );
}

type ColorFieldProps = { label: string; value: string; onChange: (value: string) => void };

/** How long the colour picker must rest before the next change is a new undo step. */
const COLOR_PAUSE = 400;

export function ColorField({ label, value, onChange }: ColorFieldProps) {
  const timer = useRef(0);

  function change(color: string) {
    if (!isGestureActive()) startGesture(useEditorStore.getState());
    onChange(color);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(endGesture, COLOR_PAUSE);
  }

  return (
    <label className="grid grid-cols-[6.5rem_1fr] items-center gap-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <input
        type="color"
        value={value}
        onChange={(event) => change(event.target.value)}
        className="h-7 w-12 cursor-pointer rounded-md border border-input bg-transparent p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
    </label>
  );
}
