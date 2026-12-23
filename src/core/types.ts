/** All times are in seconds. */
export type Word = { id: string; text: string; start: number; end: number };
export type Caption = { id: string; words: Word[]; start: number; end: number };
