/** Разрешённое действие Go; исполняемый код и файловый путь из клиента не передаются. */
export function copyVersionAction(text: string, context: {componentId: string | null; version: string | null} | null, operationId: string) {
 if (!text.includes("[copy_version]")) return undefined;
 if (!context?.componentId || !context.version) throw new Error("Для копирования выберите компонент и исходную версию");
 return {operationId,componentId:context.componentId,sourceVersion:context.version};
}
