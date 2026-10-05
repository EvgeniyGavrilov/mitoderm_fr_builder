# Контракт новой секции

## Структура
```text
src/app/components/NewSection/
  index.ts
  GUIDELINE.md
  NewSection.test.tsx
  v1/
    NewSection.tsx
    NewSection.dict.ts
```

Использовать понятное PascalCase имя, проверить отсутствие такого компонента.
GUIDELINE описывает назначение, props, данные, responsive/RTL, зависимости,
редактируемый текст, ограничения и тесты конкретной секции.

## Публичные свойства и версии

index.ts — единственная точка импорта секции в страницу. Экспортировать константу
NEW_SECTION_COMPONENT_ID = "NewSection", фабрику createVersionedComponent,
getNewSectionVersions и getNewSectionDictionary.
Следовать актуальному index.ts Footer, но регистрировать только созданную v1.
Фабрика сейчас принимает (id, versions, options), не defaultVersion третьим аргументом.
Версии фабрики имеют форму {v1: {Component: NewSectionV1}}.
Использовать типизированный общий Props либо VersionedProps<typeof NewSectionV1>;
не обходить несовместимость через any или type assertion.

В component-versions.json добавить "NewSection": "v1": selectVersion требует
существующий default и выбрасывает ошибку при отсутствии записи.
Словарь выбирается через selectVersion по той же константе id.
Не добавлять своё localStorage, селект или редактор внутрь реализации:
общая обёртка уже обеспечивает runtime preview и редактирование.
Текущие preview версии хранятся в памяти; JSON задаёт постоянный default.

Для будущей v2 сохранить публичные props. Новые обязательные данные обеспечить
в каждом месте вызова либо через адаптер с осмысленным default.
Не создавать фиктивные данные ради прохождения типов. При смене версии
реализация размонтируется: локальное состояние сбрасывается.
Общий LanguageProvider находится выше страницы; не создавать локальный дубликат.

## Словари и редактирование

В NewSection.dict.ts импортировать L из @i18n/i18n, тип Dictionary из
@i18n/dictionary. Пример:
```ts
export const newSectionDictionary = {
  "newSection.title": L("Title", "Заголовок", "כותרת"),
} satisfies Dictionary;
```

L получает en, ru, he в этом порядке. Не писать пустые переводы.
Не дублировать чужие ключи; собственный namespace обязателен.
Импортировать getter и включить его результат в getDictionary() в
src/app/i18n/dictionaries.ts. DictKey выводится из результата этой функции:
сохранять литеральные ключи через satisfies, не аннотировать весь объект
широким Record<string,...>. Регистрация не должна читать словарь до
инициализации модулей: использовать ленивые функции как у Footer.

Видимый текст:
```tsx
<EditableText as="h2" translationKey="newSection.title" className="..." />
```
Использовать @app/versioning/EditableText. Не выводить t()/tr() результат
в children вместо передачи ключа. Для составного текста использовать prefix/suffix.
Для полей — EditableInput/EditableTextarea и placeholderKey; сверить текущий API.
Для нативных alt/aria-label допустим t(), атрибуты не являются JSX-текстом.
Переводимые данные также должны сохранять translationKey, а не терять идентичность.

Не добавлять собственные обработчики выделения, Escape или блокировки действий.
Существующие общие обёртки управляют ими. Редактируемый блок остаётся в потоке:
подъём и тень через общие классы, не absolute для всей секции.
Не подменять настоящие ссылки div-ами. Сохранять submit/валидацию в обычном режиме,
не добавлять внешнюю отправку формы без явно поставленной задачи.
