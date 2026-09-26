# CookieBanner: индивидуальная инструкция

Аудит исходников: 2026-09-16. Факты ниже относятся к существующим версиям; требования
редактора — проектируемая интеграция, пока не реализованная. Прочитать
[общие требования](../GUIDELINES.md) и [контракт редактора](../EDITING_CONTRACT.md).

## Назначение и рабочая модель

Уведомление о выборе категории analytics.

Нет props. На mount читает mito-cookie-consent; отсутствие значения открывает баннер. answer записывает accepted/declined и скрывает. Ошибка чтения оставляет баннер скрытым. role=dialog, fixed bottom-4, z=60, max-width 560px. Ссылка privacy закрывает баннер без записи выбора.

## Публичная точка входа и совместимость

Публичный импорт: `@components/CookieBanner`. Реестр: [index.ts](./index.ts).
Идентификатор: `COOKIE_BANNER_COMPONENT_ID` = `CookieBanner`.
Версии: v1.

Изменяя текущую версию, сохранять props и поведение вызывающего кода. Для новой
версии создать vN, сохранить имена экспортов, зарегистрировать реализацию и словарь
в index.ts. Новые обязательные props требуют обновления публичного типа и всех
потребителей либо адаптера. Фабрику вызывать на уровне модуля. Не копировать
VersionControl в реализацию. Проверить прямой рендер и импорт через index.ts.

## Текст, источники и будущая выборка блоков

cookie.title/body/accept/decline/read; при редактировании не записывать настоящий consent. Предпросмотр должен задавать состояние открытости изолированно от storage посетителя. Overlay в fixed/portal-слое должен учитывать z=60.

Буквальные ключи, найденные в реализации: `cookie.accept`, `cookie.body`, `cookie.decline`, `cookie.read`, `cookie.title`.
Динамические ключи и поля данных не покрываются одним этим списком; см. рабочую модель.

Стабильный manifest должен хранить componentId + instanceId + semantic blockId,
источник поля и locale отдельно. Версия/индекс массива/текущий перевод не входят в
identity. Сохранить ноду в потоке, поднять её визуально или нарисовать portal overlay.
Не превращать все тексты в position:absolute. Значения input и вычисляемые числа
не становятся контентом автоматически. Подробнее — общий EDITING_CONTRACT.

## Риски, ограничения и сценарии проверки

Заявленный consent gate сам по себе не доказывает блокировку analytics: проверить интеграции отдельно. Существующий dialog не является полноценным modal focus-trap. Не добавлять trap без проверки фона и Escape. Проверить accepted/declined, reload, отсутствие записи, ошибки storage и privacy link.

Дополнительно проверить edit/view toggle, keyboard selection, reduced motion,
320/390/768/1024/1440px, длинные RU/HE строки, font fallback, сохранение draft при
смене версии, корректные labels/href и очистку listeners после unmount. Это критерии
приёмки новой версии, а не утверждение, что текущая реализация уже их прошла.

## Имеющиеся тесты и порядок запуска

- [CookieBanner.test.tsx](v1/CookieBanner.test.tsx): CookieBanner: translates the dialog name, body, both choices and privacy link

```sh
npm test -- src/app/components/CookieBanner/v1/CookieBanner.test.tsx
npm test -- src/app/i18n/dictionary.test.ts src/test/translationCoverage.test.ts
npm run build
```

Тесты переводов в jsdom не являются screenshot/layout/animation проверками.
Перед PR отдельно проверить браузерный preview со всеми используемыми props.

## Технический паспорт версий

### Фактический API: [CookieBanner.tsx](v1/CookieBanner.tsx)

```ts
function CookieBanner()
```

Экспорты: `CookieBanner`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `react` | useEffect, useState | 18.3.1 |
| `motion/react` | AnimatePresence, motion | motion 12.23.24 |
| `react-router` | Link | 7.13.0 |
| `@i18n/i18n` | useLang | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: `--mito-menu`, `--mito-gold-line`, `--mito-gold`, `--mito-text-body`, `--font-body`, `--mito-on-gold`, `--mito-hairline-soft`, `--mito-text-mid`, `--mito-gold-soft`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
fixed bottom-4 left-1/2 z-[60] w-[calc(100%-2rem)] max-w-[560px] -translate-x-1/2 rounded-2xl p-6
text-[0.72rem] uppercase tracking-[0.22em]
mt-3 text-[0.95rem] leading-relaxed
mt-5 flex flex-wrap items-center gap-3
focus-ring rounded-full px-6 py-2.5 text-[0.74rem] uppercase tracking-[0.18em]
focus-ring ms-auto text-[0.74rem] underline
```
