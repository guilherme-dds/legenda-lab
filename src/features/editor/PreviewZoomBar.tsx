import { ZoomInIcon, ZoomOutIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { MAX_PREVIEW_ZOOM } from './use-preview-zoom';

const STEP = 1.5;

type Props = { zoom: number; zoomBy: (factor: number) => void };

/** Shows up with the pointer over the video, and stays while it is zoomed. */
export function PreviewZoomBar({ zoom, zoomBy }: Props) {
  return (
    <div
      className={cn(
        'absolute top-2 right-2 flex items-center rounded-md border bg-popover opacity-0 transition-opacity group-hover/stage:opacity-100 focus-within:opacity-100',
        zoom > 1 && 'opacity-100',
      )}
    >
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Afastar vídeo"
        title="Afastar vídeo"
        disabled={zoom === 1}
        onClick={() => zoomBy(1 / STEP)}
      >
        <ZoomOutIcon />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="w-12 px-0 text-xs tabular-nums"
        aria-label={`Zoom do vídeo em ${Math.round(zoom * 100)}%. Mostrar inteiro`}
        title="Mostrar o vídeo inteiro"
        disabled={zoom === 1}
        onClick={() => zoomBy(1 / zoom)}
      >
        {Math.round(zoom * 100)}%
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Aproximar vídeo"
        title="Aproximar vídeo (Ctrl + roda do mouse)"
        disabled={zoom === MAX_PREVIEW_ZOOM}
        onClick={() => zoomBy(STEP)}
      >
        <ZoomInIcon />
      </Button>
    </div>
  );
}
