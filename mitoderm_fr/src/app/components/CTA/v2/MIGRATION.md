# CTA v2: контракт и проверка

ComponentId `CTA`, новая версия v2 на основе v1; область — дизайн и доступность формы.
Потребитель `Home/v1/Home.tsx` помещает CTA последним внутри main; `Root.tsx`
рендерит Footer непосредственно после main. Preview `/#contact`, `dev:versions`,
CTA v2 и Footer v4; fixture props `{}`, EN/RU/HE, 320/390/768/1024/1440px.
Footer v4 и конфигурация версий не меняются.

| Старый контракт → новый | Совместимость |
| --- | --- |
| Props, callbacks, refs, native attrs | Публичных props нет → нет |
| Export | `CTA`, `CTA_COMPONENT_ID`, `getCTADictionary` сохранены |
| email/sent | Локальные состояния, сбрасываются при смене версии |
| required email input | Сохранён, добавлены label и autocomplete |
| submit | preventDefault + непустой email → локальная благодарность |
| Anchor | `id=contact`, scroll-margin-top=76px |
| Success | Тот же текст, теперь role=status, без скрытого начального состояния |
| Effects/cleanup | Нет новых effects, timers, listeners или portals |

## Manifest текстовых источников

Декларативная карта для будущего редактора; instanceId `home-contact`, locale хранится
отдельно. Все источники локального словаря v2, значения идентичны v1. Миграция ключей
identity; версия и язык не входят в blockId. Формат plain, поля обязательные.

| Stable blockId | Source | Изменение |
| --- | --- | --- |
| kicker | cta.kicker | Без изменений |
| title | cta.title | Без изменений |
| description | cta.desc | Без изменений |
| email/placeholder | cta.placeholder | EditableInput, прежний источник |
| email/label | cta.placeholder | Новое отображение того же источника |
| submit | cta.button | Иконка через suffix, текст сохранён |
| confirmation | cta.thanks | EditableText внутри status |

`cta.sending` сохранён в словаре для совместимости, loading-состояния в v1/v2 нет.
Короткий пример — EN cta.button «Request Access»; длинный — RU cta.desc из словаря.
Email пользователя не является контентом и не хранится в fixtures/drafts.
Для confirmed fixture введите `clinic@example.com` и отправьте форму в view mode;
реального запроса не происходит. Полноценное сохранение drafts редактором ещё отсутствует.

## Освещение

Текущий общий слой — SharedLighting.css, подключённый Root. Не возвращать независимую
синхронизацию градиентов CTA и Footer. Расположение декора проверять по текущему CSS.

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINE.md)

<!-- docs-nav:end -->
