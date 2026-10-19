# Pure React Key Editor

Компонент на React + TypeScript, адаптированный из исходного Angular-компонента с `contenteditable`.

**Runtime-зависимости: только `react` и `react-dom`.** Ключи, курсор, выделение, вставка, удаление и история реализованы собственным кодом на браузерных API. TypeScript, Vite и Playwright используются исключительно для разработки, сборки и тестирования.

## Быстрый запуск

Нужен Node.js 20.19+ или 22.12+.

```sh
npm ci
npm run dev
```

Для production-примера:

```sh
npm run build
npm run preview
```

`dist/` уже содержит собранный пример. Его нужно отдавать HTTP-сервером, а не открывать через `file://`.

## Подключение к React-приложению

Скопируйте **каталог `src/components/` целиком** в своё приложение. Если React уже установлен, дополнительные runtime-пакеты не нужны.

```tsx
import { useState } from 'react';
import { KeyEditor, type Suggestion } from './components';

const suggestions: Suggestion[] = [
  { id: 'agentName', label: 'Agent Name' },
  { id: 'companyName', label: 'Company Name' },
];

export function OpeningSentence() {
  const [value, setValue] = useState('Hi, my name is [agentName]!');
  return (
    <KeyEditor
      value={value}
      onChange={setValue}
      suggestions={suggestions}
      label="Opening Sentence"
      onBlur={() => console.log('touched')}
    />
  );
}
```

`value` — обычная строка с ключами `[agentName]` и переносами `\n`. Возвращайте значение `onChange` обратно в `value`, как у controlled input. Массив suggestions обновляйте иммутабельно.

### Props

| Prop | Тип | Назначение |
| --- | --- | --- |
| value | string | Текущее значение |
| onChange | (value: string) => void | Изменение пользователем |
| suggestions | readonly { id: string; label: string }[] | Ключи и подписи |
| onBlur | () => void | Фокус ушёл за пределы всего компонента |
| disabled | boolean | Отключение ввода и кнопок |
| label | string | Доступное имя поля |
| placeholder | string | Подсказка в пустом поле |
| className | string | Дополнительный класс контейнера |
| id | string | ID поля; по умолчанию создаётся через useId |

`ref: React.Ref<KeyEditorHandle>` предоставляет `focus()`, `getValue()` и `insertKey(id): boolean`. Неизвестный ключ или disabled дают `false` без изменений.

## Что перенесено из исходного решения

- Редактируемый `div`.
- Подсветка известных `[key]`.
- Ключи как `span contenteditable="false"`.
- Кнопки подготовленных вставок.
- Сохранение позиции курсора через Selection/Range.
- Сериализация чипов обратно в исходные ключи.

Для React API, lifecycle и обработчики оформлены через hooks и refs. Вместо Angular-компонентов и ViewContainerRef чипы создаются внутри изолированной DOM-области редактора. React управляет оболочкой, атрибутами, кнопками и props.

Дочерними узлами `contenteditable` управляет DOM-адаптер. Это намеренно: React reconciliation и браузерное редактирование не должны одновременно изменять одни и те же узлы. `innerHTML` и `dangerouslySetInnerHTML` не используются; текст и подписи записываются через Text/textContent.

## Файлы компонента

- `KeyEditor.tsx`: JSX, props, доступность, кнопки, ref API.
- `useKeyEditor.ts`: hooks, обработка событий, controlled value, собственная история Undo/Redo.
- `dom.ts`: создание чипов, чтение текста, перевод позиции DOM в текстовые offsets и обратно.
- `model.ts`: распознавание ключей, замена выделения, атомарное удаление, проверка suggestions.
- `KeyEditor.css`: оформление.
- `index.ts`: экспорты.

## Поведение

- Известные полные ключи распознаются при вводе, вставке и загрузке значения.
- Неизвестные, незавершённые ключи и лишние скобки сохраняются буквально.
- Backspace/Delete удаляют ключ целиком; выделение, затрагивающее ключ, расширяется на весь ключ.
- Enter и Shift+Enter вставляют `\n`. Пробелы, табы и пустые строки сохраняются; CRLF/CR нормализуются.
- Кнопка заменяет выделение или вставляет ключ на текущей/сохранённой позиции. Работает мышью, Enter и Space.
- Copy/Cut возвращают `[key]`, а не отображаемую подпись. Paste и внешний drop принимают plain text; HTML остаётся буквальным текстом.
- Пустой буфер или буфер только с изображением не удаляет выделенный текст.
- Внутреннее перетаскивание отключено, чтобы браузер не переносил HTML-узлы мимо логики компонента. Выделение, копирование и вставка доступны.
- Ctrl/Cmd+Z — Undo; Ctrl/Cmd+Shift+Z и Ctrl+Y — Redo. История ограничена 200 снимками; соседний набор текста группируется.
- Внешняя замена value сбрасывает историю для новой записи. Возврат значения из onChange сохраняет курсор и историю.
- Изменение label обновляет подпись чипа; удаление ID из suggestions превращает чип в буквальный `[key]`.
- Во время IME-композиции DOM не перестраивается; ключ распознаётся после её завершения.
- Emoji и комбинируемые символы при Backspace/Delete удаляются по графемам через Intl.Segmenter.
- ID должны быть непустыми, уникальными и не содержать скобки или переносы строки.

Компонент предназначен для plain text с ключами. Rich text, вложения и форматирование не входят в его API. Он использует современные браузерные Selection/Range, beforeinput и Intl.Segmenter.

Цвет ключей можно менять CSS-переменной `--key-color` на `.key-editor`.

Для Next.js импортируйте компонент из клиентской границы с `'use client'`.

## Тесты

```sh
npm ci
npm test
```

Playwright запускает установленные Google Chrome и Microsoft Edge. При необходимости:

```sh
npx playwright install chrome msedge
```

Один браузер или интерактивный режим:

```sh
npm test -- --project=chromium
npm test -- --project=edge
npm run test:ui
```

Проверка собранного приложения:

```sh
npm run build
node scripts/verify-preview.mjs
```

Отчёт — `TEST-REPORT.md`, HTML-отчёт полного прогона — `test-report.html`, изображения — `preview.png` и `preview-mobile.png`.

Chrome и Edge проверены автоматически. Firefox, Safari и реальные мобильные клавиатуры этим прогоном не покрыты. Проверка мобильной ширины относится к layout в desktop Chromium.
