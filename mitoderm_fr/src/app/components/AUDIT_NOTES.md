# Наблюдения аудита компонентов

Дата: 2026-09-16. Источник — статический анализ исходников и тестов.
Ниже зафиксированы ограничения; это не список уже выполненных исправлений.
Приоритет указан как инженерная рекомендация, не оценка доказанного пользовательского ущерба.

| Место | Подтверждённое наблюдение | Действие перед развитием компонента |
| --- | --- | --- |
| [Progress](./ui/progress.tsx) | value используется в transform, но не передан Radix Root. | Синхронизировать визуальное и accessible значение; проверить aria-valuenow и indeterminate. |
| [SpotlightImageMask](./SpotlightImageMask/v1/SpotlightImageMask.tsx) | Импорт framer-motion при отсутствии прямой зависимости в package.json; onerror для изображений нет. | Согласовать пакет Motion; добавить сценарии failed image, src replacement и ресурсные ограничения. |
| [ImageWithFallback](./figma/v1/ImageWithFallback.tsx) | didError не сбрасывается при новом src; оригинальный onError не вызывается внутренним handler; error alt фиксирован. | Определить retry/reset контракт, композицию callbacks и локализацию fallback. |
| [CTA](./CTA/v1/CTA.tsx) | Submit меняет локальный sent, сетевого запроса нет. | Не выдавать demo-success за сохранение заявки при интеграции API. |
| [BeforeAfter](./BeforeAfter/v1/BeforeAfter.tsx), [Trust](./Trust/v1/Trust.tsx) | Есть локальные функции L вместо общего проверяющего helper. | При изменении вынести локализацию на общий API с сохранением строк. |
| [LanguageSwitcher](./LanguageSwitcher/v1/LanguageSwitcher.tsx), [Navbar](./Navbar/v1/Navbar.tsx) | Accessible labels фиксированы на английском; собственные popups не используют полную Radix keyboard-модель. | Определить и протестировать семантику, Escape/focus и локализованные подписи. |
| [CookieBanner](./CookieBanner/v1/CookieBanner.tsx) | Ошибка чтения storage не открывает баннер; компонент лишь записывает выбор. | Отдельно проверить фактическое применение consent в аналитике и ожидаемую стратегию storage errors. |
| [Footer](./Footer/v1/Footer.tsx) | Legal links расположены в flex gap-6 без wrap. | Визуально проверить RU/HE на320px; переполнение пока не подтверждено браузером. |
| [Sidebar](./ui/sidebar.tsx) | sidebar_state записывается в cookie, но не читается обратно самим модулем. | Передавать defaultOpen из корректного источника или явно добавить восстановление. |
| [Tooltip](./ui/tooltip.tsx) | Tooltip создаёт внутренний Provider с default delay0. | Проверить nested provider и ожидаемую задержку. |
| [Form](./ui/form.tsx) | Контекст создаётся как {} с type assertion; проверка !fieldContext не ловит такой default. | Тестировать отсутствие provider и диагностировать понятной ошибкой. |
| [Calendar](./ui/calendar.tsx) | IconLeft/IconRight и classNames соответствуют установленной DayPicker8. | Не копировать API9 без миграции. |
| [VersionedComponent](../versioning/VersionedComponent.tsx) | Нет forwarding ref; селект — дополнительный div рядом с реализацией; смена версии remount. | Для UI Slot/таблиц использовать подходящий facade, внешний selector, сохранять editor drafts выше. |

## Что ещё не проверено

Не выполнены browser screenshots, контраст всех прозрачных комбинаций,
нагрузка canvas на мобильных устройствах, cross-browser zoom/RTL, фактическая загрузка
Google Fonts и полный accessibility аудит. Текущие автоматические translation tests
не доказывают эти свойства. Для них сформирована матрица в [GUIDELINES](./GUIDELINES.md).

## Что отсутствует как функциональность

Будущий редактор ещё не реализован: нет manifest реестра блоков, EditorProvider,
overlay selection, edit/save API, миграций контента и editor-specific browser tests.
Документ [EDITING_CONTRACT](./EDITING_CONTRACT.md) задаёт требования к этой работе.
