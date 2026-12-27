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

/** What a caption takes of the frame, in fractions of it. */
export type Block = { id: string; position: Position; size: Position };

/** Smallest area around all the blocks. */
export function surround(blocks: readonly Block[]): Omit<Block, 'id'> {
  const span = (axis: 'x' | 'y') => {
    const low = Math.min(...blocks.map(({ position, size }) => position[axis] - size[axis] / 2));
    const high = Math.max(...blocks.map(({ position, size }) => position[axis] + size[axis] / 2));
    return { centre: (low + high) / 2, size: high - low };
  };
  const x = span('x');
  const y = span('y');
  return { position: { x: x.centre, y: y.centre }, size: { x: x.size, y: y.size } };
}

/** New positions that put the middle of the blocks at `centre` and keep them as far apart. */
export function moveBlocks(blocks: readonly Block[], centre: Position): Map<string, Position> {
  const { position: from } = surround(blocks);
  return new Map(
    blocks.map(({ id, position }) => [
      id,
      { x: centre.x + (position.x - from.x), y: centre.y + (position.y - from.y) },
    ]),
  );
}

/** Gives captions their own position, or takes it away so that they follow the style again. */
export function setCaptionPositions(
  captions: readonly Caption[],
  positions: ReadonlyMap<string, Position | null>,
): readonly Caption[] {
  let changed = false;
  const placed = captions.map((caption) => {
    const position = positions.get(caption.id);
    if (position === undefined) return caption;
    const { x, y } = caption.position ?? {};
    if (x === position?.x && y === position?.y) return caption;
    changed = true;
    return { ...caption, position: position ?? undefined };
  });
  return changed ? placed : captions;
}
