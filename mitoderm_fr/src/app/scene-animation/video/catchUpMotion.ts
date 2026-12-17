export type CatchUpDirection = -1 | 0 | 1;

export interface CatchUpMotion {
  position: number;
  time: number;
  direction: CatchUpDirection;
  destination: number;
  pendingDirection: CatchUpDirection;
}

const clamp = (value: number, start: number, end: number) => Math.max(start, Math.min(end, value));

export function advanceCatchUpMotion(previous: CatchUpMotion | undefined, position: number, time: number, current: number, start: number, end: number, allowTurn = true): CatchUpMotion {
  if (!previous) return { position, time, direction: 0, destination: time, pendingDirection: 0 };
  const input = Math.sign(position - previous.position) as CatchUpDirection;
  const delta = time - previous.time;
  let direction = previous.direction, pendingDirection = previous.pendingDirection, destination = previous.destination;

  const destinationFor = (nextDirection: -1 | 1, changed: boolean) => {
    if (nextDirection > 0 && time >= current || nextDirection < 0 && time <= current) return time;
    const base = changed ? current : nextDirection > 0 ? Math.max(previous.destination, current) : Math.min(previous.destination, current);
    return base + (nextDirection > 0 ? Math.max(0, delta) : Math.min(0, delta));
  };

  if (pendingDirection && input === direction) pendingDirection = 0;
  if (pendingDirection) {
    const reached = direction > 0 ? current >= previous.destination - .02 : current <= previous.destination + .02;
    if (reached) {
      direction = pendingDirection;
      pendingDirection = 0;
      return { position, time, direction, destination: clamp(destinationFor(direction, true), start, end), pendingDirection };
    }
    return { position, time, direction, destination: previous.destination, pendingDirection };
  }

  if (input) {
    if (direction && input !== direction) {
      const remaining = direction > 0 ? previous.time - current : current - previous.time;
      if (allowTurn && remaining > .02) {
        return { position, time, direction, destination: previous.time, pendingDirection: input };
      }
      direction = input;
      destination = destinationFor(direction, true);
    } else {
      direction = input;
      destination = destinationFor(direction, false);
    }
  } else if (direction) destination = destinationFor(direction, false);
  else destination = time;
  return { position, time, direction, destination: clamp(destination, start, end), pendingDirection };
}
