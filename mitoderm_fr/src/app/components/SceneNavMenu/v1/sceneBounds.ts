export function sceneMenuOffset(firstTop: number, lastBottom: number, menuTop: number, menuHeight: number) {
  return {
    visible: firstTop <= menuTop && lastBottom > menuTop,
    offset: Math.min(0, lastBottom - menuTop - menuHeight),
  };
}
