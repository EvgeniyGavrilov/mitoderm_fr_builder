# Frontend Mitoderm

React + TypeScript + Vite. Точные версии и команды — в [package.json](package.json)
и lock-файле. Общий запуск двух приложений описан в родительском README.

Команды из этой папки:

```sh
npm ci
npm run dev
npm run dev:versions
npm run make:help
npm run make:prepare-app
npm run make:collect-components
npm test
npm run build
```

`dev` — сайт, `dev:versions` — инструменты редактора после JWT-входа.
Сборка находится в dist, dev-прокси не включается в неё.

Обёртки над Makefile:

- `make:help` — показать все команды Go-сервиса и их описание.
- `make:prepare-app` — заново скопировать приложение без node_modules, build, dist и
  каталогов управляемых компонентов, сохранить registry/moduleStore/ui, затем скопировать
  актуальные версии компонентов и их прямые зависимости в client.
- `make:collect-components` — обновить components-required.json и только копии компонентов,
  не пересоздавая остальное приложение.

Каталог client предназначен для Docker и последующего развёртывания. Он содержит package.json
и package-lock.json; `npm --prefix client run build` создаёт production-файлы в client/dist.
Его имя и расположение задаются одним полем `paths.clientRoot` в src/app/config/project.json;
все Go-скрипты копирования читают это поле.

## Карта разделов

- [Правила изменений](AGENTS.md): тесты до поведения, небольшие заменяемые контракты.
- [Компоненты](src/app/components/GUIDELINES.md): стиль, props и локализация.
- [Страницы](src/app/pages/AGENTS.md): композиция и данные владельца.
- [Runtime версий](src/app/versioning/README.md): preview, Confirm, выделение.
- [Роутинг](src/app/routing/README.md): URL → Page и дерево навигации.
- [Чат](src/app/agent/README.md): аккаунты и источники контекста.
- `src/context-workspace`: независимый read-only Markdown Browser с внешним transport.
- [Конфигурации](src/app/config/README.md): действующая карта и будущие паспорта.

## Разработка

Публичные импорты идут через aliases из vite.config.ts/tsconfig.json и index.ts сущности.
LanguageProvider уже установлен над приложением; не маскировать ошибки локальными копиями.
Общие данные товаров находятся в data, UI-тексты — в словарях своих компонентов.
Перед переносом секции проверить её props, ссылки, метаданные, языки и тесты.

Шаблоны находятся в templates. Создание компонента выполняет Go, а создание страницы
сервером пока не реализовано. Новую страницу подключают к URL отдельной операцией.
Атрибуция исходного дизайна и ресурсов сохранена отдельно.

<!-- docs-nav:start -->
[Родительский раздел](../README.md)

Дочерние документы:

- [AGENTS.md](AGENTS.md)
- [ATTRIBUTIONS.md](ATTRIBUTIONS.md)
- [guidelines/Guidelines.md](guidelines/Guidelines.md)
- [integration/README.md](integration/README.md)
- [src/app/agent/README.md](src/app/agent/README.md)
- [src/app/components/GUIDELINES.md](src/app/components/GUIDELINES.md)
- [src/app/config/README.md](src/app/config/README.md)
- [src/app/pages/GUIDELINES.md](src/app/pages/GUIDELINES.md)
- [src/app/routing/README.md](src/app/routing/README.md)
- [src/app/versioning/README.md](src/app/versioning/README.md)
- [src/imports/pasted_text/privacy-notice.md](src/imports/pasted_text/privacy-notice.md)
- [templates/GUIDELINES.md](templates/GUIDELINES.md)
<!-- docs-nav:end -->
