# Редактор пунктов SceneNavMenu

В `dev:versions` после входа редактора элементы управления появляются непосредственно
в SceneNavMenu/v1 и v2. Отдельной глобальной панели и VersionControl не требуется.

- Карандаш в правом верхнем углу кнопки открывает панель подписи, видимого блока и сцены
  готовности. Выбор через AnchorPicker сохраняется автоматически; Esc отменяет выбор.
- «+» добавляет пункт со стабильным UUID-based `id`, названием и пустым `selector`.
- Пункт подсвечивается scrollspy, когда его `selector` виден в зоне чтения.

## Связь со сценой

`props.sceneSelector` задаёт общую сцену меню, `items[].sceneSelector` — необязательный
override кнопки. Приоритет: override кнопки → общий селектор → ожидание отсутствует.
Одна сцена может обслуживать несколько кнопок; разные кнопки могут ждать разные сцены.
Не путать эти поля с `items[].selector` (видимый блок) и `navigation.selector` в scene.json
(кнопка перехода).

Сцена публикует на своём корне:

```text
data-readiness-provider="scene"
data-ready="false|true"
```

SceneNavMenu разрешает селектор после React commit и при релевантных DOM-мутациях. Версия
и props сцены в меню не дублируются. Пустой `sceneSelector` отключает ожидание.

Состояния:

- не найден / неоднозначен / некорректен / элемент не scene provider → disabled и сообщение
  в панели редактора;
- provider найден, `data-ready="false"` → disabled, «Сцена инициализируется»;
- `data-ready="true"` → кнопка enabled;
- селектор не задан → ожидания нет, кнопка enabled при внешнем `pageIsReady=true`.

При удалении сцены потерянный селектор сохраняется для диагностики и может быть переназначен
через панель. При замене сцены новый provider сначала публикует false, затем true. Сам переход
по-прежнему требует валидную video layout; metadata не обходит эту проверку.

`TestAnimationComponent` — выделенный компонент video-scene-test и продолжает владеть своими
`scene.json` и media. Его данные не копируются в страницу или меню.

## Источник и сохранение настроек

Настройки принадлежат `props.items` и `props.sceneSelector` записи JSON страницы.
VersionedComponent добавляет редактору v1 и v2 действия конкретного placement. После успешного
PATCH frontend применяет локальное функциональное обновление только к этому размещению;
item override и menu default обновляются независимо. Свежие props/HMR имеют приоритет над
запоздалым ответом. Runtime-ready никогда не записывается в components-list.json.

Ошибка сохранения оставляет черновик и предлагает повтор. При конфликте нужно обновить
страницу. В public/dev без versions и после выхода редактора инструменты отсутствуют.

## API

Все операции используют `PATCH /ui-builder/components/placements/scene-nav-target`
(проксируется в `/api/components/placements/scene-nav-target`). Чтения через API нет.
Требуются Bearer JWT редактора и localAgentOnly. Общие поля: `componentId`, `placement`
с `sourceFile/blockKey/expectedVersion`, `operation`, `itemId`.

Операции:

- `assign`: `expectedSelector` и непустой `selector`; меняет видимый блок пункта.
- `rename`: `expectedName` и `name`.
- `add`: новый `itemId` и `name`; добавляет `{ id, name, selector: "" }`.
- `scene`: `itemId`, `expectedSceneSelector`, `sceneSelector`; меняет override кнопки.
- `menu-scene`: пустой `itemId`, `expectedSceneSelector`, `sceneSelector`; меняет общий
  `props.sceneSelector`.

Для scene-операций пустая строка очищает связь и удаляет необязательное поле. Пустое
`expectedSceneSelector` означает отсутствие прежнего значения. Максимум 300 UTF-8 байт,
без управляющих символов. Название — 1–180 Unicode-символов, ID пункта — до 128 UTF-8 байт.
Frontend дополнительно проверяет существование, уникальность и scene metadata выбранной цели.

Успешный ответ содержит placement, `itemId`, `operation` и изменённые поля. Конфликты:
`selector_conflict`, `name_conflict`, `scene_selector_conflict`, `item_conflict`,
`placement_conflict`, `composition_conflict`. Другие ошибки: 400 invalid_request/owner/path,
401/403 auth, 404 placement_not_found, 422 invalid_selector, 408 request_cancelled,
413 composition_too_large, 500 storage/composition/items/save.

Сервер сохраняет соседние поля, неизвестные свойства и точные JSON-числа. Тело ограничено
8 KiB, файл — 2 MB. Путь ограничен pagesRoot; traversal/symlink запрещены. Запись атомарна,
перед rename проверяются исходные байты. Межпроцессной блокировки с внешним редактором нет.

## Проверки

Целевые тесты покрывают metadata lifecycle, scene filtering, item/default сохранение,
очистку, конфликты, HMR, удаление/замену сцены, независимые кнопки, авторизацию и scrollspy.
Интеграционный тест выполняет операции через настоящий Go и восстанавливает JSON после
перемонтирования. Browser fixture проверяет выбор → ожидание → потерю → переназначение сцены
и menu default на ширине 1100 и 390 px. Запускаются только связанные проверки и сборка.

Архитектурные решения и критерии: [READINESS_TASK.md](READINESS_TASK.md).

<!-- docs-nav:start -->
[Родительский раздел](../README.md)
<!-- docs-nav:end -->
