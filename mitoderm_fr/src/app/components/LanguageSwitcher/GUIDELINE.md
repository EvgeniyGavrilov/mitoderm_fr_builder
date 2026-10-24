# LanguageSwitcher

## Назначение и контракт

Выбор EN/RU/HE из LANGS.

Нет props. open управляет dropdown; ref и document mousedown закрывают по клику снаружи. useLang.setLang меняет язык/dir и persistence. Trigger показывает short code, список native buttons с check выбранного. Dropdown absolute end-0 min-width150px.

## Особенности проверки

Сейчас нет полноценной menu/listbox keyboard-модели и Escape-обработки в исходнике. Не заявлять её наличие. Новая версия должна явно выбрать семантику обычных кнопок или ARIA menu с соответствующим keyboard. Сохранить смену dir и закрытие, измерять overlay после открытия.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/LanguageSwitcher.tsx](v1/LanguageSwitcher.tsx)
- [v2/LanguageSwitcher.css](v2/LanguageSwitcher.css)
- [v2/LanguageSwitcher.tsx](v2/LanguageSwitcher.tsx)

Прямые внешние импорты: `lucide-react`, `react`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [LanguageSwitcher.test.tsx](LanguageSwitcher.test.tsx)
- [v1/LanguageSwitcher.test.tsx](v1/LanguageSwitcher.test.tsx)
- [v2/LanguageSwitcher.test.tsx](v2/LanguageSwitcher.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
