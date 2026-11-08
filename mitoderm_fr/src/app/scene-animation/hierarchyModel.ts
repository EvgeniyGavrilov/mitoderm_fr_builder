export interface SceneHierarchyState { version: 1; placements: { id: string; parentId: string | null; matrix: number[] }[] }

export function parseHierarchyState(input: unknown): SceneHierarchyState {
  const value = input as SceneHierarchyState;
  if (!value || value.version !== 1 || !Array.isArray(value.placements) || value.placements.length > 1000) throw new Error('Некорректная структура групп.');
  const ids = new Set<string>();
  const placements = value.placements.map(item => {
    if (!item || typeof item.id !== 'string' || !item.id || item.id.length > 300 || ids.has(item.id)
      || (item.parentId !== null && (typeof item.parentId !== 'string' || !item.parentId || item.parentId.length > 300))
      || !Array.isArray(item.matrix) || item.matrix.length !== 16 || !item.matrix.every(number => typeof number === 'number' && Number.isFinite(number) && Math.abs(number) <= 1e9)
      || [3, 7, 11].some(index => Math.abs(item.matrix[index]) > 1e-9) || Math.abs(item.matrix[15] - 1) > 1e-9) throw new Error('Некорректная структура групп.');
    ids.add(item.id); return { id: item.id, parentId: item.parentId, matrix: [...item.matrix] };
  });
  return { version: 1, placements };
}
