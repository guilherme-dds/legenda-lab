import type { ReactNode } from 'react';
import { Slider } from '@/components/ui/slider';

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

/** Slider for a fraction, shown as a percentage. */
export function SliderField({ label, value, min = 0, max, onChange }: SliderFieldProps) {
  const text = `${Number((value * 100).toFixed(1)).toLocaleString('pt-BR')}%`;
  return (
    <div className="grid grid-cols-[6.5rem_1fr_3rem] items-center gap-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <Slider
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

export function ColorField({ label, value, onChange }: ColorFieldProps) {
  return (
    <label className="grid grid-cols-[6.5rem_1fr] items-center gap-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <input
        type="color"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-7 w-12 cursor-pointer rounded-md border border-input bg-transparent p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
    </label>
  );
}
