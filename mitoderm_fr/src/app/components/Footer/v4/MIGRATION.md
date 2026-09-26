# Footer v4: совместимость и карта контента

Repository: `mitoderm_fr`, base SHA: `a64aa72092fc7b5e619f526a3a113ad78eb8db5f`.
Component ID: `Footer`; исходная активная версия v1, новый дизайн v4.
Область: дизайн и декоративная CSS-анимация. Preview: `/` и любой маршрут
с `Root`, `npm run dev:versions`, селектор Footer → v4.
Fixture props: `{}`; EN/RU/HE; размеры в `Footer.fixtures.ts`.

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
При создании значения совпадали; 2026-09-23 выполнена редактура HE в существующей v4
(только copy, preview `/`, locale `he`, props `{}`, base SHA тот же).
EN/RU, общие `nav.*` и поля данных сохранены. Props/API и карта источников не меняются.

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

## Проверки

- Unit/integration: Footer v1–v4, VersionControl и Editing — успешно.
- Translation: dictionary и translationCoverage — успешно; вместе 88 тестов в 8 файлах.
- Build: `npm run build` — успешно, предупреждение Vite о JS chunk >500 kB.
- Typecheck: не выполнен; локальный и глобальный `tsc` отсутствует.
- Visual: браузерные screenshots, layout и reduced-motion не проверены;
  browser runner в текущей сессии отсутствует. Fixtures задают матрицу для ручной проверки.

После редактуры HE 2026-09-23: 56 тестов Footer v1–v4, dictionary и translationCoverage
успешны; production build успешен. Проверки переводов теперь читают словарь выбранной
версии при каждой проверке, вместо снимка при загрузке модуля. Visual/typecheck повторно
не выполнялись.
