export type Size = { width: number; height: number };
export type Rect = Size & { x: number; y: number };

export type FrameFormat = 'original' | '9:16' | '1:1' | '16:9';
export type Framing = {
  format: FrameFormat;
  /** 'fill' crops what does not fit; 'fit' keeps the whole picture and adds black bars. */
  mode: 'fill' | 'fit';
  /** Which part survives the crop, from 0 (left or top) to 1 (right or bottom). */
  focus: number;
};

export const DEFAULT_FRAMING: Framing = { format: 'original', mode: 'fill', focus: 0.5 };

const STANDARD_SIZES: Record<Exclude<FrameFormat, 'original'>, Size> = {
  '9:16': { width: 1080, height: 1920 },
  '1:1': { width: 1080, height: 1080 },
  '16:9': { width: 1920, height: 1080 },
};

/** H.264 only takes even dimensions. */
const toEven = (value: number) => Math.max(2, Math.round(value / 2) * 2);

/** A video that already has the chosen shape keeps its own resolution. */
export function outputSize(source: Size, format: FrameFormat): Size {
  const original = { width: toEven(source.width), height: toEven(source.height) };
  if (format === 'original') return original;
  const standard = STANDARD_SIZES[format];
  const ratio = source.width / source.height / (standard.width / standard.height);
  return Math.abs(ratio - 1) < 0.01 ? original : standard;
}

/** Whether the shapes differ, so that cropping or bars are needed. */
export function needsFraming(source: Size, output: Size): boolean {
  return Math.abs((source.width / source.height) * (output.height / output.width) - 1) >= 0.01;
}

/** Where the whole source goes on the output. When cropping, it extends past the edges. */
export function placeSource(source: Size, output: Size, { mode, focus }: Framing): Rect {
  const scaleX = output.width / source.width;
  const scaleY = output.height / source.height;
  const scale = mode === 'fill' ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
  const width = source.width * scale;
  const height = source.height * scale;
  const align = mode === 'fill' ? focus : 0.5;
  // `|| 0` turns -0 into 0.
  return {
    x: (output.width - width) * align || 0,
    y: (output.height - height) * align || 0,
    width,
    height,
  };
}
