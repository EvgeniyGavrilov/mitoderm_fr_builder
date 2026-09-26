# PageHeader: индивидуальная инструкция

Аудит исходников: 2026-09-16. Факты ниже относятся к существующим версиям; требования
редактора — проектируемая интеграция, пока не реализованная. Прочитать
[общие требования](../GUIDELINES.md) и [контракт редактора](../EDITING_CONTRACT.md).

## Назначение и рабочая модель

Общий заголовок страниц с уже переведёнными строками.

Обязательные kicker:string, title:string, intro:string. Собственного словаря нет; Motion mount-анимации. Контейнер1100px, title max860px clamp(2.4rem,5.5vw,4.4rem); top padding160px → lg192px под fixed Navbar. h1 семантически важен.

## Публичная точка входа и совместимость

Публичный импорт: `@components/PageHeader`. Реестр: [index.ts](./index.ts).
Идентификатор: `PAGE_HEADER_COMPONENT_ID` = `PageHeader`.
Версии: v1.

Изменяя текущую версию, сохранять props и поведение вызывающего кода. Для новой
версии создать vN, сохранить имена экспортов, зарегистрировать реализацию и словарь
в index.ts. Новые обязательные props требуют обновления публичного типа и всех
потребителей либо адаптера. Фабрику вызывать на уровне модуля. Не копировать
VersionControl в реализацию. Проверить прямой рендер и импорт через index.ts.

## Текст, источники и будущая выборка блоков

Bindings для kicker/title/intro должны прийти от владельца страницы: по строке нельзя восстановить исходный key. Добавлять optional metadata/context-реестр без разрушения существующих обязательных props.

Буквальные ключи, найденные в реализации: нет; текст приходит из props, данных или динамически вычисляемых ключей.
Динамические ключи и поля данных не покрываются одним этим списком; см. рабочую модель.

Стабильный manifest должен хранить componentId + instanceId + semantic blockId,
источник поля и locale отдельно. Версия/индекс массива/текущий перевод не входят в
identity. Сохранить ноду в потоке, поднять её визуально или нарисовать portal overlay.
Не превращать все тексты в position:absolute. Значения input и вычисляемые числа
не становятся контентом автоматически. Подробнее — общий EDITING_CONTRACT.

## Риски, ограничения и сценарии проверки

Нельзя заменить title на обязательный объект без адаптера всех страниц. Не объединять три поля в одно HTML. Проверить длинный h1, один основной h1 страницы, RTL, начальную opacity и edit mode. Изменение props должно обновлять текст без remount.

Дополнительно проверить edit/view toggle, keyboard selection, reduced motion,
320/390/768/1024/1440px, длинные RU/HE строки, font fallback, сохранение draft при
смене версии, корректные labels/href и очистку listeners после unmount. Это критерии
приёмки новой версии, а не утверждение, что текущая реализация уже их прошла.

## Имеющиеся тесты и порядок запуска

- [PageHeader.test.tsx](v1/PageHeader.test.tsx): PageHeader: updates every translated prop in the same mounted component

```sh
npm test -- src/app/components/PageHeader/v1/PageHeader.test.tsx
npm test -- src/app/i18n/dictionary.test.ts src/test/translationCoverage.test.ts
npm run build
```

Тесты переводов в jsdom не являются screenshot/layout/animation проверками.
Перед PR отдельно проверить браузерный preview со всеми используемыми props.

## Технический паспорт версий

### Фактический API: [PageHeader.tsx](v1/PageHeader.tsx)

```ts
function PageHeader({
  kicker,
  title,
  intro,
}: {
  kicker: string;
  title: string;
  intro: string;
})
```

Экспорты: `PageHeader`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `motion/react` | motion | motion 12.23.24 |

CSS-переменные, непосредственно использованные здесь: `--mito-black`, `--mito-halo-gold`, `--mito-halo-orchid`, `--mito-gold`, `--mito-cream`, `--mito-text-low`, `--font-body`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
relative overflow-hidden pt-40 pb-20 lg:pt-48 lg:pb-28
pointer-events-none absolute -right-32 top-10 h-[460px] w-[460px] rounded-full blur-[140px]
pointer-events-none absolute -left-32 top-40 h-[360px] w-[360px] rounded-full blur-[140px]
relative mx-auto max-w-[1100px] px-6 lg:px-10
text-[0.74rem] uppercase tracking-[0.3em]
mt-6 max-w-[860px] text-[clamp(2.4rem,5.5vw,4.4rem)] leading-[1.05]
mt-7 max-w-xl text-[1.08rem] leading-relaxed
```
