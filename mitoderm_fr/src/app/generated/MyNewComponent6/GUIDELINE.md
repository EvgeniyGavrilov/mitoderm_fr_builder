# Benefits — Преимущества, v1

Пять карточек с локальными изображениями продукта и текстом-заглушкой: RU «рыба»,
EN Placeholder text, HE טקסט לדוגמה. Названия тем — декоративные, без клинических обещаний.
Изначально пустая v1 заполнена по запросу; новых версий не добавлено.

Публичные экспорты Component, COMPONENT_ID, getDictionary, getVersions.
Props отсутствуют (Record<string, never>), callbacks/ref/state/effects нет.
ID из identity.json постоянный. Home/components-list.json: существующий блок между
trust и cta, label «Преимущества». Реестр и словарь подключаются автоматически.
Preview: /, обычный режим и dev:versions, без fixture props.

Стиль CTA v2 / Footer v4: контейнер 1300px, Cormorant Garamond/Jost, тёмная
поверхность, золотые границы, золотое/бирюзовое свечение и орбиты.
Одна колонка на mobile; две от 640px; от 1024px три сверху и две широкие снизу.
Декоративный aria-hidden слой обрезается независимо от текста; pointer-events:none.
CSS ограничен mito-benefits-v1. Анимации только transform, отключаются при
prefers-reduced-motion, приостанавливаются при focus-within. RTL — логические inset.
Изображения из src/imports, object-fit:contain, lazy, размеры и переводимый alt.
Новых зависимостей нет. Все 12 видимых текстовых полей — EditableText.

Content map: namespace component_f6ead4e15cc0cf64a354e57538800809;
blockId kicker, title; care/renewal/balance/precision/ritual + title/description.
Каждый blockId связан с одноимённым словарным ключом, EN/RU/HE; ID карточек стабильны.
Предыдущая v1 не имела текстовых полей: миграция добавляет 12 ключей без удаления.
Полноценное сохранение редакторного контента ещё не реализовано.

База: mitoderm_fr, commit 9dd2ea5c740e710bf8753222fe2b368e468d0ca1.
Область: дизайн/контент существующей пустой v1; публичный API сохранён.

Проверки: Component.test.tsx — публичный рендер EN/RU/HE, пять карточек/изображений,
описания RU, регистрация и выделение отдельных текстовых блоков.
Также dictionary.test.ts, editableTranslationKeys.test.tsx, npm run build.
Браузерная приёмка: 320/390/768/1024/1440px, HE RTL, reduced motion,
Ctrl+E и выделение, отсутствие горизонтального overflow. Unit не доказывает layout.


Shared lighting: the active CTA v2, Footer v4 and Benefits v1 use the single Root layer in src/app/SharedLighting.css. Keep their section backgrounds transparent. Do not recreate local glows/orbits; other versions may retain opaque backgrounds. The layer is non-interactive and honors reduced motion.


Файлы версии: Component.tsx, Component.css, Component.dict.ts, Component.test.tsx.
Публичная реализация экспортируется как Component. Общие правила: ../GUIDELINE.md.
