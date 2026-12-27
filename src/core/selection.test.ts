import { expect, it } from 'vitest';
import { NO_GROUP, selectedCaptions, toggleWords, type Selection } from './selection';
import type { Caption } from './types';

const captions: Caption[] = ['a', 'b'].map((id) => ({
  id,
  start: 0,
  end: 1,
  words: [0, 1].map((i) => ({ id: `${id}${i}`, text: 'x', start: 0, end: 1 })),
}));
const nothing: Selection = {
  selectedCaptionId: null,
  selectedWordId: null,
  groupWordIds: NO_GROUP,
};
const toggle = (selection: Selection, ...ids: string[]) => toggleWords(captions, selection, ids);

it('grows from one word to a group and back', () => {
  const one = toggle(nothing, 'a0');
  expect(one).toEqual({ selectedCaptionId: 'a', selectedWordId: 'a0', groupWordIds: NO_GROUP });
  const two = toggle(one, 'b1');
  expect([...two.groupWordIds]).toEqual(['a0', 'b1']);
  expect(two.selectedCaptionId).toBe('b');
  expect(selectedCaptions(captions, two)).toEqual(captions);
  expect(toggle(two, 'b1')).toEqual(one);
  expect(toggle(one, 'a0')).toEqual(nothing);
});

it('starts from every word of a selected caption', () => {
  const group = toggle({ ...nothing, selectedCaptionId: 'a' }, 'b0');
  expect([...group.groupWordIds]).toEqual(['a0', 'a1', 'b0']);
});

it('adds a whole caption when only part of it is selected', () => {
  const group = toggle(toggle(nothing, 'a0'), 'a0', 'a1');
  expect([...group.groupWordIds]).toEqual(['a0', 'a1']);
  expect(toggle(group, 'a0', 'a1')).toEqual(nothing);
});
