# Trust: индивидуальная инструкция

Аудит исходников: 2026-09-16. Факты ниже относятся к существующим версиям; требования
редактора — проектируемая интеграция, пока не реализованная. Прочитать
[общие требования](../GUIDELINES.md) и [контракт редактора](../EDITING_CONTRACT.md).

## Назначение и рабочая модель

Результаты, отзывы специалистов и сертификаты.

Нет props. Композиция BeforeAfter, локальных testimonials/certs и specialists. Контейнер1300px; testimonials1 → md3, сертификаты2 → lg4; Motion. Изображения через ImageWithFallback.

## Публичная точка входа и совместимость

Публичный импорт: `@components/Trust`. Реестр: [index.ts](./index.ts).
Идентификатор: `TRUST_COMPONENT_ID` = `Trust`.
Версии: v1.

Изменяя текущую версию, сохранять props и поведение вызывающего кода. Для новой
версии создать vN, сохранить имена экспортов, зарегистрировать реализацию и словарь
в index.ts. Новые обязательные props требуют обновления публичного типа и всех
потребителей либо адаптера. Фабрику вызывать на уровне модуля. Не копировать
VersionControl в реализацию. Проверить прямой рендер и импорт через index.ts.

## Текст, источники и будущая выборка блоков

trust.* headings/body/disclaimer; testimonial/<id>/quote и author binding к specialists; cert/<id>/label. Данные фактических отзывов не менять как декоративный filler.

Буквальные ключи, найденные в реализации: `trust.certs.title`, `trust.disclaimer`, `trust.kicker`, `trust.results.body`, `trust.results.title`, `trust.testimonials.title`, `trust.title`.
Динамические ключи и поля данных не покрываются одним этим списком; см. рабочую модель.

Стабильный manifest должен хранить componentId + instanceId + semantic blockId,
источник поля и locale отдельно. Версия/индекс массива/текущий перевод не входят в
identity. Сохранить ноду в потоке, поднять её визуально или нарисовать portal overlay.
Не превращать все тексты в position:absolute. Значения input и вычисляемые числа
не становятся контентом автоматически. Подробнее — общий EDITING_CONTRACT.

## Риски, ограничения и сценарии проверки

Локальная L существует и не валидирует как общая. BeforeAfter владеет собственными блоками, не дублировать их в manifest Trust. Проверить сопоставление специалистов, фото/alt, перенос цитат, отсутствие записи/фото и сохранение оговорки о результате.

Дополнительно проверить edit/view toggle, keyboard selection, reduced motion,
320/390/768/1024/1440px, длинные RU/HE строки, font fallback, сохранение draft при
смене версии, корректные labels/href и очистку listeners после unmount. Это критерии
приёмки новой версии, а не утверждение, что текущая реализация уже их прошла.

## Имеющиеся тесты и порядок запуска

- [Trust.test.tsx](v1/Trust.test.tsx): Trust: all dictionary keys update EN → RU → HE → EN

```sh
npm test -- src/app/components/Trust/v1/Trust.test.tsx
npm test -- src/app/i18n/dictionary.test.ts src/test/translationCoverage.test.ts
npm run build
```

Тесты переводов в jsdom не являются screenshot/layout/animation проверками.
Перед PR отдельно проверить браузерный preview со всеми используемыми props.

## Технический паспорт версий

### Фактический API: [Trust.tsx](v1/Trust.tsx)

```ts
function Trust()
```

Экспорты: `Trust`.

Внутренние функции для проверки при изменении: `L`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `motion/react` | motion | motion 12.23.24 |
| `lucide-react` | Quote, ShieldCheck, FlaskConical, Sparkles, Award | 0.487.0 |
| `@components/ImageWithFallback` | ImageWithFallback | внутренний модуль |
| `@components/BeforeAfter` | BeforeAfter | внутренний модуль |
| `@i18n/i18n` | useLang, Localized | внутренний модуль |
| `@data/specialists` | specialists | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: `--mito-black`, `--mito-gold`, `--mito-cream`, `--mito-text-muted`, `--font-body`, `--mito-text-dim`, `--mito-charcoal`, `--mito-gold-wash`, `--mito-text-soft`, `--font-display`, `--mito-gold-soft`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
py-28 lg:py-36
mx-auto max-w-[1300px] px-6 lg:px-10
mx-auto max-w-[680px] text-center
text-[0.74rem] uppercase tracking-[0.3em]
mt-6 text-[clamp(2rem,4.6vw,3.4rem)] leading-[1.1]
mt-16
mx-auto mb-10 max-w-[680px] text-center
text-[1.6rem]
mx-auto mt-4 max-w-xl text-[1rem] leading-relaxed
mt-5 text-center text-[0.76rem]
mb-8 mt-24 text-center text-[1.6rem]
grid grid-cols-1 gap-6 md:grid-cols-3
flex flex-col rounded-2xl p-8
mt-4 flex-1 text-[1.02rem] leading-relaxed
mt-6 flex items-center gap-3
h-11 w-11 rounded-full object-cover
text-[0.95rem]
text-[0.78rem]
grid grid-cols-2 gap-4 lg:grid-cols-4
flex flex-col items-center gap-3 rounded-2xl px-6 py-8 text-center
text-[0.9rem]
```
