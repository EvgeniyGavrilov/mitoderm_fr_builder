import type { RequestContextData } from "./RequestContext";

/** Общий чат продолжает активный черновик; явный выбор другого блока сохраняется. */
export function resumePreparedContext(current: RequestContextData | null, prepared?: RequestContextData | null) {
  if (!prepared?.preparedVersion) return current;
  if (!current) return prepared;
  if (current.preparedVersion && current.preparedVersion.operationId !== prepared.preparedVersion.operationId) return current;
  if ((current.kind === "page") !== (prepared.kind === "page")) return current;
  if ((current.componentId ?? null) !== (prepared.componentId ?? null) || (current.entityId ?? null) !== (prepared.entityId ?? null)) return current;
  if (current.version !== prepared.version && current.version !== prepared.preparedVersion.sourceVersion) return current;
  if (current.owner?.sourceFile !== prepared.owner?.sourceFile || current.owner?.blockKey !== prepared.owner?.blockKey) return current;
  if (current.routeOwner?.routeId !== prepared.routeOwner?.routeId) return current;
  if (!current.sceneObject && !current.sceneGeneration) return prepared;
  return { ...prepared,
    ...(current.sceneObject ? { sceneObject: current.sceneObject } : {}),
    ...(current.sceneGeneration ? { sceneGeneration: current.sceneGeneration } : {}),
  };
}
