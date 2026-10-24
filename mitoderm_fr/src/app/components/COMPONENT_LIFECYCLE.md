# Структура и управление секцией

## Действующий формат

Управляемая секция находится в каталоге componentsRoot из project.json
(сейчас src/app/components/<ID>). identity.json хранит технический ID.
Новые копии шаблона используют нейтральные имена:

```text
<ID>/
  identity.json
  index.ts
  GUIDELINE.md
  v1/
    Component.tsx
    Component.css
    Component.dict.ts
    Component.test.tsx
    agent-context.json
```

index.ts экспортирует Component, COMPONENT_ID, getDictionary, getVersions.
Старые семейства могут сохранять исторические имена экспортов и файлов.
ID, ключ экземпляра в списке и label — разные сущности; не приравнивать их автоматически.
Текущая рекомендация хранится в component-versions.json; её путь — legacyVersions карты.
entity.json/version.json пока только проверяемые контракты Go. Назначение version
в components-list.json читается рендером и сохраняется Go для конкретного блока.

## Операции Go

- POST /ui-builder/component-builder: копирует шаблон, создаёт UID/identity,
  регистрирует v1 и вставляет запись в конкретный список. Контракт — у ComponentBuilder.
- PATCH /ui-builder/components/rename: меняет технический ID/папку, ссылки и namespace.
  Это не простое переименование UI-подписи. Старые имена файлов/экспортов сохраняются.
- DELETE /ui-builder/components/delete: удаляет всю сущность, её регистрацию и ссылки
  в списках. Прямые ссылки из другого кода блокируют удаление; их нельзя вырезать молча.
- POST /ui-builder/components/versions/prepare с componentId/sourceVersion готовит
  копию следующей свободной версии. Контекст копируется с prompts, а componentId,
  version, componentPath и guidelinePath обновляются Go. Отсутствующий контекст
  исходной версии заменяется пустым. Повреждённый контекст блокирует подготовку.
  Ответ status=prepared: index.ts, словари реестра и default не переключаются.
  Сам endpoint только готовит копию. Chip копирования в чате дополнительно
  добавляет ID операции для повторов. Go регистрирует стандартный нейтральный index.ts
  только после успешного завершения агента. При наличии owner сохраняет version
  конкретного блока списка; без owner включает preview. Ошибка/отмена не публикуют копию.
  Общая рекомендуемая версия не меняется.
- PATCH /ui-builder/components/placements/version: Confirm версии конкретного блока
  по sourceFile/blockKey с проверкой expectedVersion. Не меняет другие вхождения.

agent-context.json находится в каждой версии. Шаблон содержит пустые prompts;
при создании компонента Go привязывает файл к новому ID. Уже сохранённые prompts
не удалять при изменении документации. Восстановление отсутствующих файлов:
go run ./cmd/componentcontexts из папки Go-сервиса. Команда не меняет существующие файлы.

Все запросы защищены JWT; в Go prefix /api вместо /ui-builder.
Создание/переименование/удаление используют карту. Обход ссылок ограничен src,
настроенными roots и JSON рекомендаций. Есть откат ошибок записи, но не восстановление
многофайловой операции после аварии процесса. Удаление одной версии ещё не реализовано.

Реестр читает identity и index через glob. У ui-примитивов нет identity и такого жизненного
цикла. Перенос каталогов требует обновления оставшихся сервисов и frontend-импортов,
не только project.json.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
