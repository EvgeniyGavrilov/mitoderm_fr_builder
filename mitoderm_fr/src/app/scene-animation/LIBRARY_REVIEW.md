# Ревью автономности и выделение scene-animation в библиотеку

## Назначение документа

Документ фиксирует состояние `src/app/scene-animation` на момент ревью: архитектурные границы, зависимости от приложения, сильные стороны, риски и рекомендуемый порядок выделения в отдельный пакет.

Это отчёт, а не новый обязательный контракт. Перед началом переноса выводы следует сверить с актуальным кодом и списком потребителей.

## Краткий вывод

Вычислительное ядро анимации уже достаточно самостоятельное. React-редактор, сохранение документов и работа с локальными медиа пока тесно связаны с приложением Mitoderm.

Простое копирование всей папки в отдельный репозиторий приведёт к одному из двух результатов:

- в библиотеку будут скопированы auth, versioning, ComponentLayout, agent и backend-клиент приложения;
- либо придётся удалить эти импорты, после чего редактор и локальное видео перестанут работать без адаптеров.

Рекомендуется сначала определить публичный API и вынести хостовые возможности в адаптеры. После этого физический перенос станет преимущественно механическим.

На момент проверки в каталоге насчитывалось:

- 58 production-модулей;
- около 4,8 тыс. строк production TypeScript/TSX;
- 48 тестовых файлов;
- около 4,7 тыс. строк тестов.

## Что можно считать относительно автономным

### Математика и документы анимации

Наиболее независимые модули:

- `model.ts` — ключевые кадры, каналы, проверка `SceneProject`, `AnimationPlayer`;
- `motion.ts` — траектории и математика движения;
- `v2/model.ts` — модель последовательности и валидация;
- значительная часть `video/model.ts`;
- `video/contentFlow.ts`;
- `video/independentScroll.ts`;
- `video/smoothing.ts`;
- `video/switchContent.ts`;
- `video/scrollLimit.ts` содержит математику ограничителя, но также связан с браузерными событиями.

Эти модули не требуют React. Часть из них может выполняться вне браузера, если окружение предоставляет используемые стандартные API, например `structuredClone` и `crypto.randomUUID`.

### Three.js bridge

`sceneBridge.ts` может использоваться без React через `createSceneBridge`, `SceneRoot` и `ScenePlayback`.

Для него необходимы:

- Three.js;
- браузерное окружение для scroll/event/video-интеграции;
- явный жизненный цикл `prepare → apply → render → dispose`.

Это хороший кандидат на отдельную точку входа будущего пакета.

### Заменяемая стратегия воспроизведения

`playback.ts` задаёт небольшой интерфейс `ScenePlayback`. Он отделяет вычисление анимации от работы с Three.js-материалами и исходной позой.

Этот контракт стоит сохранить в публичном API.

## Фактические внешние зависимости

### Runtime-пакеты

Библиотека использует:

- `react`;
- `react-dom`;
- `three`;
- `three/addons/controls/TransformControls.js`;
- `three/examples/jsm/loaders/FontLoader.js`;
- `three/examples/jsm/geometries/TextGeometry.js`;
- `three/examples/fonts/helvetiker_regular.typeface.json`;
- `lucide-react`;
- `@radix-ui/react-switch`.

React, ReactDOM и Three логично рассматривать как peer dependencies, чтобы не поставлять вторую копию в приложение-потребитель. Окончательные диапазоны версий нужно определить при создании пакета.

`lucide-react` и Radix Switch нужны редактору, но не математическому ядру. Их не следует навязывать потребителю, который использует только player или Three bridge.

### Зависимости от приложения Mitoderm

В production-коде обнаружены следующие прямые связи:

- `SceneEditor.tsx` и `v1/SceneEditor.tsx` используют `@app/versioning/EditingContext`;
- `SceneEditor.tsx` и `v1/SceneEditor.tsx` используют `@app/auth/useEditorAuthenticated`;
- `anchors/ComponentAnchors.tsx` использует `componentLayoutRoots` из `@app/component-layout/ComponentLayout`;
- `video/sectionFrame.ts` использует `leaseComponentZone` из того же модуля;
- `sceneFile.ts` использует `editorFetch` из `../auth/api`;
- `video/media.ts` использует `editorFetch` из `../../auth/api`;
- `SceneGenerationButton.tsx` использует `sceneGenerationRequest` из `sceneDocument`;
- `SceneGenerationButton.tsx` использует тип `AgentOpenContext` из agent-контекста.

Тесты дополнительно зависят от:

- `@test/mockVideoFrameRects`;
- `VersionedComponent`;
- реестра версий приложения;
- JSON конкретного `SpecialistsInvitation`;
- других тестовых fixture приложения.

