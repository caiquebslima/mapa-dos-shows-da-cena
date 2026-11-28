#!/usr/bin/env bash
# Replaces the LOCAL database's data with a copy of production's, to test with real venues and shows.
#   ./scripts/pull-prod-data.sh
# Reads production through your own Supabase CLI login (npx supabase login + link); writes only to the
# local Supabase (docker). The public tables come along, except submission_log (hashed IPs nobody
# needs locally). The dump lives in a temporary file that's deleted at the end, even on errors.
# npm run test:db / test:e2e reset the local database again; rerun this afterwards.
set -euo pipefail
cd "$(dirname "$0")/.."

CONTAINER=supabase_db_music-venues-map
red=$'\033[31m'
bold=$'\033[1m'
reset=$'\033[0m'
fail() {
  printf '%sParado: %s%s\n' "$red" "$1" "$reset" >&2
  exit 1
}
step() { printf '\n%s== %s%s\n' "$bold" "$1" "$reset"; }

[[ -f supabase/.temp/project-ref ]] ||
  fail "o repositório não está ligado ao Supabase. Rode: npx supabase link --project-ref <ref>"
docker ps --format '{{.Names}}' | grep -qx "$CONTAINER" ||
  fail "o Supabase local não está rodando. Rode: npx supabase start"

echo "Produção (só leitura): $(cat supabase/.temp/project-ref)"
echo "Banco local que será APAGADO e preenchido com os dados de produção: $CONTAINER"
read -r -p "Continuar? [s/N] " answer
[[ "$answer" == [sS]* ]] || fail "cancelado; nada foi mudado."

dump=$(mktemp -t mapa-prod-data)
trap 'rm -f "$dump"' EXIT

step "1/3 Baixando os dados de produção"
npx supabase db dump --remote --data-only -s public -x public.submission_log -f "$dump"

step "2/3 Limpando o banco local (migrações de novo, sem a semente)"
npx supabase db reset --no-seed

step "3/3 Carregando os dados no banco local"
docker exec -i "$CONTAINER" psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres <"$dump"

echo
echo "Pronto. Reinicie o npm run dev para o site mostrar os dados novos."
