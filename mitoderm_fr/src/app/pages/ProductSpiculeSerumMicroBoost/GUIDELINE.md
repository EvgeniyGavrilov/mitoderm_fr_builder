# ProductSpiculeSerumMicroBoost

Страница закреплена за товаром `spicule-serum-micro-boost` через [identity.json](identity.json),
не зависит от параметра :id. URL: `/product/spicule-serum-micro-boost`.

[Page.tsx](v1/Page.tsx) выбирает данные и метаданные; [список секций](v1/Page/components-list.json)
независим от других страниц. Реализации секций и данные товара остаются общими.
Публичный импорт и версии — [index.ts](index.ts), проверки — [Page.test.tsx](v1/Page.test.tsx).

При изменении композиции проверить product/line/related/highlights, скрытие блока
related и нижние отступы highlights. Путь ComponentBuilder должен оставаться путём
этого списка. Языки и описание страницы тестируются на EN/RU/HE.

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
