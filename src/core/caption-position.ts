import { snapTo } from './timeline';
import type { Caption, Position } from './types';

/** Lines of the grid shown while a caption is dragged. */
export const GRID = [1 / 3, 1 / 2, 2 / 3];
/** Free space kept at the edges of the frame. */
export const EDGE_MARGIN = 0.03;

/** Keeps a block of `size` inside the frame; one that does not fit goes to the middle. */
export function keepInside(centre: number, size: number): number {
  const nearest = EDGE_MARGIN + size / 2;
  return nearest > 0.5 ? 0.5 : Math.max(nearest, Math.min(centre, 1 - nearest));
}

type Drag = {
  /** Where the centre of the block would be, without any help. */
  target: Position;
  /** Size of the block and reach of the snap, as fractions of the frame. */
  size: Position;
  tolerance: Position;
  /** Where the other captions are, so that one can be lined up with them again. */
  usual: Position;
};

/** Position of a dragged caption, attracted by the grid and by the usual place. */
export function dragPosition({ target, size, tolerance, usual }: Drag): Position {
  const place = (axis: 'x' | 'y') =>
    keepInside(snapTo(target[axis], [usual[axis], ...GRID], tolerance[axis]), size[axis]);
  return { x: place('x'), y: place('y') };
}

/** Gives a caption its own position, or takes it away so that it follows the style again. */
export function setCaptionPosition(
  captions: readonly Caption[],
  id: string,
  position: Position | null,
): readonly Caption[] {
  const current = captions.find((caption) => caption.id === id);
  if (!current) return captions;
  const { x, y } = current.position ?? {};
  if (x === position?.x && y === position?.y) return captions;
  return captions.map((caption) =>
    caption.id === id ? { ...caption, position: position ?? undefined } : caption,
  );
}
