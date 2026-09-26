# TechExplainer: индивидуальная инструкция

Аудит исходников: 2026-09-16. Факты ниже относятся к существующим версиям; требования
редактора — проектируемая интеграция, пока не реализованная. Прочитать
[общие требования](../GUIDELINES.md) и [контракт редактора](../EDITING_CONTRACT.md).

## Назначение и рабочая модель

Описание технологии по линии продукта с тремя шагами.

Обязательный line:LineId. groupFor: peeling→face, biospicules/hair/devices сохраняются, прочее→face. k создаёт tech.<group>.<suffix>; lead и три шага. Grid1 → sm3, container1100px, heading clamp(2rem,4.4vw,3.1rem).

## Публичная точка входа и совместимость

Публичный импорт: `@components/TechExplainer`. Реестр: [index.ts](./index.ts).
Идентификатор: `TECH_EXPLAINER_COMPONENT_ID` = `TechExplainer`.
Версии: v1.

Изменяя текущую версию, сохранять props и поведение вызывающего кода. Для новой
версии создать vN, сохранить имена экспортов, зарегистрировать реализацию и словарь
в index.ts. Новые обязательные props требуют обновления публичного типа и всех
потребителей либо адаптера. Фабрику вызывать на уровне модуля. Не копировать
VersionControl в реализацию. Проверить прямой рендер и импорт через index.ts.

## Текст, источники и будущая выборка блоков

Группа+suffix задают источник; blockId step/1/title не использовать как глобальный source без group. Две линии face/peeling разделяют контент — показать scope изменения.

Буквальные ключи, найденные в реализации: нет; текст приходит из props, данных или динамически вычисляемых ключей.
Динамические ключи и поля данных не покрываются одним этим списком; см. рабочую модель.

Стабильный manifest должен хранить componentId + instanceId + semantic blockId,
источник поля и locale отдельно. Версия/индекс массива/текущий перевод не входят в
identity. Сохранить ноду в потоке, поднять её визуально или нарисовать portal overlay.
Не превращать все тексты в position:absolute. Значения input и вычисляемые числа
не становятся контентом автоматически. Подробнее — общий EDITING_CONTRACT.

## Риски, ограничения и сценарии проверки

Не создавать несуществующие tech ключи через cast. Проверить все groupFor ветви и 3 шага на каждом языке; новые LineId должны получить явную семантику. Числа01/02/03 вычисляются и не являются переводами.

Дополнительно проверить edit/view toggle, keyboard selection, reduced motion,
320/390/768/1024/1440px, длинные RU/HE строки, font fallback, сохранение draft при
смене версии, корректные labels/href и очистку listeners после unmount. Это критерии
приёмки новой версии, а не утверждение, что текущая реализация уже их прошла.

## Имеющиеся тесты и порядок запуска

- [TechExplainer.test.tsx](v1/TechExplainer.test.tsx) — см. параметризованные сценарии исходника

```sh
npm test -- src/app/components/TechExplainer/v1/TechExplainer.test.tsx
npm test -- src/app/i18n/dictionary.test.ts src/test/translationCoverage.test.ts
npm run build
```

Тесты переводов в jsdom не являются screenshot/layout/animation проверками.
Перед PR отдельно проверить браузерный preview со всеми используемыми props.

## Технический паспорт версий

### Фактический API: [TechExplainer.tsx](v1/TechExplainer.tsx)

```ts
function TechExplainer({ line }: { line: LineId })
```

Экспорты: `TechExplainer`.

Внутренние функции для проверки при изменении: `groupFor`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `motion/react` | motion | motion 12.23.24 |
| `@i18n/i18n` | useLang | внутренний модуль |
| `@data/products` | LineId | внутренний модуль |
| `./TechExplainer.dict` | TechExplainerKey | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: `--mito-ink`, `--mito-gold`, `--font-body`, `--mito-gold-edge`, `--mito-cream`, `--font-display`, `--mito-text-body`, `--mito-charcoal`, `--mito-hairline-faint`, `--mito-text-faint`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
px-6 py-20 lg:px-10 lg:py-28
mx-auto max-w-[1100px]
flex items-center gap-4
text-[0.7rem] uppercase tracking-[0.28em]
h-px w-10
mt-6 max-w-2xl text-[clamp(2rem,4.4vw,3.1rem)] leading-[1.08]
mt-6 max-w-2xl text-[1.05rem] leading-relaxed
mt-14 grid grid-cols-1 gap-6 sm:grid-cols-3
rounded-3xl p-8
block text-[1.4rem] leading-none
mt-5 text-[1.2rem]
mt-3 text-[0.92rem] leading-relaxed
```
