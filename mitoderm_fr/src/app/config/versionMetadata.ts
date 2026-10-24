/** Адрес конфигурации вычисляется из паспорта и метаданных текущей копии. */
export function compositionPath(
  project: { paths: { pagesRoot: string; componentsRoot: string } },
  identity: { id: string; kind: string },
  version: { version: string; composition?: string },
): string {
  const root = identity.kind === "page" ? project.paths.pagesRoot
    : identity.kind === "component" ? project.paths.componentsRoot : undefined;
  const safe = (value: string) => value.length > 0 && !value.includes("\\") && value.split("/").every(part => part !== ".." && part !== "." && part !== "");
  if (!root || !safe(root) || !/^[A-Za-z][A-Za-z0-9_]*$/.test(identity.id)
    || !/^v[1-9][0-9]*$/.test(version.version) || !version.composition || !safe(version.composition)) {
    throw new Error("Invalid composition metadata");
  }
  return `${root}/${identity.id}/${version.version}/${version.composition}`;
}
