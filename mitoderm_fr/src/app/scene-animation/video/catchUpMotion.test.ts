import { expect, it } from 'vitest';
import { advanceCatchUpMotion } from './catchUpMotion';

it('finishes accumulated forward motion before applying reverse scroll', () => {
  let state = advanceCatchUpMotion(undefined, 0, 0, 0, 0, 10);
  state = advanceCatchUpMotion(state, 2400, 8, 7.6, 0, 10);
  state = advanceCatchUpMotion(state, 2100, 7, 7.8, 0, 10);
  expect(state).toMatchObject({ direction: 1, destination: 8, pendingDirection: -1 });
  state = advanceCatchUpMotion(state, 2090, 6.9, 7.9, 0, 10);
  expect(state).toMatchObject({ direction: 1, destination: 8, pendingDirection: -1 });
  state = advanceCatchUpMotion(state, 2080, 6.8, 8, 0, 10);
  expect(state).toMatchObject({ direction: -1, destination: 6.8, pendingDirection: 0 });
});

it('reverses from the displayed frame when there is no accumulated motion to finish', () => {
  let state = advanceCatchUpMotion(undefined, 0, 0, 0, 0, 10);
  state = advanceCatchUpMotion(state, 2400, 8, 8, 0, 10);
  state = advanceCatchUpMotion(state, 2100, 7, 8, 0, 10);
  expect(state).toMatchObject({ direction: -1, destination: 7, pendingDirection: 0 });
});

it('retains the reverse destination on quiet frames instead of resuming forward playback', () => {
  let state = advanceCatchUpMotion(undefined, 0, 0, 0, 0, 10);
  state = advanceCatchUpMotion(state, 2400, 8, 7.6, 0, 10);
  state = advanceCatchUpMotion(state, 2100, 7, 6.5, 0, 10, false);
  expect(state).toMatchObject({ direction: -1, destination: 5.5 });
  state = advanceCatchUpMotion(state, 2100, 7, 5.4, 0, 10, false);
  expect(state).toMatchObject({ direction: -1, destination: 5.4, pendingDirection: 0 });
});

it('does not restart an already stopped video only to finish an old target', () => {
  let state = advanceCatchUpMotion(undefined, 0, 0, 0, 0, 10);
  state = advanceCatchUpMotion(state, 2400, 8, 7.6, 0, 10);
  state = advanceCatchUpMotion(state, 2100, 7, 6.5, 0, 10, false);
  expect(state).toMatchObject({ direction: -1, destination: 5.5, pendingDirection: 0 });
});


it('finishes accumulated reverse motion before resuming forward playback', () => {
  let state = advanceCatchUpMotion(undefined, 3000, 10, 10, 0, 10);
  state = advanceCatchUpMotion(state, 2400, 8, 8, 0, 10);
  state = advanceCatchUpMotion(state, 2700, 9, 8.2, 0, 10);
  expect(state).toMatchObject({ direction: -1, destination: 8, pendingDirection: 1 });
  state = advanceCatchUpMotion(state, 2710, 9.1, 8.05, 0, 10);
  expect(state).toMatchObject({ direction: -1, destination: 8, pendingDirection: 1 });
  state = advanceCatchUpMotion(state, 2720, 9.2, 8, 0, 10);
  expect(state).toMatchObject({ direction: 1, destination: 9.2, pendingDirection: 0 });
});
