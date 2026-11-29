# Element capture: BrowserCapture

Реализация [плана переноса дизайна](../../../docs/figma-make-transfer-plan.md).
DOM collector используется HTTP API и вкладкой Figma Make; отдельный fixture-test
сохранён как регрессия. Storybook и отдельная сборка исходных TSX не требуются.

## API и хранение

`POST /v1/captures` принимает `projectId`, `selector`, `clientOperationId`.
Проект должен заранее связать локальный HTTP(S) URL с необязательным importId через
`POST /v1/projects`. Capture открывает этот URL в новом управляемом Chrome:
родительский редактор не читает DOM другого origin и не отправляет ему JWT/service token.

Fetch interception разрешает документ и ресурсы только внутри сохранённого origin.
Redirects на другой origin завершаются ошибкой. Пока нет отдельного allowlist asset origins.

Успешный ответ содержит `snapshotId`, SHA-256 revision, автономный HTML, контрольный
PNG как data URL, page/viewport/bounds, статистику и diagnostics. Повтор с тем же
`clientOperationId` возвращает прежний снимок; другой запрос с тем же ключом даёт 409.
`GET /v1/snapshots/{id}` восстанавливает пакет после рестарта сервиса.

HTML, PNG и manifest записываются в `snapshots/{snapshotId}` через staging + rename.
HTML и PNG не дублируются в manifest. Revision проверяется при чтении; повреждённый пакет
не выдаётся как действительный. В одном сервисе выполняется один capture, отмена HTTP
запроса завершает процессную группу Node/Chrome.

## DOM collector

`captureElement` исполняется через CDP внутри исходной страницы. Функция возвращает
отобранные HTML-узлы, вычисленные стили, `::before`/`::after`, `currentSrc`, CSS `url()`,
доступные `@font-face` и текущее состояние обычных полей. Ресурсы встраиваются как data URL;
повторные запросы одного URL объединяются. Исходный DOM не перемещается и не изменяется.

Скрипты, обработчики, ссылки/действия форм, скрытые/password/file поля не переносятся.
Preview обязан использовать `sandbox=""`; документ дополнительно содержит CSP без scripts
и внешних ресурсов. Сервер повторно проверяет размеры, PNG, метаданные, origin, CSP и
отсутствие явных активных/внешних конструкций. Этот guard не заменяет полноценный HTML/CSS parser.

## Воспроизводимая fixture-регрессия

```sh
make -C mitoderm_fr_sr figma-capture-test
# При необходимости: CHROME_BIN=/path/to/chrome make -C mitoderm_fr_sr figma-capture-test
```

Нужны Node с встроенным WebSocket и установленный Chrome. Тест сам открывает временный
loopback HTTP server и отдельный профиль Chrome, затем останавливает их. Он использует
HTML fixture и существующий Rubik-SemiBold.ttf из frontend; пакеты не скачиваются.
Путь к HTML/manifest/PNG артефактам выводится в результате теста.

Тест отключает сервер источника до создания iframe, проверяет геометрию, шрифт,
псевдоэлемент, изображение, значения полей, отсутствие активной разметки и доступ
к родителю. PNG сравниваются с допуском для нативных disabled controls. Дополнительно
проверяются ошибки selector, недоступный ресурс и ограничения DOM/ресурсов/HTML.

## Границы текущего MVP

- Это снимок одного состояния и viewport 1200×900. Анимация и интерактивность отключены.
- Каждый capture открывает свежий Chrome. Состояние уже открытой пользовательской вкладки,
  cookies и ручные действия пока не переносятся; picker и постоянные browser sessions впереди.
- CSS URL parser ограничен простым `url()`. Полноценный parser, image-set, escaped URLs
  и SVG paint references требуют следующего этапа.
- Inline SVG, canvas, video, iframe и неизвестные теги опускаются с диагностикой.
  Shadow DOM не обходится; закрытый shadow root не обнаруживается.
- Cross-origin CSSOM, CSS imports, FontFace API/adoptedStyleSheets могут помешать переносу
  шрифта. Нет обхода CORS; недоступные ресурсы дают diagnostics.
- Обёртки/контекст позиционирования, transforms, fixed/sticky, clip/overflow предков,
  контейнерные запросы, CSS counters и scroll offset требуют дополнительных случаев.
- Нет фиксации DOM на время асинхронного чтения и mutation detection. Низкая визуальная
  точность не должна выдаваться за точный перенос.
- Browser-side лимиты и allowlist тегов не являются sandbox ОС для недоверенного runtime.
  Автоматический prepare/install/start/stop исходного проекта ещё не реализован.

DOM collector — текущий основной кандидат BrowserCapture; SingleFile остаётся возможным
адаптером, если покрытие ресурсов/CSS потребует готового движка.

<!-- docs-nav:start -->
[Родительский раздел](../../../README.md)

<!-- docs-nav:end -->
