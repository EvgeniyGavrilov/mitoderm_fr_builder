# Logo: индивидуальная инструкция

Аудит исходников: 2026-09-16. Факты ниже относятся к существующим версиям; требования
редактора — проектируемая интеграция, пока не реализованная. Прочитать
[общие требования](../GUIDELINES.md) и [контракт редактора](../EDITING_CONTRACT.md).

## Назначение и рабочая модель

Официальный логотип из PNG с прозрачными полями.

Props height?:number (52 по умолчанию), className?:string. BOX x=.02,y=.31,w=.96,h=.34 задаёт окно в исходном квадратном изображении. canvas=height/BOX.h; размер рамки height × canvas*BOX.w. Внешний span role=img содержит accessible name; img декоративный alt="".

## Публичная точка входа и совместимость

Публичный импорт: `@components/Logo`. Реестр: [index.ts](./index.ts).
Идентификатор: `LOGO_COMPONENT_ID` = `Logo`.
Версии: v1.

Изменяя текущую версию, сохранять props и поведение вызывающего кода. Для новой
версии создать vN, сохранить имена экспортов, зарегистрировать реализацию и словарь
в index.ts. Новые обязательные props требуют обновления публичного типа и всех
потребителей либо адаптера. Фабрику вызывать на уровне модуля. Не копировать
VersionControl в реализацию. Проверить прямой рендер и импорт через index.ts.

## Текст, источники и будущая выборка блоков

Не редактировать надпись, запечённую в PNG, как DOM-текст. Asset и accessible name — поля медиа-инспектора. Окно crop сохранять отдельно от overlay редактора.

Буквальные ключи, найденные в реализации: нет; текст приходит из props, данных или динамически вычисляемых ключей.
Динамические ключи и поля данных не покрываются одним этим списком; см. рабочую модель.

Стабильный manifest должен хранить componentId + instanceId + semantic blockId,
источник поля и locale отдельно. Версия/индекс массива/текущий перевод не входят в
identity. Сохранить ноду в потоке, поднять её визуально или нарисовать portal overlay.
Не превращать все тексты в position:absolute. Значения input и вычисляемые числа
не становятся контентом автоматически. Подробнее — общий EDITING_CONTRACT.

## Риски, ограничения и сценарии проверки

Не заменять произвольным object-fit: пропорции crop критичны для знака и tagline. Проверить несколько height, clip и className. Часто вложен в Link Navbar: version selector/редакторный div внутри ссылки недопустимы.

Дополнительно проверить edit/view toggle, keyboard selection, reduced motion,
320/390/768/1024/1440px, длинные RU/HE строки, font fallback, сохранение draft при
смене версии, корректные labels/href и очистку listeners после unmount. Это критерии
приёмки новой версии, а не утверждение, что текущая реализация уже их прошла.

## Имеющиеся тесты и порядок запуска

- [Logo.test.tsx](v1/Logo.test.tsx): Logo: keeps the brand image mounted when language changes (no dictionary keys)

```sh
npm test -- src/app/components/Logo/v1/Logo.test.tsx
npm test -- src/app/i18n/dictionary.test.ts src/test/translationCoverage.test.ts
npm run build
```

Тесты переводов в jsdom не являются screenshot/layout/animation проверками.
Перед PR отдельно проверить браузерный preview со всеми используемыми props.

## Технический паспорт версий

### Фактический API: [Logo.tsx](v1/Logo.tsx)

```ts
type LogoProps = {
  /** Rendered height of the lockup itself, in pixels. */
  height?: number;
  className?: string;
};
```

```ts
function Logo({ height = 52, className = "" }: LogoProps)
```

Экспорты: `Logo`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `@imports/Logo_white_copy_3-1.png` | logo | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: нет; возможны наследуемые токены/utility classes.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
absolute
```
