import { createContext, useContext, type ReactNode } from "react";

// Метаданные вхождения не являются props реализации компонента.
export type ComponentPlacement = { sourceFile: string; blockKey: string; componentId: string; version?: string };
const PlacementContext = createContext<ComponentPlacement | null>(null);
export function ComponentPlacementProvider({ value, children }: { value: ComponentPlacement; children: ReactNode }) {
  return <PlacementContext.Provider value={value}>{children}</PlacementContext.Provider>;
}
export function useComponentPlacement(id: string) {
  const value = useContext(PlacementContext);
  return value?.componentId === id ? value : null;
}

export function placementScope(id: string, placement: { sourceFile: string; blockKey: string } | null | undefined) {
  return placement ? `${placement.sourceFile}#${placement.blockKey}` : id;
}

export type PlacementPreview = { componentId: string; version: string };
