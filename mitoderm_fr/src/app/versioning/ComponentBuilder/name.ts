// Возвращает текст ошибки для будущего input; null означает допустимое имя.
// Проверка папок и окончательное решение остаются за Go-сервисом.
export function validateComponentName(
  currentID: string,
  name: string,
  versions: Readonly<Record<string, string>>,
): string | null {
  // Не требуем миграции старого component_<uid>, если пользователь его не меняет.
  if (name === currentID && name !== "" && Object.hasOwn(versions, currentID)) return null;
  if (!/^[A-Z][A-Za-z0-9]{0,63}$/.test(name)) {
    return "Используйте латинское имя с заглавной буквы, без пробелов, до 64 символов";
  }
  if (Object.keys(versions).some(id => id.toLowerCase() === name.toLowerCase())) {
    return "Это имя уже используется";
  }
  return null;
}
