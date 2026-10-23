# ProductSpiculeSerumMicroBoost

Копия композиции ProductDetail для товара `spicule-serum-micro-boost`.
Перед изменениями прочитать ../AGENTS.md и ../../components/GUIDELINES.md.

- `identity.json`: id — ID страницы и название папки; productId — закреплённый товар.
- `index.ts` экспортирует Page, PAGE_ID, getVersions; версия по умолчанию — v1.
- `v1/Page/components-list.json` — независимый порядок, настройки и видимость секций.
- ComponentBuilder передаёт Go путь именно этого списка. Не изменять списки других страниц.
- Данные и переводы товара берутся из data/products; UI-тексты принадлежат общим секциям.
- Реализации секций и их версии общие: изменение секции может затронуть другие страницы.
- Для новой версии скопировать v1, обновить импорт списка и sourceFile на новую версию,
  зарегистрировать её в index.ts. Имена Page.* сохранять.
- productId не зависит от параметров URL. Метаданные выбираются по закреплённому товару.
- Маршрут `/product/spicule-serum-micro-boost` назначен в routing/routes.json. Изменения маршрутов в интерфейсе сохраняет только сервис Go.

Проверка: npm test -- src/app/pages/ProductSpiculeSerumMicroBoost src/app/pages/ProductPages.test.tsx
