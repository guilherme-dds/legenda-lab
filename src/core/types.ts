/** All times are in seconds. */
export type Exit = { start: number; end: number };
export type Word = {
  id: string;
  text: string;
  /** When it is spoken, which is also when it enters. */
  start: number;
  end: number;
  /** When it fades, if set by hand. Otherwise it follows the caption. */
  exit?: Exit;
};
/** Centre of a block as fractions of the frame, from the top left corner. */
export type Position = { x: number; y: number };
export type Caption = {
  id: string;
  words: Word[];
  start: number;
  end: number;
  /** Set when it was placed by hand. Otherwise it follows the style. */
  position?: Position;
};
