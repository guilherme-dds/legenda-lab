import { useRef, type ReactNode } from 'react';
import { Slider } from '@/components/ui/slider';
import { formatPercent, parseColor, parsePercent } from '@/core/format';
import { useEditorStore } from '@/store/editor-store';
import { endGesture, isGestureActive, startGesture } from '@/store/history';
import { DraftInput } from './DraftInput';

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-b p-4 last:border-b-0">
      <h2 className="text-sm font-semibold">{title}</h2>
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

/** Slider for a fraction, with a field to type it as a percentage. */
export function SliderField({ label, value, min = 0, max, onChange }: SliderFieldProps) {
  const text = formatPercent(value);
  return (
    <div className="grid grid-cols-[6.5rem_1fr_3.5rem] items-center gap-3 text-sm">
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
      <DraftInput
        label={`${label}, valor em porcentagem`}
        text={text}
        parse={parsePercent}
        onCommit={(typed) => onChange(Math.max(min, Math.min(typed, max)))}
      />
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
    <div className="grid grid-cols-[6.5rem_1fr_5rem] items-center gap-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <input
        type="color"
        aria-label={label}
        value={value}
        onChange={(event) => change(event.target.value)}
        className="h-7 w-12 cursor-pointer rounded-md border border-input bg-transparent p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <DraftInput
        label={`${label}, código da cor`}
        text={value}
        parse={parseColor}
        onCommit={onChange}
      />
    </div>
  );
}
