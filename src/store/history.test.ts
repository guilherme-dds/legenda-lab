import { afterEach, expect, it } from 'vitest';
import { temporal } from 'zundo';
import { createStore } from 'zustand';
import { STYLE_PRESETS } from '@/core/caption-style';
import { DEFAULT_FRAMING } from '@/core/frame';
import { endGesture, historyOptions, startGesture, type Work } from './history';

type State = Work & { playhead: number };
const createEditor = () =>
  createStore<State>()(
    temporal(
      () => ({
        captions: [],
        style: STYLE_PRESETS.classic,
        framing: DEFAULT_FRAMING,
        playhead: 0,
      }),
      historyOptions<State>(),
    ),
  );
const withSize = (size: number) => ({ style: { ...STYLE_PRESETS.classic, size } });

afterEach(endGesture);

it('undoes and redoes edits without touching anything else', () => {
  const store = createEditor();
  store.setState(withSize(0.1));
  store.setState({ playhead: 7 });
  const history = store.temporal.getState();
  history.undo();
  expect(store.getState().style).toBe(STYLE_PRESETS.classic);
  expect(store.getState().playhead).toBe(7);
  history.redo();
  expect(store.getState().style.size).toBe(0.1);
});

it('records a gesture as one step', () => {
  const store = createEditor();
  startGesture(store.getState());
  for (const size of [0.05, 0.06, 0.07]) store.setState(withSize(size));
  endGesture();
  store.setState(withSize(0.1));
  const history = store.temporal.getState();
  history.undo();
  expect(store.getState().style.size).toBe(0.07);
  history.undo();
  expect(store.getState().style).toBe(STYLE_PRESETS.classic);
  expect(store.temporal.getState().pastStates).toHaveLength(0);
});

it('keeps at most 100 steps', () => {
  const store = createEditor();
  for (let step = 1; step <= 130; step++) store.setState(withSize(step));
  expect(store.temporal.getState().pastStates).toHaveLength(100);
});
