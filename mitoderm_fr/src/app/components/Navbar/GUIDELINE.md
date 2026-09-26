# Navbar: индивидуальная инструкция

Аудит исходников: 2026-09-16. Факты ниже относятся к существующим версиям; требования
редактора — проектируемая интеграция, пока не реализованная. Прочитать
[общие требования](../GUIDELINES.md) и [контракт редактора](../EDITING_CONTRACT.md).

## Назначение и рабочая модель

Фиксированная навигация, mobile menu и переключатель языка.

Нет props. scrolled меняет фон/стили по scroll, open раскрывает mobile меню. Navbar fixed z50, внутренняя высота76px, max1400px. Desktop links и CTA видимы на lg; ниже — hamburger и LanguageSwitcher. Router location участвует в поведении меню.

## Публичная точка входа и совместимость

Публичный импорт: `@components/Navbar`. Реестр: [index.ts](./index.ts).
Идентификатор: `NAVBAR_COMPONENT_ID` = `Navbar`.
Версии: v1.

Изменяя текущую версию, сохранять props и поведение вызывающего кода. Для новой
версии создать vN, сохранить имена экспортов, зарегистрировать реализацию и словарь
в index.ts. Новые обязательные props требуют обновления публичного типа и всех
потребителей либо адаптера. Фабрику вызывать на уровне модуля. Не копировать
VersionControl в реализацию. Проверить прямой рендер и импорт через index.ts.

## Текст, источники и будущая выборка блоков

nav.* labels; href остаётся отдельным полем. Logo и LanguageSwitcher делегированы. В select режиме клик на редактируемую подпись не должен выполнять Link или закрывать меню, view режим восстанавливает навигацию.

Буквальные ключи, найденные в реализации: `nav.collection`, `nav.events`, `nav.journal`, `nav.partner`, `nav.specialists`.
Динамические ключи и поля данных не покрываются одним этим списком; см. рабочую модель.

Стабильный manifest должен хранить componentId + instanceId + semantic blockId,
источник поля и locale отдельно. Версия/индекс массива/текущий перевод не входят в
identity. Сохранить ноду в потоке, поднять её визуально или нарисовать portal overlay.
Не превращать все тексты в position:absolute. Значения input и вычисляемые числа
не становятся контентом автоматически. Подробнее — общий EDITING_CONTRACT.

## Риски, ограничения и сценарии проверки

Сохранить якоря /#collection и /#contact, закрытие меню из текущих обработчиков и cleanup scroll. Проверить scroll top/away, каждую ссылку, mobile open/closed, route change и RTL. Изменение высоты требует согласовать scroll-mt всех секций.

Дополнительно проверить edit/view toggle, keyboard selection, reduced motion,
320/390/768/1024/1440px, длинные RU/HE строки, font fallback, сохранение draft при
смене версии, корректные labels/href и очистку listeners после unmount. Это критерии
приёмки новой версии, а не утверждение, что текущая реализация уже их прошла.

## Имеющиеся тесты и порядок запуска

- [Navbar.test.tsx](v1/Navbar.test.tsx): Navbar: translates all desktop links; Navbar: translates every link while the mobile menu stays open

```sh
npm test -- src/app/components/Navbar/v1/Navbar.test.tsx
npm test -- src/app/i18n/dictionary.test.ts src/test/translationCoverage.test.ts
npm run build
```

Тесты переводов в jsdom не являются screenshot/layout/animation проверками.
Перед PR отдельно проверить браузерный preview со всеми используемыми props.

## Технический паспорт версий

### Фактический API: [Navbar.tsx](v1/Navbar.tsx)

```ts
function Navbar()
```

Экспорты: `Navbar`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `react` | useEffect, useState | 18.3.1 |
| `lucide-react` | Menu, X | 0.487.0 |
| `react-router` | Link, useLocation | 7.13.0 |
| `@components/Logo` | Logo | внутренний модуль |
| `@components/LanguageSwitcher` | LanguageSwitcher | внутренний модуль |
| `@i18n/i18n` | useLang | внутренний модуль |
| `./Navbar.dict` | NavbarKey | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: `--mito-bar`, `--mito-hairline`, `--mito-cream`, `--mito-drawer`, `--mito-text-soft`, `--mito-gold`, `--mito-on-gold`, `--font-body`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
fixed top-0 left-0 right-0 z-50 transition-all duration-500
mx-auto max-w-[1400px] px-6 lg:px-10
flex h-[76px] items-center justify-between
focus-ring flex items-center
hidden items-center gap-8 lg:flex
nav-link text-[0.82rem] tracking-[0.18em] uppercase focus-ring
hidden items-center gap-4 lg:flex
btn-outline-gold inline-flex items-center rounded-full px-6 py-2.5 text-[0.78rem] tracking-[0.18em] uppercase focus-ring
flex items-center gap-3 lg:hidden
focus-ring
lg:hidden
flex flex-col px-6 py-6
py-3 text-[0.95rem] tracking-[0.14em] uppercase
focus-ring mt-4 inline-flex items-center justify-center rounded-full px-6 py-3 text-[0.8rem] tracking-[0.18em] uppercase
```
