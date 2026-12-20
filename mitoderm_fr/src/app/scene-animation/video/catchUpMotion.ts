export type CatchUpDirection = -1 | 0 | 1;

export interface CatchUpMotion {
  position: number;
  direction: CatchUpDirection;
  pendingDirection: CatchUpDirection;
  lastInputAt: number;
  turnStartedAt: number;
}

export function advanceCatchUpMotion(previous: CatchUpMotion | undefined, position: number, now: number, allowTurn = true, boundary: CatchUpDirection = 0): CatchUpMotion {
  if (!previous) return { position, direction: 0, pendingDirection: 0, lastInputAt: now, turnStartedAt: 0 };
  // Outside the video's scroll range, finish the corresponding endpoint even
  // without fresh input. Elastic overscroll must not reverse that intent.
  const input = boundary || (Math.sign(position - previous.position) as CatchUpDirection);
  let direction = previous.direction, pendingDirection = previous.pendingDirection;
  let lastInputAt = previous.lastInputAt, turnStartedAt = previous.turnStartedAt;
  if (input) {
    lastInputAt = now;
    if (pendingDirection && input === direction) { pendingDirection = 0; turnStartedAt = 0; }
    else if (!pendingDirection && direction && input !== direction) {
      if (allowTurn) { pendingDirection = input; turnStartedAt = now; }
      else direction = input;
    } else if (!pendingDirection) direction = input;
  }
  if (pendingDirection && now - turnStartedAt >= 200) {
    direction = pendingDirection; pendingDirection = 0; turnStartedAt = 0;
  }
  if (!pendingDirection && direction !== boundary && now - lastInputAt >= 120) direction = 0;
  return { position, direction, pendingDirection, lastInputAt, turnStartedAt };
}
