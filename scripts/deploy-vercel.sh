#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CLIENT="$ROOT/mitoderm_fr/client"
PROJECT="mitoderm"
TEAM="mitoderms-projects"
DOMAIN="https://www.mitoderm.com"
VERCEL=(npx --yes vercel@69.1.0 --scope "$TEAM")
CHECK_ONLY=0

case "${1:-}" in
  "") ;;
  --check) CHECK_ONLY=1 ;;
  -h|--help)
    printf '%s\n' 'Использование:' '  ./scripts/deploy-vercel.sh          подготовить, проверить и опубликовать production' '  ./scripts/deploy-vercel.sh --check  выполнить все проверки без публикации'
    exit 0
    ;;
  *)
    printf 'Неизвестный аргумент: %s\n' "$1" >&2
    exit 2
    ;;
esac

for command in go make node npm npx curl; do
  if ! command -v "$command" >/dev/null 2>&1; then
    printf 'Не найдена команда: %s\n' "$command" >&2
    exit 1
  fi
done

printf '%s\n' 'Проверяю доступ к Vercel и домену…'
"${VERCEL[@]}" whoami
ALIASES="$("${VERCEL[@]}" alias ls)"
if [[ "$ALIASES" != *"www.mitoderm.com"* ]]; then
  printf '%s\n' 'Домен www.mitoderm.com не привязан к проекту mitoderm.' >&2
  exit 1
fi

printf '%s\n' 'Обновляю версию для footer…'
if ((CHECK_ONLY)); then
  node "$ROOT/scripts/update-build-version.mjs" --no-bump
else
  node "$ROOT/scripts/update-build-version.mjs"
fi

printf '%s\n' 'Подготавливаю актуальный client из исходников…'
make -C "$ROOT/mitoderm_fr_sr" prepare-app

printf '%s\n' 'Восстанавливаю привязку client к проекту Vercel…'
(
  cd "$CLIENT"
  "${VERCEL[@]}" link --yes --project "$PROJECT"
)

ENVIRONMENT="$(
  cd "$CLIENT"
  "${VERCEL[@]}" env ls --environment production
)"
MISSING=()
for name in MITOCARD_SMTP_HOST MITOCARD_SMTP_PORT MITOCARD_SMTP_USERNAME MITOCARD_SMTP_PASSWORD MITOCARD_FORM_RECIPIENT; do
  if [[ "$ENVIRONMENT" != *" $name "* ]]; then
    MISSING+=("$name")
  fi
done
if ((${#MISSING[@]} > 0)); then
  printf 'В Production отсутствуют переменные: %s\n' "${MISSING[*]}" >&2
  printf '%s\n' 'Добавьте их в Vercel → mitoderm → Settings → Environment Variables.' >&2
  exit 1
fi

printf '%s\n' 'Проверяю Go-обработчик формы…'
go -C "$ROOT/mitoderm_fr_sr" test ./internal/mitocard ./api ./cmd/preparevercel

printf '%s\n' 'Запускаю тесты формы MitoCard и footer…'
npm --prefix "$ROOT/mitoderm_fr" test -- --run src/app/components/component_9f45597652492ec48b6f8213c2f6d19d/v1/Component.test.tsx src/app/components/Footer

printf '%s\n' 'Устанавливаю зависимости и собираю подготовленный client…'
npm --prefix "$CLIENT" ci
npm --prefix "$CLIENT" run build

if ((CHECK_ONLY)); then
  printf '%s\n' 'Все проверки пройдены. Публикация не выполнялась (--check).'
  exit 0
fi

printf '%s\n' 'Публикую production на www.mitoderm.com…'
(
  cd "$CLIENT"
  "${VERCEL[@]}" deploy --prod --yes
)

wait_for_status() {
  local url="$1"
  local expected="$2"
  local status=""
  for attempt in {1..10}; do
    status="$(curl --silent --show-error --max-time 30 --output /dev/null --write-out '%{http_code}' "$url" || true)"
    if [[ "$status" == "$expected" ]]; then
      return 0
    fi
    sleep 5
  done
  printf 'Проверка %s вернула HTTP %s вместо %s.\n' "$url" "${status:-нет ответа}" "$expected" >&2
  return 1
}

wait_for_status "$DOMAIN/" 200
wait_for_status "$DOMAIN/ui-builder/mitocard/application" 405
printf '\nОпубликовано: %s\n' "$DOMAIN/"
printf '%s\n' 'Сайт и маршрут формы доступны. Отправьте одну контрольную заявку через форму MitoCard.'
