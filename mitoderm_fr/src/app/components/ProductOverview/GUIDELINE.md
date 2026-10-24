# ProductOverview

## Назначение и контракт

Изолированный первый экран товара: галерея, название, линия, badge, тип применения,
описание, ссылки назад и на консультацию. `product: Product` обязателен;
`line?: ProductLine` необязателен. Данные получает от владельца, не загружает сама.

React управляет выбранным снимком. React Router Link сохраняет навигацию,
Motion — исходную анимацию появления, lucide-react — ArrowLeft.
HyphenText используется через публичную обёртку для названия товара.

## Поведение
`images` имеет приоритет над `image`; пустой images означает отсутствие галереи.
Для отсутствующих изображений показывается собственный текст comingSoon.
При нескольких снимках доступны кнопки с aria-label и активной рамкой.
При смене product.id выбранный снимок сбрасывается на первый.
Alt включает название и локализованный subtitle. Отсутствующие line/badge скрываются.
Ссылки ведут на `/#collection` и `/#contact`; секция не выбирает URL товара.
Пользовательская строка YOOYOYO перенесена из исходной страницы без удаления.

## Геометрия
Секция relative/overflow-hidden, pt-32 lg:pt-40; локальное свечение не выходит за неё.
Контейнер max-w-[1200px], px-6 lg:px-10. Одна колонка до lg, затем две;
изображение max-height 440px, max-width 80%, object-contain. Сохранить градиент фона,
адаптивный h1 и нижний pb-16. Общий свет соседей не создавать двумя копиями эффекта.

## Особенности проверки

Проверять выбор/сброс галереи при смене product.id, images=[] и отсутствие line/badge, alt на каждом языке и обе ссылки навигации.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/Component.css](v1/Component.css)
- [v1/Component.dict.ts](v1/Component.dict.ts)
- [v1/Component.tsx](v1/Component.tsx)

Прямые внешние импорты: `lucide-react`, `motion/react`, `react`, `react-router`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/Component.test.tsx](v1/Component.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
