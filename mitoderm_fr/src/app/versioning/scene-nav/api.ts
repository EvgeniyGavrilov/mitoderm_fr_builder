import { editorFetch } from '@app/auth/api';
import type { ComponentPlacement } from '../ComponentPlacement';

export type TrackingItem = { id: string; name: string; selector: string; sceneSelector?: string; resetOnExit?: boolean };
export type TrackingUpdate = (items: readonly TrackingItem[]) => TrackingItem[];
export function isTrackingItems(value: unknown): value is TrackingItem[] {
  return Array.isArray(value) && value.every(item => item &&
    typeof item.id === 'string' && typeof item.name === 'string' && typeof item.selector === 'string' &&
    (item.sceneSelector === undefined || typeof item.sceneSelector === 'string') &&
    (item.resetOnExit === undefined || typeof item.resetOnExit === 'boolean')) &&
    new Set(value.map(item => item.id)).size === value.length;
}
export class AssignmentError extends Error {
  constructor(public status: number) { super(`HTTP ${status}`); }
}
const endpoint = '/ui-builder/components/placements/scene-nav-target';

async function save(placement: ComponentPlacement, changes: Record<string, unknown>, signal: AbortSignal) {
  const response = await editorFetch(endpoint, {
    method: 'PATCH', signal, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      componentId: placement.componentId,
      placement: {
        sourceFile: placement.sourceFile,
        blockKey: placement.blockKey,
        expectedVersion: placement.version ?? '',
      },
      ...changes,
    }),
  });
  if (!response.ok) throw new AssignmentError(response.status);
  const value = await response.json();
  if (!value || value.componentId !== placement.componentId || value.sourceFile !== placement.sourceFile ||
    value.blockKey !== placement.blockKey || value.version !== (placement.version ?? '') || value.itemId !== changes.itemId) {
    throw new Error('Unexpected assignment response');
  }
  return value;
}

export async function saveAssignment(
  placement: ComponentPlacement, expectedSelector: string, itemId: string, selector: string, signal: AbortSignal,
) {
  const value = await save(placement, { operation: 'assign', expectedSelector, itemId, selector }, signal);
  if (value.operation !== 'assign' || value.selector !== selector) throw new Error('Unexpected assignment response');
}

export async function saveName(
  placement: ComponentPlacement, expectedName: string, itemId: string, name: string, signal: AbortSignal,
) {
  const value = await save(placement, { operation: 'rename', expectedName, itemId, name }, signal);
  if (value.operation !== 'rename' || value.name !== name) throw new Error('Unexpected assignment response');
}

export async function addItem(
  placement: ComponentPlacement, itemId: string, name: string, signal: AbortSignal,
) {
  const value = await save(placement, { operation: 'add', itemId, name }, signal);
  if (value.operation !== 'add' || value.name !== name || value.selector !== '') throw new Error('Unexpected assignment response');
}

export async function saveSceneAssignment(
  placement: ComponentPlacement, expectedSceneSelector: string, itemId: string, sceneSelector: string, signal: AbortSignal,
) {
  const value = await save(placement, { operation: 'scene', expectedSceneSelector, itemId, sceneSelector }, signal);
  if (value.operation !== 'scene' || value.sceneSelector !== sceneSelector) throw new Error('Unexpected assignment response');
}

export async function saveMenuSceneAssignment(
  placement: ComponentPlacement, expectedSceneSelector: string, sceneSelector: string, signal: AbortSignal,
) {
  const value = await save(placement, { operation: 'menu-scene', expectedSceneSelector, itemId: '', sceneSelector }, signal);
  if (value.operation !== 'menu-scene' || value.sceneSelector !== sceneSelector) throw new Error('Unexpected assignment response');
}
