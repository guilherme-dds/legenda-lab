import { FONT_WEIGHTS } from '../core/caption-style';

/**
 * Tells whether a font is installed by measuring text with it over two different fallbacks:
 * a missing font takes the width of the fallback, so at least one of them gives it away.
 */
function isInstalled(ctx: CanvasRenderingContext2D, font: string): boolean {
  return ['monospace', 'serif'].every((fallback) => {
    const width = (family: string) => {
      ctx.font = `40px ${family}`;
      return ctx.measureText('mmmMMMwwwWWWiiilll0123').width;
    };
    return width(`"${font}", ${fallback}`) !== width(fallback);
  });
}

export function findInstalledFonts(): string[] {
  const ctx = document.createElement('canvas').getContext('2d');
  return ctx ? Object.keys(FONT_WEIGHTS).filter((font) => isInstalled(ctx, font)) : [];
}
