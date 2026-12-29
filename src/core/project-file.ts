import { completeStyle, STYLE_PRESETS, type CaptionStyle } from './caption-style';
import { AppError } from './errors';
import type { Framing } from './frame';
import type { Caption } from './types';

export const PROJECT_EXTENSION = '.legenda';

const FORMAT = 'legenda-lab';
const VERSION = 1;

/** What a list of projects shows. */
export type ProjectHeader = {
  duration: number;
  captionCount: number;
  videoName: string;
  videoSize: number;
  /** Where the video is, on the computer that saved the project. */
  videoPath?: string;
};
export type ProjectWork = { captions: readonly Caption[]; style: CaptionStyle; framing: Framing };
export type ProjectFile = { header: ProjectHeader; work: ProjectWork };

/** Two lines of JSON, so a list only has to read the first one of each file. */
export function formatProject({ header, work }: ProjectFile): string {
  const { captions, style, framing } = work;
  return `${JSON.stringify({ format: FORMAT, version: VERSION, ...header })}\n${JSON.stringify({ captions, style, framing })}\n`;
}

type Fields = Record<string, unknown>;

const isObject = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string';
const isNumber = (value: unknown): value is number => Number.isFinite(value);
const isAmount = (value: unknown) => isNumber(value) && value >= 0;
const isOneOf = (value: unknown, options: readonly string[]) =>
  isText(value) && options.includes(value);
const isOptional = (value: unknown, check: (value: unknown) => boolean) =>
  value === undefined || check(value);

const isSpan = (value: unknown): value is Fields =>
  isObject(value) && isAmount(value.start) && isAmount(value.end);
const isPosition = (value: unknown) => isObject(value) && isNumber(value.x) && isNumber(value.y);
const isWord = (value: unknown) =>
  isSpan(value) && isText(value.id) && isText(value.text) && isOptional(value.exit, isSpan);
const isCaption = (value: unknown): value is Caption =>
  isSpan(value) &&
  isText(value.id) &&
  isOptional(value.position, isPosition) &&
  Array.isArray(value.words) &&
  value.words.length > 0 &&
  value.words.every(isWord);

const isFraming = (value: unknown): value is Framing =>
  isObject(value) &&
  isOneOf(value.format, ['original', '9:16', '1:1', '16:9']) &&
  isOneOf(value.mode, ['fill', 'fit']) &&
  isNumber(value.focus);

/** Every field has the type that the presets have, and the ones from newer versions are filled. */
function readStyle(value: unknown): CaptionStyle | null {
  if (!isObject(value) || !isOneOf(value.preset, Object.keys(STYLE_PRESETS))) return null;
  const { highlightColor, position, ...others } = completeStyle(value as CaptionStyle);
  const model = STYLE_PRESETS[others.preset] as Fields;
  const sound =
    (highlightColor === null || isText(highlightColor)) &&
    isPosition(position) &&
    Object.entries(others).every(
      ([name, field]) =>
        !(name in model) || (typeof field === typeof model[name] && !Number.isNaN(field)),
    );
  return sound ? { ...others, highlightColor, position } : null;
}

const invalid = (detail: string) => new AppError('invalid-project', detail);

function readJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw invalid('Not JSON');
  }
}

/** Reads the first line of a project. */
export function parseHeader(line: string): ProjectHeader {
  const header = readJson(line);
  if (!isObject(header) || header.format !== FORMAT) throw invalid('Not a project');
  if (isNumber(header.version) && header.version > VERSION) {
    throw new AppError('newer-project', `Version ${header.version}`);
  }
  const { captionCount, duration, videoName, videoPath, videoSize } = header;
  if (
    !isNumber(duration) ||
    !isNumber(captionCount) ||
    !isNumber(videoSize) ||
    !isText(videoName) ||
    !(videoPath === undefined || isText(videoPath))
  ) {
    throw invalid('Incomplete header');
  }
  return { duration, captionCount, videoName, videoSize, videoPath };
}

/** Checks everything, because the file may come from anywhere or have been edited by hand. */
export function parseProject(text: string): ProjectFile {
  const [first = '', ...rest] = text.replace(/^\uFEFF/, '').split('\n');
  const header = parseHeader(first);
  const work = readJson(rest.join('\n'));
  if (!isObject(work)) throw invalid('No content');
  const { captions, framing } = work;
  const style = readStyle(work.style);
  if (!Array.isArray(captions) || !captions.every(isCaption)) throw invalid('Bad captions');
  if (!style || !isFraming(framing)) throw invalid('Bad style');
  return {
    header: { ...header, captionCount: captions.length },
    work: { captions, style, framing },
  };
}

/** Turns a name into one that Windows accepts for a file. */
export function toFileName(name: string): string {
  const clean = name
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .slice(0, 120)
    .replace(/^\s+|[\s.]+$/g, '');
  if (!clean) return 'Projeto';
  return /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(clean) ? `_${clean}` : clean;
}
