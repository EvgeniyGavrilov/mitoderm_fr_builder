import { expect, it } from 'vitest';
import { advanceCatchUpMotion } from './catchUpMotion';

it('tracks only scroll direction and becomes idle without new movement', () => {
  let state = advanceCatchUpMotion(undefined, 0, 0, false);
  state = advanceCatchUpMotion(state, 100, 0, false);
  expect(state).toMatchObject({ direction: 1, pendingDirection: 0 });
  state = advanceCatchUpMotion(state, 150, 50, true);
  expect(state.direction).toBe(1);
  state = advanceCatchUpMotion(state, 150, 170, true);
  expect(state.direction).toBe(0);
});

it('brakes before reversing and does not use an absolute video target', () => {
  let state = advanceCatchUpMotion(undefined, 0, 0, false);
  state = advanceCatchUpMotion(state, 100, 0, false);
  state = advanceCatchUpMotion(state, 90, 16, true);
  expect(state).toMatchObject({ direction: 1, pendingDirection: -1, turnStartedAt: 16 });
  state = advanceCatchUpMotion(state, 80, 100, true);
  state = advanceCatchUpMotion(state, 70, 150, true);
  expect(state.pendingDirection).toBe(-1);
  state = advanceCatchUpMotion(state, 60, 216, true);
  expect(state).toMatchObject({ direction: -1, pendingDirection: 0 });
});

it('changes direction immediately instead of restarting a stopped video', () => {
  let state = advanceCatchUpMotion(undefined, 0, 0, false);
  state = advanceCatchUpMotion(state, 100, 0, false);
  state = advanceCatchUpMotion(state, 90, 16, false);
  expect(state).toMatchObject({ direction: -1, pendingDirection: 0 });
});

it('cancels braking when the user resumes the current direction', () => {
  let state = advanceCatchUpMotion(undefined, 0, 0, false);
  state = advanceCatchUpMotion(state, 100, 0, false);
  state = advanceCatchUpMotion(state, 90, 16, true);
  state = advanceCatchUpMotion(state, 100, 50, true);
  expect(state).toMatchObject({ direction: 1, pendingDirection: 0 });
});


it('keeps reverse active at the top boundary until the video start', () => {
  let state = advanceCatchUpMotion(undefined, 1000, 0, false);
  state = advanceCatchUpMotion(state, 900, 0, false);
  expect(state.direction).toBe(-1);
  state = advanceCatchUpMotion(state, 900, 1000, false, -1);
  expect(state.direction).toBe(-1);
});