Тесты хостовых адаптеров не обязаны переезжать в самостоятельный пакет.

### Backend и сборка

Текущая реализация связана с инфраструктурой проекта:

- `sceneFile.ts` отправляет PATCH в `/ui-builder/components/scene`;
- `video/media.ts` загружает файл через `/ui-builder/components/scene/video`;
- `video/media.ts` использует `import.meta.env.DEV` и `import.meta.env.BASE_URL`;
- локальный URL строится по структуре `src/app/components/<component>/<version>`;
- production URL использует `scene-media/<component>/<version>`;
- `vite-scene-media.ts` копирует MP4/WebM из директорий компонентов при сборке.

Воспроизведение по обычному внешнему URL не требует Go. Backend нужен текущему сохранению, загрузке и локальному media-конвейеру.

### Браузерные API

Полный runtime рассчитан на client-only окружение и использует:

- DOM и CSSOM;
- WebGL;
- HTML video;
- `requestAnimationFrame`;
- ResizeObserver;
- MutationObserver;
- IntersectionObserver;
- `window`- и `document`-события;
- `localStorage`;
- `fetch`;
- `crypto.randomUUID`;
- `structuredClone`;
- Blob и Object URL;
- Clipboard API;
- CustomEvent;
- `matchMedia`.

Текущий модуль целиком нельзя считать SSR-совместимым. Математические entrypoints можно сделать независимыми от DOM.

## Неявные контракты хоста

Не все зависимости видны в import-графе.

### Глобальные события

Используются:

- `mitoderm-agent-open`;
- `mitoderm:scene-event`;
- `mitoderm:scene-progress`;
- auth-события через хостовый auth-модуль.

Для самостоятельной библиотеки нужно решить, какие события являются публичным API, а какие должны быть заменены callback-ами или методами экземпляра.

### DOM-разметка

Видео и якоря зависят от атрибутов:

- `data-component-scroll-zone`;
- `data-component-content-zone`;
- `data-scene-node`;
- `data-scene-component`;
- `data-scene-instance`;
- `data-scene-item`;
- `data-scene-key`;
- `data-scene-anchor`;
- `data-scene-boundary`;
- `data-editor-tools`.

Также используются классы хоста для исключения editor UI из поиска и scroll-обработки.

Эти атрибуты должны быть задокументированы как стабильный DOM-контракт либо скрыты за адаптерами.

### Хранение

Используются `localStorage`-ключи с префиксами `mitoderm:*` и производные ключи от `storageKey`.

Для библиотеки следует разделить:

- проект и черновики;
- UI-предпочтения;
- legacy-миграции Mitoderm;
- auth-хранилище, которое не должно входить в библиотеку.

## Основные находки ревью

### 1. Блокер: политика доступа находится внутри SceneEditor

`SceneEditor.tsx:3-14` импортирует auth/editing-контексты и скрывает редактор, если они не разрешают показ.

`src/app/versioning/EditingContext.tsx:6-9` дополнительно требует:

```ts
import.meta.env.DEV && import.meta.env.MODE === "versions"
```

В другом приложении редактор по умолчанию не появится, даже если передан корректный `SceneEditorAPI`.

Проверка частично дублируется в v1, тогда как v2 может использоваться как отдельный глубокий импорт. Это ещё один аргумент в пользу явной публичной границы.

Рекомендация:

- базовый редактор не должен знать о JWT и Vite mode;
- доступ следует передавать через props или адаптер;
- текущую проверку оставить в обёртке Mitoderm;
- backend по-прежнему обязан проверять права независимо от UI.

### 2. Блокер: persistence и media не являются заменяемыми портами

`sceneFile.ts:21-25` напрямую вызывает backend-клиент.

`video/media.ts:4-18` объединяет:

- построение URL по соглашениям Mitoderm;
- Vite environment;
- backend upload.

Рекомендуемые отдельные контракты:

- `ScenePersistence` — сохранение с expected-документом и обработка конфликтов;
- `VideoUploader` — загрузка с AbortSignal;
- `AssetUrlResolver` — разрешение относительных media-ссылок.

Standalone-режим может предоставлять локальные черновики, экспорт JSON и обычные URL. Mitoderm-реализация продолжит использовать Go.

### 3. Блокер: DOM-runtime импортирует React ComponentLayout

`video/sectionFrame.ts:1` импортирует lease-механизм из React-инфраструктуры хоста.

`video/sectionFrame.ts:5-9` требует точную пару scroll/content-зон.

`anchors/ComponentAnchors.tsx:1` также зависит от `ComponentLayout`.

Рекомендация:

