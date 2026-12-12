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

## Локальное редактирование переводов

В `dev:versions` двойной щелчок по тексту с `translationKey`/`localized` открывает меню
с полями EN/RU/HE. Кнопка «Сохранить» через защищённый `PATCH /ui-builder/translations`
записывает одну запись в `public/translation-overrides.json` и сразу обновляет сайт.
Остальные записи сохраняются; конфликтующее изменение не перезаписывается. Тексты без
словаря или `Localized` по-прежнему требуют изменения исходников. Этот локальный API
отделён от панели AWS ниже, но обе функции используют один JSON-формат.

## Проверка переводов на AWS без БД

Это отдельная сборка того же сайта: `npm run build:review` создаёт `dist-review`.
Используется существующий редактор: Ctrl+E над секцией, двойное нажатие по тексту,
правка EN/RU/HE и кнопка «Сохранить». Отдельной панели переводов нет.
На AWS сохранение этого же редактора направляется в S3; локально — в Go.
Go API, работа с исходниками компонентов и чат агента на AWS не публикуются.

Сайт размещается в CloudFront и закрытом S3. Небольшая Lambda проверяет код
из ссылки редактора и читает/записывает один JSON-файл в S3. Базы данных нет.
Включены версии файла и проверка конфликтов: если другой редактор успел сохранить
этот текст, сохранение отклоняется, а черновик остаётся в редакторе.
Скопируйте черновик перед обновлением страницы. Ссылка редактора даёт право
изменять переводы; передавайте её только участнику проверки.

Публикация из каталога frontend (Python 3.9+ и настроенный AWS CLI):

```sh
aws login --profile app-dev
npm run review:deploy
```

Скрипт создаёт отдельный стек `mitoderm-text-review` в `eu-north-1`, сохраняет
ссылку редактора в `.review-local/editor-link.txt` и загружает приватный архив
исходников frontend без зависимостей, секретов и состояния локального редактора.
Повторная публикация не заменяет переводы на AWS. Не удаляйте локальный файл
токена: он нужен для повторного размещения. Параметры `--profile`, `--region`
и `--stack` доступны у `python3 review-cloud/manage.py`.

Забрать последние правки в текущий проект:

```sh
npm run review:pull
```

Команда записывает `public/translation-overrides.json`, сохраняя предыдущий
локальный файл в `.review-local`. Этот JSON можно коммитить: обычный сайт и
локальный редактор подхватят его при следующем открытии страницы.
Ключ правки включает исходный текст во всех языках, поэтому разные версии
компонента не перезаписывают друг друга. Если исходный текст поменялся, старая
правка больше не применяется к нему автоматически.

Скачать весь опубликованный frontend вместе с актуальными переводами в новую папку:

```sh
python3 review-cloud/manage.py download --output /tmp/mitoderm-reviewed
cd /tmp/mitoderm-reviewed
npm ci
npm run dev
```

Это исходники последней публикации и последний сохранённый файл переводов;
правки, оставшиеся только в браузере, в архив не попадут. Для просмотра сайта
Go не нужен. Для полного локального редактора используйте основной репозиторий
и `review:pull`. Тексты, зашитые без словаря и без `Localized`, требуют изменения
исходников; редактор работает с переводами сайта.

Проверки нового режима: `npm test -- src/app/i18n/review` и
`python3 -m unittest discover -s review-cloud -p 'test_*.py'`.
Ресурсы AWS тарифицируются в вашем аккаунте; S3 сохраняется при удалении стека,
чтобы не потерять исходники и переводы.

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
