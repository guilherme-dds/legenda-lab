import type { Position } from './types';

export type StylePreset = 'classic' | 'highlight' | 'cinema' | 'glow';

/** Lengths are relative, so a style looks the same at any resolution. */
export type CaptionStyle = {
  preset: StylePreset;
  font: string;
  /** Font size as a fraction of the frame's shorter side. */
  size: number;
  uppercase: boolean;
  color: string;
  /** Colour of the word being spoken, or null to treat every word alike. */
  highlightColor: string | null;
  /** Outline width as a fraction of the font size. */
  outline: number;
  outlineColor: string;
  /** From 0 (none) to 1. */
  glow: number;
  /** Opacity of the soft shadow behind the text and its glow, from 0 (none) to 1. */
  shadow: number;
  /** Words appear when spoken and leave one at a time at the end. */
  animated: boolean;
  /** Where captions go, unless they were placed by hand. */
  position: Position;
};

export const STYLE_PRESETS: Record<StylePreset, CaptionStyle> = {
  classic: {
    preset: 'classic',
    font: 'Arial',
    size: 0.075,
    uppercase: false,
    color: '#ffffff',
    highlightColor: null,
    outline: 0.16,
    outlineColor: '#000000',
    glow: 0,
    shadow: 0,
    animated: false,
    position: { x: 0.5, y: 0.72 },
  },
  highlight: {
    preset: 'highlight',
    font: 'Arial Black',
    size: 0.075,
    uppercase: true,
    color: '#ffffff',
    highlightColor: '#ffd633',
    outline: 0.18,
    outlineColor: '#000000',
    glow: 0,
    shadow: 0,
    animated: false,
    position: { x: 0.5, y: 0.68 },
  },
  cinema: {
    preset: 'cinema',
    font: 'Georgia',
    size: 0.05,
    uppercase: false,
    color: '#f5f1e6',
    highlightColor: null,
    outline: 0.06,
    outlineColor: '#000000',
    glow: 0,
    shadow: 0,
    animated: false,
    position: { x: 0.5, y: 0.88 },
  },
  glow: {
    preset: 'glow',
    font: 'Designer',
    size: 0.043,
    uppercase: true,
    color: '#ffffff',
    highlightColor: null,
    outline: 0,
    outlineColor: '#000000',
    glow: 0.8,
    shadow: 0.5,
    animated: true,
    position: { x: 0.5, y: 0.56 },
  },
};

/** Fills what a style saved by an older version does not have yet. */
export function completeStyle(style: CaptionStyle): CaptionStyle {
  return { ...STYLE_PRESETS[style.preset], ...style };
}

/** Fonts looked up on the user's computer, with the weight each one looks best at. */
export const FONT_WEIGHTS: Record<string, number> = {
  Designer: 400,
  Arial: 700,
  'Arial Black': 400,
  Bahnschrift: 700,
  'Comic Sans MS': 700,
  'Courier New': 700,
  Georgia: 400,
  Impact: 400,
  'Segoe UI': 700,
  Tahoma: 700,
  'Times New Roman': 400,
  'Trebuchet MS': 700,
  Verdana: 700,
};

/** Value for the `font` property of a canvas. */
export function canvasFont(font: string, pixels: number): string {
  return `${FONT_WEIGHTS[font] ?? 400} ${pixels}px "${font}", "Arial Black", sans-serif`;
}
