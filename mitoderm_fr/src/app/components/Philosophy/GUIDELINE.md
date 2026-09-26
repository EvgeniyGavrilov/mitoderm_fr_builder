# Philosophy: индивидуальная инструкция

Аудит исходников: 2026-09-16. Факты ниже относятся к существующим версиям; требования
редактора — проектируемая интеграция, пока не реализованная. Прочитать
[общие требования](../GUIDELINES.md) и [контракт редактора](../EDITING_CONTRACT.md).

## Назначение и рабочая модель

Светлая секция философии бренда с цитатой и тремя показателями.

Нет props. stats=[12,100%,1] связаны с philo.stat.*; это фиксированные значения, не вычисление products.length. Paper background, container1100px, quote max920px clamp(1.9rem,4.4vw,3.4rem), line-height1.18. Grid1 → sm3 с gap-px. Motion whileInView once.

## Публичная точка входа и совместимость

Публичный импорт: `@components/Philosophy`. Реестр: [index.ts](./index.ts).
Идентификатор: `PHILOSOPHY_COMPONENT_ID` = `Philosophy`.
Версии: v1.

Изменяя текущую версию, сохранять props и поведение вызывающего кода. Для новой
версии создать vN, сохранить имена экспортов, зарегистрировать реализацию и словарь
в index.ts. Новые обязательные props требуют обновления публичного типа и всех
потребителей либо адаптера. Фабрику вызывать на уровне модуля. Не копировать
VersionControl в реализацию. Проверить прямой рендер и импорт через index.ts.

## Текст, источники и будущая выборка блоков

philo.kicker/quote и labels stats; значения — отдельные структурированные поля будущей схемы. При подъёме цитаты не перезаписывать motion transform; для overflow-hidden и grid separators использовать overlay.

Буквальные ключи, найденные в реализации: `philo.kicker`, `philo.quote`, `philo.stat.ecosystem`, `philo.stat.grade`, `philo.stat.products`.
Динамические ключи и поля данных не покрываются одним этим списком; см. рабочую модель.

Стабильный manifest должен хранить componentId + instanceId + semantic blockId,
источник поля и locale отдельно. Версия/индекс массива/текущий перевод не входят в
identity. Сохранить ноду в потоке, поднять её визуально или нарисовать portal overlay.
Не превращать все тексты в position:absolute. Значения input и вычисляемые числа
не становятся контентом автоматически. Подробнее — общий EDITING_CONTRACT.

## Риски, ограничения и сценарии проверки

Сохранять paper/ink contrast и 112→160px vertical padding. Шрифт заголовка наследуется от global h2. Проверить Google Fonts fallback, RU длинную цитату, HE, наблюдение viewport. Не менять число12 автоматически без продуктового решения.

Дополнительно проверить edit/view toggle, keyboard selection, reduced motion,
320/390/768/1024/1440px, длинные RU/HE строки, font fallback, сохранение draft при
смене версии, корректные labels/href и очистку listeners после unmount. Это критерии
приёмки новой версии, а не утверждение, что текущая реализация уже их прошла.

## Имеющиеся тесты и порядок запуска

- [Philosophy.test.tsx](v1/Philosophy.test.tsx): Philosophy: all dictionary keys update EN → RU → HE → EN

```sh
npm test -- src/app/components/Philosophy/v1/Philosophy.test.tsx
npm test -- src/app/i18n/dictionary.test.ts src/test/translationCoverage.test.ts
npm run build
```

Тесты переводов в jsdom не являются screenshot/layout/animation проверками.
Перед PR отдельно проверить браузерный preview со всеми используемыми props.

## Технический паспорт версий

### Фактический API: [Philosophy.tsx](v1/Philosophy.tsx)

```ts
function Philosophy()
```

Экспорты: `Philosophy`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `motion/react` | motion | motion 12.23.24 |
| `@i18n/i18n` | useLang | внутренний модуль |
| `./Philosophy.dict` | PhilosophyKey | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: `--mito-paper`, `--mito-gold-deep`, `--mito-ink`, `--mito-ink-wash`, `--font-display`, `--mito-on-paper-muted`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
scroll-mt-[76px] relative overflow-hidden py-28 lg:py-40
mx-auto max-w-[1100px] px-6 text-center lg:px-10
text-[0.74rem] uppercase tracking-[0.3em]
mx-auto mt-8 max-w-[920px] text-[clamp(1.9rem,4.4vw,3.4rem)] leading-[1.18]
mt-16 grid grid-cols-1 gap-px overflow-hidden rounded-2xl sm:grid-cols-3
px-8 py-12
text-[3rem] leading-none
mt-3 text-[0.78rem] uppercase tracking-[0.22em]
```
