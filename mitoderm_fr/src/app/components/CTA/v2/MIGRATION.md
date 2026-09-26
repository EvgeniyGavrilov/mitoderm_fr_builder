# CTA v2: контракт и проверка

Repository `mitoderm_fr`; base commit `a64aa72092fc7b5e619f526a3a113ad78eb8db5f`.
ComponentId `CTA`, новая версия v2 на основе v1; область — дизайн и доступность формы.
Потребитель `Home/v1/Home.tsx` помещает CTA последним внутри main; `Root.tsx`
рендерит Footer непосредственно после main. Preview `/#contact`, `dev:versions`,
CTA v2 и Footer v4; fixture props `{}`, EN/RU/HE, 320/390/768/1024/1440px.
Footer v4 и конфигурация версий не меняются.

| Старый контракт → новый | Совместимость |
| --- | --- |
| Props, callbacks, refs, native attrs | Публичных props нет → нет |
| Export | `CTA`, `CTA_COMPONENT_ID`, `getCTADictionary` сохранены |
| email/sent | Локальные состояния, сбрасываются при смене версии |
| required email input | Сохранён, добавлены label и autocomplete |
| submit | preventDefault + непустой email → локальная благодарность |
| Anchor | `id=contact`, scroll-margin-top=76px |
| Success | Тот же текст, теперь role=status, без скрытого начального состояния |
| Effects/cleanup | Нет новых effects, timers, listeners или portals |

## Manifest текстовых источников

Декларативная карта для будущего редактора; instanceId `home-contact`, locale хранится
отдельно. Все источники локального словаря v2, значения идентичны v1. Миграция ключей
identity; версия и язык не входят в blockId. Формат plain, поля обязательные.

| Stable blockId | Source | Изменение |
| --- | --- | --- |
| kicker | cta.kicker | Без изменений |
| title | cta.title | Без изменений |
| description | cta.desc | Без изменений |
| email/placeholder | cta.placeholder | EditableInput, прежний источник |
| email/label | cta.placeholder | Новое отображение того же источника |
| submit | cta.button | Иконка через suffix, текст сохранён |
| confirmation | cta.thanks | EditableText внутри status |

`cta.sending` сохранён в словаре для совместимости, loading-состояния в v1/v2 нет.
Короткий пример — EN cta.button «Request Access»; длинный — RU cta.desc из словаря.
Email пользователя не является контентом и не хранится в fixtures/drafts.
Для confirmed fixture введите `clinic@example.com` и отправьте форму в view mode;
реального запроса не происходит. Полноценное сохранение drafts редактором ещё отсутствует.

## Переход к Footer v4

CTA рисует верхние части сфер и орбит с координатами, привязанными к собственному
нижнему краю. Footer продолжает их в своей системе координат. Логические start/end
сохраняют положение относительно языка. Нет селекторов Footer, sibling overrides,
отрицательных отступов секции или наложения поверх футера.
Анимации независимы, но имеют одинаковую скорость; поздний mount и focus-пауза
могут сдвигать фазу свечения. Палитра и геометрия границы не зависят от состояния формы.

## Проверки 2026-09-26

- Unit/integration/translation: 63 теста в 5 файлах прошли (CTA v1/v2, Footer v4,
  dictionary, translationCoverage). Включены invalid/empty/valid email, переводы,
  сохранение ввода при смене языка, обе стороны переключения версий и inspection.
- Build: `npm run build` успешен; Vite предупреждает о bundle >500 kB.
- Visual: Chrome, реальная главная страница с CTA v2 и Footer v4, EN/RU/HE ×
  320/390/768/1024/1440px. Во всех 15 случаях gap=0, overflow CTA/Footer=0.
  Сняты desktop/mobile скриншоты, проверены RU/LTR и HE/RTL.
- Motion: browser media emulation подтверждает animation:none при reduced motion;
  без reduced motion transform свечения изменяется во времени.
- Typecheck: не выполнен, в проекте отсутствует tsc. Build не заменяет typecheck.
- Все 6 файлов Footer v4 сохранили исходные SHA-1; CSS футера не переопределяется.

Артефакты текущей локальной проверки: `/private/tmp/mitoderm-cta-v2-preview/`:
`en-1440.png`, `ru-1440.png`, `he-1440.png`, мобильные `*-390.png`, `results.json`.
Скриншоты сняты с reduced motion, чтобы сравнивать одну и ту же геометрию.
Zoom 400%, физический touch и все состояния на каждом viewport отдельно не проверены.
