# Footer v4: совместимость и карта контента

Component ID: `Footer`; исходная активная версия v1, новый дизайн v4.
Область: дизайн и декоративная CSS-анимация. Preview: `/` и любой маршрут
с `Root`, `npm run dev:versions`, селектор Footer → v4.
Fixture props: `{}`; EN/RU/HE; размеры в `Component.fixtures.ts`.

| Контракт | v1/v2/v3 → v4 |
| --- | --- |
| Props, callbacks, refs, controlled state | Отсутствуют → отсутствуют |
| Экспорты | `Footer`, общий ID и getter сохранены |
| Ссылки | Все href и hash-якоря сохранены |
| Продукты | `productLines`, фильтр `!comingSoon` сохранён |
| Год | Вычисляется при рендере, не редактируется |
| Побочные эффекты | Новых listeners, observers, timers и portals нет |
| Версия по умолчанию | Существующая настройка сохранена |

Ниже декларативный manifest для будущего редактора, не новая runtime-схема.
`instanceId = site-footer`; язык хранится отдельно, все поля имеют EN/RU/HE.
Миграция текстовых источников из v1/v2/v3 — identity: ключи сохранены.
Таблица ниже описывает источники, а не автоматическую миграцию CMS.

| Stable blockId | Source |
| --- | --- |
| tagline | `footer.tagline` |
| lines/heading | `footer.lines` |
| explore/heading | `footer.explore` |
| company/heading | `footer.company` |
| lines/{productLine.id}/name | `productLines/{id}/name`, исходный `name.translationKey` |
| explore/specialists | `nav.specialists` (общий словарь Navbar) |
| explore/journal | `nav.journal` (общий словарь Navbar) |
| explore/events | `nav.events` (общий словарь Navbar) |
| explore/science | `footer.science` |
| company/philosophy | `footer.philosophy` |
| company/partner | `nav.partner` (общий словарь Navbar) |
| company/contact | `footer.contact` |
| legal/rights | `footer.rights`, год остаётся prefix |
| legal/privacy | `footer.privacy` |
| legal/terms | `footer.terms` |
| legal/cookies | `footer.cookies` |
| legal/accessibility | `footer.accessibility` |
| social/{Instagram,LinkedIn,Facebook}/label | Существующий `socials.label`, имя бренда |
| social/{Instagram,LinkedIn,Facebook}/href | Существующий `socials.href` |

Видимые словарные поля используют `EditableText`. Общие `nav.*` и данные продуктов
не копируются в локальный словарь. Декоративные орбиты исключены из accessibility tree.
Полноценные drafts и их миграция пока отсутствуют в редакторе проекта.

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINE.md)

<!-- docs-nav:end -->
