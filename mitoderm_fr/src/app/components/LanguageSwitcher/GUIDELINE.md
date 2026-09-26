# LanguageSwitcher: индивидуальная инструкция

Аудит исходников: 2026-09-16. Факты ниже относятся к существующим версиям; требования
редактора — проектируемая интеграция, пока не реализованная. Прочитать
[общие требования](../GUIDELINES.md) и [контракт редактора](../EDITING_CONTRACT.md).

## Назначение и рабочая модель

Выбор EN/RU/HE из LANGS.

Нет props. open управляет dropdown; ref и document mousedown закрывают по клику снаружи. useLang.setLang меняет язык/dir и persistence. Trigger показывает short code, список native buttons с check выбранного. Dropdown absolute end-0 min-width150px.

## Публичная точка входа и совместимость

Публичный импорт: `@components/LanguageSwitcher`. Реестр: [index.ts](./index.ts).
Идентификатор: `LANGUAGE_SWITCHER_COMPONENT_ID` = `LanguageSwitcher`.
Версии: v1 (по умолчанию), v2 (анимированная градиентная рамка).

v2 сохраняет контракт без props и выбор EN/RU/HE. Рамка задана двумя слоями
background: непрозрачная заливка padding-box и движущийся градиент border-box.
Анимация не меняет размеры и transform кнопки, поэтому совместима с выделением
EditableText. Стили из v2/LanguageSwitcher.css ограничены классом этой версии.
При prefers-reduced-motion: reduce градиент остаётся статичным.
Выберите v2 через Ctrl+E в dev:versions; выбор сохраняет общая система версий.

Изменяя текущую версию, сохранять props и поведение вызывающего кода. Для новой
версии создать vN, сохранить имена экспортов, зарегистрировать реализацию и словарь
в index.ts. Новые обязательные props требуют обновления публичного типа и всех
потребителей либо адаптера. Фабрику вызывать на уровне модуля. Не копировать
VersionControl в реализацию. Проверить прямой рендер и импорт через index.ts.

## Текст, источники и будущая выборка блоков

Названия языков и их коды — системные данные LANGS, не произвольный пользовательский copy. Accessible label Change language пока фиксированный английский: отдельное поле локализации в будущем.

Буквальные ключи, найденные в реализации: нет; текст приходит из props, данных или динамически вычисляемых ключей.
Динамические ключи и поля данных не покрываются одним этим списком; см. рабочую модель.

Стабильный manifest должен хранить componentId + instanceId + semantic blockId,
источник поля и locale отдельно. Версия/индекс массива/текущий перевод не входят в
identity. Сохранить ноду в потоке, поднять её визуально или нарисовать portal overlay.
Не превращать все тексты в position:absolute. Значения input и вычисляемые числа
не становятся контентом автоматически. Подробнее — общий EDITING_CONTRACT.

## Риски, ограничения и сценарии проверки

Сейчас нет полноценной menu/listbox keyboard-модели и Escape-обработки в исходнике. Не заявлять её наличие. Новая версия должна явно выбрать семантику обычных кнопок или ARIA menu с соответствующим keyboard. Сохранить смену dir и закрытие, измерять overlay после открытия.

Дополнительно проверить edit/view toggle, keyboard selection, reduced motion,
320/390/768/1024/1440px, длинные RU/HE строки, font fallback, сохранение draft при
смене версии, корректные labels/href и очистку listeners после unmount. Это критерии
приёмки новой версии, а не утверждение, что текущая реализация уже их прошла.

## Имеющиеся тесты и порядок запуска

- [LanguageSwitcher.test.tsx](v1/LanguageSwitcher.test.tsx): LanguageSwitcher: selects each language, updates its label, closes the menu and saves the choice

```sh
npm test -- src/app/components/LanguageSwitcher/v1/LanguageSwitcher.test.tsx
npm test -- src/app/i18n/dictionary.test.ts src/test/translationCoverage.test.ts
npm run build
```

Тесты переводов в jsdom не являются screenshot/layout/animation проверками.
Перед PR отдельно проверить браузерный preview со всеми используемыми props.

## Технический паспорт версий

### Фактический API: [LanguageSwitcher.tsx](v1/LanguageSwitcher.tsx)

```ts
function LanguageSwitcher()
```

Экспорты: `LanguageSwitcher`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `react` | useState, useRef, useEffect | 18.3.1 |
| `lucide-react` | Globe, Check | 0.487.0 |
| `@i18n/i18n` | useLang, LANGS | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: `--mito-gold-rim`, `--mito-gold-soft`, `--mito-menu`, `--mito-hairline`, `--mito-text-body`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
relative
focus-ring inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[0.74rem] uppercase tracking-[0.16em] transition-colors
absolute end-0 mt-2 min-w-[150px] overflow-hidden rounded-xl py-1
flex w-full items-center justify-between px-4 py-2.5 text-[0.85rem] transition-colors hover:bg-white/5
```
