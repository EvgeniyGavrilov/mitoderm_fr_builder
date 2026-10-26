/** Разрешённое действие Go; клиент передаёт тип и ID, а не исполняемый код или путь. */
export function copyVersionAction(text:string,context:{kind?:"page"|"component";entityId?:string;componentId?:string|null;version:string|null}|null,operationId:string){
 if(!text.includes("[copy_version]")) return undefined;
 if(!context?.version) throw new Error("Выберите исходную версию");
 if(context.kind==="page") {
  if(!context.entityId)throw new Error("Выберите страницу");
  return {operationId,kind:"page",entityId:context.entityId,sourceVersion:context.version};
 }
 if(!context.componentId)throw new Error("Выберите компонент");
 return {operationId,componentId:context.componentId,sourceVersion:context.version};
}
