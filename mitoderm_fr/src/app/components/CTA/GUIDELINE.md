# CTA

## Назначение и контракт

Форма обращения для профессионального партнёрства.

Нет props. email и sent — локальный state. submit вызывает preventDefault и при непустом email показывает благодарность; HTTP-запроса и реального сохранения заявки нет. Native input type=email required задаёт базовую валидацию. Контейнер 760px, форма max-w-md, mobile column → sm row.

## Особенности проверки

Смена версии сбрасывает email/sent. Добавляя backend, определить loading/error/success, повторную отправку и controlled контракт; не считать текущий sent подтверждением сервера. Проверить пустой/ошибочный email, благодарность на EN/RU/HE и кнопку при длинной подписи.

## Генерация фасада и подготовка выбранных версий

Источник данных каждой версии — обычный TypeScript-модуль
[v1/useVersion.ts](v1/useVersion.ts) или [v2/useVersion.ts](v2/useVersion.ts):

```ts
export { Component } from "./Component";
export { dictionary } from "./Component.dict";
```

Модуль ссылается только на файлы своей папки. Поэтому PrepareVersion копирует его
в новую версию без изменений, а агенту не нужно вручную переносить импорты из index.ts.

[index.template.ts](index.template.ts) — единственный шаблон корневого фасада. Между
@imports_start/@imports_end и @versions_start/@versions_end генератор вставляет
namespace-импорт и запись `vN: { Component: VN.Component, dictionary: VN.dictionary }`
для каждой выбранной версии. Публичные экспорты и типы остаются в шаблоне. Маркер
`{{firstVersion}}` выбирает самую раннюю включённую версию для совместимого экспорта
cTADictionary. CTAKey объединяет ключи выбранных словарей, а getCTADictionary возвращает
словарь активной версии.

[index.ts](index.ts) — генерируемый файл, не источник импортов и не место для ручной
регистрации версий. Для пересборки полного development-фасада из всех опубликованных
версий из корня репозитория:

```sh
go run mitoderm_fr/src/app/components/CTA/prepare.go -development
```

При обычной публикации новой версии это делает Go RegisterVersion по тому же шаблону
и списку identity.json. Старый index.ts используется только для проверки конкурентного
изменения и отката записи; его TypeScript не разбирается. Каждый управляемый компонент
имеет собственные index.template.ts и prepare.go по этому контракту.

Для подготовки копий только используемых версий всех компонентов:

```sh
make -C mitoderm_fr_sr collect-components
# Отдельный повторный запуск только для CTA:
go run mitoderm_fr/src/app/components/CTA/prepare.go
# Например, только v2:
go run mitoderm_fr/src/app/components/CTA/prepare.go -versions v2
```

Общая команда обновляет versions/prepareScript/sourceDir/targetDir/copyPaths в
components-required.json и автоматически запускает CTA/prepare.go вместе с остальными
компонентными скриптами. Компонентный скрипт тем же генератором, что и development-режим,
создаёт сокращённый index.ts. Если выбраны все опубликованные версии, оба index.ts
совпадают. Каталоги невыбранных версий не копируются; identity.json получает только
выбранные версии и допустимую recommendedVersion. Прочие поля паспорта сохраняются.

Результат — `mitoderm_fr/build/components-test/src/app/components/CTA/`. Скрипт,
его Go-тест и шаблон в результат не копируются. Исходный CTA не меняется в режиме
копии. Повторный запуск заменяет только собственный результат; при ошибках входных
данных предыдущий результат сохраняется. Тесты из каталога CTA:
`go test prepare.go prepare_test.go`.

Это подготовка исходников, не автономная production-сборка. Общие импорты @app/@i18n
и существующий runtime версий остаются зависимостями; удаление редакторских
инструментов — отдельный этап.

## Исходные файлы

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/Component.dict.ts](v1/Component.dict.ts)
- [v1/Component.tsx](v1/Component.tsx)
- [v2/Component.css](v2/Component.css)
- [v2/Component.dict.ts](v2/Component.dict.ts)
- [v2/Component.tsx](v2/Component.tsx)

Прямые внешние импорты: `lucide-react`, `motion/react`, `react`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/Component.test.tsx](v1/Component.test.tsx)
- [v2/Component.test.tsx](v2/Component.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

Дочерние документы:

- [v2/MIGRATION.md](v2/MIGRATION.md)
<!-- docs-nav:end -->