- определить стабильный DOM-контракт зон;
- вынести lease в небольшой адаптер;
- предоставить standalone zone wrapper;
- сохранить синхронное освобождение при React unmount через адаптер Mitoderm;
- не заставлять DOM-video entrypoint импортировать React.

### 4. Высокий риск: нет единого публичного API

В `scene-animation/` нет `index.ts`.

Из приложения напрямую импортируются примерно 17 модулей, включая:

- `sceneBridge`;
- `sceneDocument`;
- `sceneFile`;
- `SceneEditor`;
- `model`;
- `objectSchema`;
- `video/model`;
- `video/backdrop`;
- `anchors/targets`;
- `anchors/ComponentAnchors`;
- `SceneGenerationButton`.

Потребители находятся в agent, versioning, `SpecialistsInvitation`, других 3D-компонентах и страницах.

Внутренняя структура папки фактически уже стала публичным API.

Рекомендация:

1. Создать фасад ещё внутри приложения.
2. Перевести потребителей на него.
3. Временно сохранить compatibility-reexports.
4. Только после этого менять физическое расположение файлов.

### 5. Средний риск: слишком широкая область глобального состояния

Примеры:

- глобальные слушатели в `sceneBridge.ts:401-408`;
- наблюдение за всем `document.body` в `video/runtime.ts:176-180`;
- глобальный поиск элементов в `anchors/targets.ts:17-23`;
- portal и overlay в `document.body`;
- глобальная шина событий сцены.

Очистка ресурсов в коде в целом предусмотрена, но несколько экземпляров могут наблюдать один документ и реагировать на одни события.

Рекомендация:

- передавать `root`, `portalRoot` и event target в настройках;
- определить поведение нескольких экземпляров;
- отделить instance API от глобального compatibility API;
- добавить тесты двух независимых сцен на одной странице.

### 6. Средний риск: публичная схема содержит HTML-версионирование хоста

`SceneRevision` в `sceneDocument.ts:10-26` содержит `htmlVersion` и `htmlFingerprint`.

`sceneGenerationRequest` в `sceneDocument.ts:64-70` содержит пути `src/app/components/...` и generation-метаданные.

Рекомендация разделить:

- чистый `SceneDefinition`;
- legacy-документы;
- generation/agent-контракты Mitoderm.

### 7. Средний риск: расширение каналов требует изменения исходников

`model.ts:4-22` задаёт фиксированный реестр анимируемых свойств.

`ObjectSettingsAdapter` позволяет добавить адаптер чтения/записи, но новый анимируемый канал должен присутствовать в реестре `properties`.

Для библиотеки нужно выбрать один из вариантов:

- явно документировать фиксированный набор встроенных каналов;
- предоставить расширяемый registry;
- сделать библиотеку generic по набору каналов, сохранив встроенный вариант по умолчанию.

Это не обязательно решать до первого переноса, но важно для публичного API.

### 8. Модульность сборки требует разделения

`sceneDocument.ts` подключает `cameraView.ts`, который импортирует Three. Проверка `CameraView` использует Three только для вычисления расстояния между точками (`cameraView.ts:21-26`).

`v2/runtime.ts` содержит одновременно:

- DOM-измерение `readRoute`;
- более независимый `TimelinePlayer`.

`SceneCanvas.tsx:9` статически импортирует `SceneEditor`, поэтому player и editor сложнее разделить на независимые entrypoints.

Рекомендация:

- вынести чистую проверку CameraView от Three-операций;
- отделить player от DOM route reader;
- предоставить player без редактора;
- загружать editor отдельно и опционально.

### 9. Текущий тест фиксирует устаревший контракт

`sceneDocument.test.ts:9` ожидает объект без `preserveReference` и `standaloneComponent`, тогда как `sceneGenerationRequest()` эти поля возвращает.

Перед публикацией пакета нужно решить, какой контракт правильный, и синхронизировать реализацию и тест.

### 10. Типовые циклы можно упростить

Статический анализ нашёл три цикла в графе импортов:

- `objectSchema.ts ↔ sceneObjects.ts`;
- `sceneBridge.ts → sceneObjectFactory.ts → sceneBridge.ts`;
- `sceneBridge.ts → sceneObjectFactory.ts → vialObject.ts → sceneBridge.ts`.

Обратные импорты являются `import type`, поэтому исполняемый runtime-цикл не доказан.

Для более ясной границы общие типы `SceneRoot`, `SceneObjectInfo` и связанные определения можно вынести из крупного runtime-модуля в отдельный types-модуль.

## Сильные стороны текущей реализации

