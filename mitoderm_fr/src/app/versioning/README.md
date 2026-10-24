# Runtime версий и выделения

Это описание действующего кода. Будущие паспорта, назначения с явной версией
и статус их подключения находятся в [конфигурациях](../config/README.md).
Создание/переименование/удаление — в lifecycle компонентов, не в этом runtime.

## Быстрый старт

`npm run dev:versions` включает инструменты. Ctrl+E над секцией проверяет JWT,
при необходимости показывает логин и открывает панель. В обычном dev/public build
панель отсутствует. Список доступных версий задаёт index.ts семейства.

```tsx
const versions = () => ({ v1: { Component: V1 }, v2: { Component: V2 } });
export const Component = createVersionedComponent<Props>(COMPONENT_ID, versions, {
  showVersionControl: true,
  showEditControl: true,
});
```

Фабрика принимает (id, versions, options); не передавать defaultVersion третьим аргументом.
showVersionControl=false скрывает панель этой сущности; showEditControl=false отключает
её доступность выделения текста. У вложенных обёрток собственная политика.
Безопасность записи обеспечивает Go middleware, не эти параметры UI.

## Хранение и выбор

component-versions.json содержит подтверждённые глобальные рекомендации/версии по ID.
Preview — только в памяти вкладки, не localStorage. Перезагрузка восстанавливает JSON.
Сейчас экземпляры с одинаковым ID используют общий выбор, даже на разных страницах.
Независимые версии в components-list/routes.json пока не подключены.

| Функция versions.ts | Роль |
| --- | --- |
| getVersionOverrides | Копия временных preview |
| getVersionSnapshot / useVersionSnapshot | Снимок defaults/overrides и подписка React |
| getDefaultVersion | Подтверждённая версия ID |
| readVersions | Эффективный выбор defaults + overrides |
| setComponentVersion | Изменить preview; null снимает override |
| selectVersion | Проверить default, выбрать доступный preview или default |
| acceptSavedVersion | Принять проверенный ответ Go, снять только совпавший preview |
| applyVersionConfig | Принять JSON/HMR, сбросить preview |

Несуществующий preview возвращает default. Отсутствующий/недоступный default вызывает
ошибку: автоматического выбора ближайшей версии в действующем runtime нет.

## Обёртки и Confirm

VersionedComponent выбирает реализацию, передаёт props и key версии. Смена key
размонтирует реализацию: формы и локальное состояние сбрасываются.
EditingAvailabilityProvider задаёт политику текста. VersionControlOverlay регистрирует
DOM-корни, подсветку и внешнюю панель. VersionToolsPortal не должен менять поток секции.

VersionControl меняет preview, отправляет PATCH /ui-builder/component-version и
принимает сохранение только после корректного ответа component/version. Ошибка
не считается успехом, повторный запрос во время сохранения заблокирован.
Панель можно перемещать в пределах overlay; её позиция и scroll-поведение имеют тесты.
Переименование и удаление — отдельные действия ComponentNameEditor/ComponentDelete
через Go. Выбор другого componentId вместо текущего пока не реализован.

## Режим выделения текстовых блоков

Ctrl подсвечивает ближайшую секцию, Ctrl+E фиксирует выбор. При фиксированном выборе
вторая секция не должна одновременно получать такую же рамку. Крестик снимает выбор.
VersionInteraction хранит регистрации; текущая DOM-стратегия и альтернативный
пространственный индекс документированы отдельно в detection/README.md.
Scroll обновляет цель под неподвижным курсором.

В выбранной секции бизнес-клики, навигация и submit блокируются, двойной клик
выбирает конкретный текст/placeholder. Активен один текст; Escape/Enter снимают
его визуальное выделение и фокус. Смена версии очищает старое выделение.
Вне режима инспекции обычные ссылки и формы должны работать.

EditableText сохраняет as, className, атрибуты, translationKey/localized/children;
prefix/suffix нужны для составной строки. EditableInput/EditableTextarea не должны
очищать введённое value при инспекции placeholder. NoTranslationKey диагностирует
отсутствие ключа только после входа. Сохранение самого текстового контента ещё не CMS.
Требования к разметке — в EDITING_CONTRACT компонентов.

## Совместимость и ограничения

VersionedProps помогает получить props функции без аргументов, но не создаёт данные
и не доказывает совместимость v1/v2. Общий тип или адаптер проверяется на всех
потребителях. Фабрика не forwardRef: Radix Slot/table/inline требуют отдельной проверки.
Словари выбираются по тому же ID/версии через ленивые getters; не создавать цикл
чтения живых экспортов при инициализации.

Новая версия доступна после регистрации реализации/словаря и валидного default.
Эту служебную регистрацию должен выполнять Go; полного серверного workflow публикации
версий пока нет. Не поручать агенту обход ограничений ручной правкой конфигураций.

Проверки: тесты versioning, выбранной секции, dictionary и сборка. Геометрия панели,
scroll, stacking и clipping дополнительно проверяются в браузере; jsdom недостаточно.

<!-- docs-nav:start -->
[Родительский раздел](../../../README.md)

Дочерние документы:

- [ComponentBuilder/README.md](ComponentBuilder/README.md)
- [detection/README.md](detection/README.md)
<!-- docs-nav:end -->
