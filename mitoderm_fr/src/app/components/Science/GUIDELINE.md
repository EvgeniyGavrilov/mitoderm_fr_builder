# Science: индивидуальная инструкция

Аудит исходников: 2026-09-16. Факты ниже относятся к существующим версиям; требования
редактора — проектируемая интеграция, пока не реализованная. Прочитать
[общие требования](../GUIDELINES.md) и [контракт редактора](../EDITING_CONTRACT.md).

## Назначение и рабочая модель

Четыре технологических принципа с иконками.

Нет props. pillars связывает Atom/Microscope/Layers/ShieldCheck с science.pN.title/body. Container1200px; heading680px; grid1 → sm2 → lg4, gap-px, p9. Motion whileInView once.

## Публичная точка входа и совместимость

Публичный импорт: `@components/Science`. Реестр: [index.ts](./index.ts).
Идентификатор: `SCIENCE_COMPONENT_ID` = `Science`.
Версии: v1.

Изменяя текущую версию, сохранять props и поведение вызывающего кода. Для новой
версии создать vN, сохранить имена экспортов, зарегистрировать реализацию и словарь
в index.ts. Новые обязательные props требуют обновления публичного типа и всех
потребителей либо адаптера. Фабрику вызывать на уровне модуля. Не копировать
VersionControl в реализацию. Проверить прямой рендер и импорт через index.ts.

## Текст, источники и будущая выборка блоков

science.kicker/title и pillar/<stable key>/title/body; иконка/фон не text block. Название и абзац раздельны.

Буквальные ключи, найденные в реализации: `science.kicker`, `science.p1.body`, `science.p1.title`, `science.p2.body`, `science.p2.title`, `science.p3.body`, `science.p3.title`, `science.p4.body`, `science.p4.title`, `science.title`.
Динамические ключи и поля данных не покрываются одним этим списком; см. рабочую модель.

Стабильный manifest должен хранить componentId + instanceId + semantic blockId,
источник поля и locale отдельно. Версия/индекс массива/текущий перевод не входят в
identity. Сохранить ноду в потоке, поднять её визуально или нарисовать portal overlay.
Не превращать все тексты в position:absolute. Значения input и вычисляемые числа
не становятся контентом автоматически. Подробнее — общий EDITING_CONTRACT.

## Риски, ограничения и сценарии проверки

При редактировании длинного тела не фиксировать высоту карточки. Сохранить связанные title/body и последовательность, heading levels, контраст. Проверить все4 карточки EN/RU/HE на1/2/4 колонках, clipping и reduced motion.

Дополнительно проверить edit/view toggle, keyboard selection, reduced motion,
320/390/768/1024/1440px, длинные RU/HE строки, font fallback, сохранение draft при
смене версии, корректные labels/href и очистку listeners после unmount. Это критерии
приёмки новой версии, а не утверждение, что текущая реализация уже их прошла.

## Имеющиеся тесты и порядок запуска

- [Science.test.tsx](v1/Science.test.tsx): Science: all dictionary keys update EN → RU → HE → EN

```sh
npm test -- src/app/components/Science/v1/Science.test.tsx
npm test -- src/app/i18n/dictionary.test.ts src/test/translationCoverage.test.ts
npm run build
```

Тесты переводов в jsdom не являются screenshot/layout/animation проверками.
Перед PR отдельно проверить браузерный preview со всеми используемыми props.

## Технический паспорт версий

### Фактический API: [Science.tsx](v1/Science.tsx)

```ts
function Science()
```

Экспорты: `Science`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `motion/react` | motion | motion 12.23.24 |
| `lucide-react` | Atom, Microscope, Layers, ShieldCheck | 0.487.0 |
| `@i18n/i18n` | useLang | внутренний модуль |
| `./Science.dict` | ScienceKey | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: `--mito-black`, `--mito-halo-aura`, `--mito-gold`, `--mito-cream`, `--mito-gold-line`, `--mito-ink`, `--mito-gold-rim`, `--mito-gold-soft`, `--mito-text-faint`, `--font-body`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
scroll-mt-[76px] relative overflow-hidden py-28 lg:py-36
pointer-events-none absolute left-1/2 top-0 h-[520px] w-[820px] -translate-x-1/2 rounded-full blur-[160px]
relative mx-auto max-w-[1200px] px-6 lg:px-10
mx-auto max-w-[680px] text-center
text-[0.74rem] uppercase tracking-[0.3em]
mt-6 text-[clamp(2rem,4.6vw,3.4rem)] leading-[1.1]
mt-16 grid grid-cols-1 gap-px overflow-hidden rounded-2xl sm:grid-cols-2 lg:grid-cols-4
p-9
mb-6 flex h-12 w-12 items-center justify-center rounded-full
text-[1.25rem]
mt-3 text-[0.92rem] leading-relaxed
```