- Математика движения отделена от React.
- `ScenePlayback` задаёт небольшую заменяемую стратегию.
- JSON не содержит исполняемый код.
- Есть проверки размеров, диапазонов, уникальности и ссылочной целостности.
- Предусмотрены ограничения на импорт и количество объектов.
- Есть освобождение материалов, геометрий, текстур, observers и RAF.
- Есть performance-тесты для широкого дерева и материалов.
- Production-код не использует `any`.
- Исполняемых внутренних import-циклов не обнаружено.
- Тестовая база сопоставима по объёму с production-кодом.
- Видео-геометрия проверяется не только в jsdom, но и в реальном Chrome.

Это хорошая основа для библиотеки. Основная работа связана с границами и хостовыми адаптерами, а не с полной переработкой алгоритмов.

## Предлагаемая структура пакета

На первом этапе предпочтителен один пакет с несколькими entrypoints, а не несколько новых репозиториев:

```text
@mitoderm/scene/core
@mitoderm/scene/three
@mitoderm/scene/dom
@mitoderm/scene/react
@mitoderm/scene/styles.css
```

Возможное распределение:

### `core`

- модели v1/v2;
- motion;
- парсеры и чистые типы;
- чистый CameraView;
- players без DOM;
- `ScenePlayback`;
- чистая видео-математика.

### `three`

- `createSceneBridge`;
- `SceneRoot`;
- иерархия;
- фабрики объектов;
- vial;
- camera/gizmo-интеграция.

### `dom`

- scroll-anchors;
- поиск целей;
- video layout/runtime;
- backdrop;
- DOM zone contract.

### `react`

- player/canvas-компоненты;
- editor без политики auth;
- React zone wrappers;
- опциональные agent/editor-слоты.

### Отдельный адаптер приложения

В приложении Mitoderm остаются:

- JWT/auth;
- Vite editing mode;
- Go persistence;
- Go upload;
- `scene-media` URL resolver;
- `ComponentLayout` lease;
- component catalog;
- agent generation и события чата.

## Рекомендуемый порядок миграции

### Этап 1. Зафиксировать API до переноса

- Создать фасад.
- Перечислить поддерживаемые экспорты.
- Перевести внешние потребители на фасад.
- Оставить compatibility-reexports для глубоких импортов.
- Задокументировать схемы JSON и их версии.

### Этап 2. Ввести адаптеры без смены поведения

- Auth/editing.
- Persistence.
- Upload.
- Asset URL resolver.
- Component zone lease.
- Agent integration.

Существующее приложение должно использовать те же реализации и проходить прежние тесты.

### Этап 3. Разделить player и editor

- Player должен работать без editor bundle.
- Editor должен подключаться опционально.
- Неавторизованный режим остаётся ответственностью обёртки Mitoderm.

### Этап 4. Ослабить глобальные связи

- Передать root/portal/event target.
- Определить поведение нескольких экземпляров.
- Добавить client-only границу и SSR-import smoke test.

### Этап 5. Настроить пакет

- ESM-сборка.
- TypeScript declarations.
- CSS как явный export.
- React/ReactDOM/Three как peer dependencies.
- Editor-only зависимости не должны попадать в core.
- Проверить распространение Helvetiker font data и необходимые атрибуции.

### Этап 6. Проверить пакет вне приложения

Нужны минимум два smoke-потребителя:

1. Обычная HTML-страница с DOM video runtime.
2. Пустое React + Three приложение с player и editor-адаптерами.

После этого можно переносить файлы в отдельный репозиторий.

## Проверки на момент ревью

- Production `npm run build`: успешно.
- `npm run test:video-layout:browser`: успешно, 40 браузерных геометрических сценариев.
- Полный `npm test -- src/app/scene-animation`: 343 из 344 тестов прошли.
- Единственный сбой: несоответствие ожидания в `sceneDocument.test.ts:9` текущему `sceneGenerationRequest()`.

Перед выпуском библиотеки полный профильный набор должен быть зелёным.

Дополнительно рекомендуется выполнить:

- реальный WebGL-профиль;
- повторные mount/unmount с проверкой GPU-памяти;
- две независимые сцены на одной странице;
- SSR import;
- consumer build из упакованного архива пакета, а не из исходников;
- проверку MP4/WebM и CORS в целевых браузерах.

## Итоговая рекомендация

Не начинать с физического копирования папки.

Минимальная безопасная последовательность:

1. Публичный фасад.
2. Адаптеры auth, persistence, media и zones.
3. Отдельный player без редактора.
4. Проверка в пустом потребителе.
5. Только затем отдельный пакет/репозиторий.

Такой порядок сохраняет текущее приложение работоспособным и не превращает внутренние соглашения Mitoderm в необратимый публичный API библиотеки.
