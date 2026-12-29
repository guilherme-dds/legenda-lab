import { describe, expect, it } from 'vitest';
import { STYLE_PRESETS } from './caption-style';
import { AppError } from './errors';
import { DEFAULT_FRAMING } from './frame';
import {
  formatProject,
  parseHeader,
  parseProject,
  toFileName,
  type ProjectFile,
} from './project-file';

const project: ProjectFile = {
  header: {
    duration: 12.5,
    captionCount: 1,
    videoName: 'olá.mp4',
    videoSize: 1000,
    videoPath: 'C:\\Vídeos\\olá.mp4',
  },
  work: {
    captions: [
      {
        id: 'a',
        start: 1,
        end: 2.25,
        position: { x: 0.5, y: 0.25 },
        words: [{ id: 'b', text: 'linha\nnova', start: 1, end: 2, exit: { start: 2, end: 2.2 } }],
      },
    ],
    style: STYLE_PRESETS.glow,
    framing: DEFAULT_FRAMING,
  },
};

const codeOf = (action: () => unknown) => {
  try {
    action();
  } catch (error) {
    return error instanceof AppError ? error.code : error;
  }
  return 'no error';
};

/** The text of the project with one part of its content replaced. */
const withWork = (change: object) => {
  const [header, work = ''] = formatProject(project).split('\n');
  return `${header}\n${JSON.stringify({ ...(JSON.parse(work) as object), ...change })}`;
};

describe('project files', () => {
  it('come back as they were saved', () => {
    expect(parseProject(formatProject(project))).toEqual(project);
  });

  it('have what the list needs in the first line', () => {
    const [line = ''] = formatProject(project).split('\n');
    expect(parseHeader(line)).toEqual(project.header);
  });

  it('fill what older styles did not have', () => {
    const older = { ...STYLE_PRESETS.glow, shadow: undefined };
    expect(parseProject(withWork({ style: older })).work.style).toEqual(STYLE_PRESETS.glow);
  });

  it('are refused when they are something else', () => {
    for (const text of [
      '',
      'texto',
      '{}',
      '[1]\n{}',
      formatProject(project).split('\n')[0] ?? '',
    ]) {
      expect(codeOf(() => parseProject(text))).toBe('invalid-project');
    }
  });

  it.each([
    ['captions that are not a list', { captions: {} }],
    ['a caption without words', { captions: [{ id: 'a', start: 0, end: 1, words: [] }] }],
    [
      'a time that is not a number',
      { captions: [{ id: 'a', start: 0, end: null, words: [{ id: 'b', text: 'a' }] }] },
    ],
    ['an unknown preset', { style: { preset: 'constructor' } }],
    ['a size that is text', { style: { ...STYLE_PRESETS.glow, size: '10' } }],
    ['an unknown framing', { framing: { ...DEFAULT_FRAMING, format: '4:3' } }],
  ])('are refused with %s', (_, change) => {
    expect(codeOf(() => parseProject(withWork(change)))).toBe('invalid-project');
  });

  it('from a newer version say so', () => {
    const newer = formatProject(project).replace('"version":1', '"version":2');
    expect(codeOf(() => parseProject(newer))).toBe('newer-project');
  });
});

describe('toFileName', () => {
  it.each([
    ['Edit do Scott', 'Edit do Scott'],
    ['Parte 1/2: "fim"?', 'Parte 1-2- -fim--'],
    ['..\\..\\fora', '..-..-fora'],
    [' fim... ', 'fim'],
    ['...', 'Projeto'],
    ['con', '_con'],
  ])('turns %j into %j', (name, expected) => {
    expect(toFileName(name)).toBe(expected);
  });
});
