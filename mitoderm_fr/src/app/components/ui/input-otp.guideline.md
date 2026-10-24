# UI/input-otp

## Как работает и что сохранять

OTPInput props и containerClassName; InputOTPSlot index читает slots из контекста. Group/Separator — визуальная композиция; fake caret не второй input.

## Блоки контента и режим редактора

OTP является секретным пользовательским вводом, не сохранять в CMS/снимок контента. Только подписи/инструкции извне.

## Проверки и особые состояния

вставка кода, maxLength, slot index, disabled, focus/caret, keyboard и отсутствие утечки значения в editor metadata.

API и экспорты: [input-otp.tsx](input-otp.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
