# UI/sonner

## Как работает и что сохранять

Toaster принимает ToasterProps Sonner и theme из next-themes с fallback system; CSS-переменные normal-bg/text/border связаны с темой.

## Блоки контента и режим редактора

Не захватывать transient сообщения с пользовательскими данными как CMS. Редактировать только шаблоны; action buttons остаются рабочими вне select mode.

## Проверки и особые состояния

ThemeProvider/no provider, light/dark/system, toast action/dismiss, multiple notifications, duration/live-region.

API и экспорты: [sonner.tsx](sonner.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
