#!/usr/bin/env bash
# Deploys the current branch to production, in the order that keeps the live site working:
#   1. repo checks   2. lint, types, unit tests   3. new migrations to the cloud database
#   4. (optional) venue data   5. main = this branch, pushed to GitHub (Vercel builds and deploys it)
# Migrations go first so new code never meets an old database.
#
#   ./deploy.sh                  deploy
#   ./deploy.sh --place-venues   also write data/venue-locations.json to production (needs .env.prod)
#   ./deploy.sh --dry-run        run the local checks, only print the cloud and git steps
#
# It uses your own Supabase CLI login (npx supabase login + link) and GitHub access; nothing is stored.
set -euo pipefail
cd "$(dirname "$0")"

DRY=0
PLACE=0
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY=1 ;;
    --place-venues) PLACE=1 ;;
    -h | --help)
      sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Opção desconhecida: $arg (use --help)" >&2
      exit 2
      ;;
  esac
done

bold=$'\033[1m'
red=$'\033[31m'
reset=$'\033[0m'
step() { printf '\n%s== %s%s\n' "$bold" "$1" "$reset"; }
fail() {
  printf '%sParado: %s%s\n' "$red" "$1" "$reset" >&2
  exit 1
}
# Remote actions: run them, or in a dry run just show them.
remote() {
  if ((DRY)); then echo "  (teste, não executado) $*"; else "$@"; fi
}
confirm() {
  ((DRY)) && return 0
  local answer
  read -r -p "$1 [s/N] " answer
  [[ "$answer" == [sS]* ]]
}

step "1/5 Repositório"
branch=$(git branch --show-current)
[[ -n "$branch" ]] || fail "você não está em uma branch."
[[ -z "$(git status --porcelain)" ]] || fail "há mudanças sem commit. Faça o commit (ou guarde) antes."
[[ -f supabase/.temp/project-ref ]] ||
  fail "o repositório não está ligado ao Supabase. Rode: npx supabase link --project-ref <ref>"
if ((PLACE)); then [[ -f .env.prod ]] || fail "--place-venues precisa do .env.prod."; fi
git fetch --quiet origin
git merge-base --is-ancestor origin/main HEAD ||
  fail "o main no GitHub tem commits que esta branch não tem. Traga-os para cá antes."
commits=$(git log --oneline origin/main..HEAD)
if [[ -z "$commits" ]] && ((!PLACE)); then
  echo "Nada novo para publicar: o main no GitHub já está em $(git rev-parse --short HEAD)."
  exit 0
fi
echo "Branch: $branch"
echo "Supabase: $(cat supabase/.temp/project-ref)"
if [[ -n "$commits" ]]; then
  echo "Commits que vão para produção:"
  echo "$commits" | sed 's/^/  /'
fi

step "2/5 Lint, tipos e testes"
npm run --silent lint
npm run --silent typecheck
npm test --silent

step "3/5 Migrações no banco da nuvem"
new_migrations=$(git diff --name-only origin/main HEAD -- supabase/migrations)
if [[ -n "$new_migrations" ]]; then
  echo "Migrações novas desde o último deploy:"
  echo "$new_migrations" | sed 's/^/  /'
else
  echo "Nenhuma migração nova nos commits; conferindo o banco mesmo assim."
fi
# Lists what's pending and asks before applying ("Remote database is up to date" if nothing).
remote npx supabase db push --remote

step "4/5 Dados das casas"
if ((PLACE)); then
  remote env ENV_FILE=.env.prod npx tsx scripts/place-venues.ts
else
  echo "Pulado (use --place-venues para gravar data/venue-locations.json em produção)."
fi

step "5/5 Publicar"
if [[ -z "$commits" ]]; then
  echo "Nenhum commit novo: nada para enviar ao GitHub."
  exit 0
fi
confirm "Publicar $(echo "$commits" | wc -l | tr -d ' ') commit(s) em produção agora?" ||
  fail "cancelado; nada foi enviado ao GitHub."
# Local main follows this branch (fast-forward only), then both go to GitHub; main triggers Vercel.
if [[ "$branch" != "main" ]]; then remote git fetch --quiet . "HEAD:main"; fi
remote git push origin main "$branch"
echo
if ((DRY)); then
  echo "Teste concluído: nada foi enviado nem gravado."
else
  echo "Enviado. A Vercel está construindo o site: vercel.com → mapa-dos-shows-da-cena → Deployments."
fi
