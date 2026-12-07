#!/usr/bin/env bash
# Executa os testes E2E com o Keycloak do ambiente local já preparado.
# Serve as aplicações e executa os navegadores em contêiner. Para portal-e2e
# e all, testa também o portal sob /portal/ na porta 4202.
# Uso: ./tools/e2e-docker/run.sh [selecao-e2e|portal-e2e|all] [--no-pull]
# Exige Docker e KEYCLOAK_ADMIN_PASSWORD definido.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
DOCKERFILE="$SCRIPT_DIR/Dockerfile"
# A versão da imagem e do volume deve acompanhar o Playwright instalado.
PLAYWRIGHT_VERSION="1.61.1"
IMAGE_REMOTE="ghcr.io/unifesspa-edu-br/uniplus-e2e-runner:${PLAYWRIGHT_VERSION}"
IMAGE_LOCAL="uniplus-e2e-runner"
# O volume persiste entre execuções; a versão evita reutilizar dependências antigas.
VOLUME_NAME="uniplus-e2e-node-modules-${PLAYWRIGHT_VERSION}"

TARGET="all"
NO_PULL=false

for arg in "$@"; do
  case "$arg" in
    selecao-e2e|portal-e2e|all) TARGET="$arg" ;;
    --no-pull) NO_PULL=true ;;
    *) echo "ERRO: argumento inválido '$arg'" >&2; exit 1 ;;
  esac
done

# ─── Validações ───────────────────────────────────────────────────────────────

if [[ -z "${KEYCLOAK_ADMIN_PASSWORD:-}" ]]; then
  echo "ERRO: KEYCLOAK_ADMIN_PASSWORD não definido."
  echo "  export KEYCLOAK_ADMIN_PASSWORD=<senha>"
  exit 1
fi

if ! docker info > /dev/null 2>&1; then
  echo "ERRO: Docker não está em execução."
  exit 1
fi

porta_em_uso() {
  ss -tlnp "sport = :$1" 2>/dev/null | grep -q LISTEN
}

for port in 4200 4202; do
  if porta_em_uso "$port"; then
    echo "ERRO: porta $port já está em uso. Libere a porta antes dos testes." >&2
    exit 1
  fi
done

KEYCLOAK_ADMIN="${KEYCLOAK_ADMIN:-admin}"
export KEYCLOAK_ADMIN KEYCLOAK_ADMIN_PASSWORD
KEYCLOAK_BASE="http://localhost:8080"
PESSOA_QUE_COMPROVA_O_PREPARO="fernanda.drumond"

orientar_preparo() {
  echo "No uniplus-api, suba o ambiente com o serviço ambiente-init e confira que ele terminou com sucesso (docs/guia-testar-frontend-com-backend-local.md, seção 1)." >&2
}

if ! curl -fsS --max-time 10 "$KEYCLOAK_BASE/realms/unifesspa/.well-known/openid-configuration" > /dev/null 2>&1; then
  echo "ERRO: descoberta OIDC do realm unifesspa indisponível em $KEYCLOAK_BASE." >&2
  orientar_preparo
  exit 1
fi

if ! TOKEN_RESPONSE=$(printf '%s' "$KEYCLOAK_ADMIN_PASSWORD" | curl -sS --max-time 10 \
  --data-urlencode 'grant_type=password' --data-urlencode 'client_id=admin-cli' \
  --data-urlencode "username=$KEYCLOAK_ADMIN" --data-urlencode 'password@-' \
  -w '\n%{http_code}' "$KEYCLOAK_BASE/realms/master/protocol/openid-connect/token"); then
  echo "ERRO: não foi possível consultar a autenticação de administrador do Keycloak." >&2
  orientar_preparo
  exit 1
fi
TOKEN_STATUS="${TOKEN_RESPONSE##*$'\n'}"
if [[ "$TOKEN_STATUS" == 401 ]] || { [[ "$TOKEN_STATUS" == 400 ]] && printf '%s' "${TOKEN_RESPONSE%$'\n'*}" | python3 -c 'import json, sys; sys.exit(json.load(sys.stdin).get("error") != "invalid_grant")' 2>/dev/null; }; then
  echo "ERRO: usuário ou senha de administrador do Keycloak incorretos; confira KEYCLOAK_ADMIN e KEYCLOAK_ADMIN_PASSWORD no docker/.env da API." >&2
  exit 1
fi
if [[ "$TOKEN_STATUS" != 200 ]] || ! TOKEN=$(printf '%s' "${TOKEN_RESPONSE%$'\n'*}" | python3 -c 'import json, sys; print(json.load(sys.stdin)["access_token"])' 2>/dev/null) || [[ -z "$TOKEN" ]]; then
  echo "ERRO: não foi possível obter o token de administrador do Keycloak (HTTP $TOKEN_STATUS)." >&2
  orientar_preparo
  exit 1
fi
unset TOKEN_RESPONSE
if ! printf 'Authorization: Bearer %s\n' "$TOKEN" | curl -fsS --max-time 10 -H @- \
  "$KEYCLOAK_BASE/admin/realms/unifesspa/users?username=$PESSOA_QUE_COMPROVA_O_PREPARO&exact=true" 2>/dev/null \
  | python3 -c 'import json, sys; sys.exit(not any(u.get("username") == sys.argv[1] for u in json.load(sys.stdin)))' "$PESSOA_QUE_COMPROVA_O_PREPARO" 2>/dev/null; then
  echo "ERRO: não foi possível confirmar a pessoa de teste $PESSOA_QUE_COMPROVA_O_PREPARO no realm unifesspa." >&2
  orientar_preparo
  exit 1
fi
unset TOKEN

# ─── Cleanup (trap) ───────────────────────────────────────────────────────────

SELECAO_PID=""
PORTAL_PID=""
PORTAL_SUBPATH_CID=""

cleanup() {
  echo ""
  echo "→ Teardown..."
  [[ -n "$SELECAO_PID" ]] && kill "$SELECAO_PID" 2>/dev/null || true
  [[ -n "$PORTAL_PID" ]] && kill "$PORTAL_PID" 2>/dev/null || true
  # nx serve spawna processos filhos que sobrevivem ao kill do PID pai
  [[ -n "$PORTAL_SUBPATH_CID" ]] && docker rm -f "$PORTAL_SUBPATH_CID" >/dev/null 2>&1 || true
  fuser -k 4200/tcp 2>/dev/null || true
  fuser -k 4202/tcp 2>/dev/null || true
  wait "$SELECAO_PID" "$PORTAL_PID" 2>/dev/null || true
  echo "→ Ambiente encerrado."
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# ─── 1. Imagem Playwright ─────────────────────────────────────────────────────

if [[ "$NO_PULL" == false ]] && docker pull "$IMAGE_REMOTE" 2>/dev/null; then
  IMAGE_NAME="$IMAGE_REMOTE"
  echo "→ Imagem obtida do registry: $IMAGE_REMOTE"
else
  echo "→ Build local da imagem Playwright (pull não disponível ou --no-pull)..."
  docker build -t "$IMAGE_LOCAL" -f "$DOCKERFILE" "$REPO_ROOT"
  IMAGE_NAME="$IMAGE_LOCAL"
fi

# ─── 2. Apps Angular ──────────────────────────────────────────────────────────

cd "$REPO_ROOT"

echo "→ Subindo Seleção (porta 4200)..."
npx nx serve selecao > /tmp/uniplus-selecao-serve.log 2>&1 &
SELECAO_PID=$!

echo "→ Subindo Portal (porta 4202)..."
npx nx serve portal > /tmp/uniplus-portal-serve.log 2>&1 &
PORTAL_PID=$!

echo -n "→ Aguardando apps ficarem prontas"
for port in 4200 4202; do
  DEADLINE=$(( $(date +%s) + 120 ))
  until curl -sf "http://localhost:$port" > /dev/null 2>&1; do
    if [[ $(date +%s) -gt $DEADLINE ]]; then
      echo " TIMEOUT (porta $port)"
      echo "  Logs: /tmp/uniplus-selecao-serve.log e /tmp/uniplus-portal-serve.log"
      exit 1
    fi
    printf '.'
    sleep 3
  done
done
echo " OK"

# O servidor de desenvolvimento e o contêiner usam a mesma porta em momentos distintos.
parar_portal() {
  [[ -n "$PORTAL_PID" ]] && kill "$PORTAL_PID" 2>/dev/null || true
  fuser -k 4202/tcp 2>/dev/null || true
  wait "$PORTAL_PID" 2>/dev/null || true
  PORTAL_PID=""
  local deadline=$(( $(date +%s) + 30 ))
  while porta_em_uso 4202; do
    if [[ $(date +%s) -ge $deadline ]]; then
      echo "ERRO: porta 4202 não ficou livre em 30 segundos." >&2
      exit 1
    fi
    sleep 1
  done
}

subir_portal_subpath() {
  parar_portal
  echo "→ Build da imagem do portal (subpath /portal/)..."
  docker build -q -t uniplus-portal-e2e-subpath -f "$REPO_ROOT/docker/Dockerfile.portal" "$REPO_ROOT" >/dev/null
  echo "→ Subindo portal sob subpath (porta 4202)..."
  PORTAL_SUBPATH_CID=$(docker run -d --rm -p 4202:8080 \
    -e APP_BASE_HREF=/portal/ uniplus-portal-e2e-subpath)

  echo -n "→ Aguardando o contêiner ficar pronto"
  local deadline=$(( $(date +%s) + 60 ))
  until curl -sf "http://localhost:4202/portal/" > /dev/null 2>&1; do
    if [[ $(date +%s) -gt $deadline ]]; then
      echo " TIMEOUT (porta 4202)"
      echo "  Logs: docker logs $PORTAL_SUBPATH_CID"
      exit 1
    fi
    printf '.'
    sleep 2
  done
  echo " OK"

  # O -i mantém a entrada padrão aberta para sobrescrever a configuração do contêiner.
  docker exec -i "$PORTAL_SUBPATH_CID" sh -c 'cat > /usr/share/nginx/html/assets/runtime-config.json' \
    < "$REPO_ROOT/apps/portal/public/assets/runtime-config.json"
}

# ─── 3. Testes E2E ────────────────────────────────────────────────────────────

run_e2e() {
  local app="$1"
  local config="${2:-apps/$app/playwright.config.ts}"
  echo ""
  echo "→ Executando E2E: $app (chromium + firefox + webkit) [$config]"
  docker run --rm --init \
    --network=host \
    -e CI=true \
    -e KEYCLOAK_ADMIN_PASSWORD \
    -e KEYCLOAK_ADMIN \
    -e PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    -v "$REPO_ROOT:/workspace" \
    -v "$VOLUME_NAME:/workspace/node_modules" \
    "$IMAGE_NAME" \
    npx playwright test --config="$config" --workers=1
}

run_e2e_portal_subpath() {
  # Config própria (chromium apenas) — não faz parte da matriz completa
  # (chromium+firefox+webkit) porque valida infra de deploy (nginx/CSP/
  # subpath), não compatibilidade cross-browser da aplicação em si.
  run_e2e portal-e2e apps/portal-e2e/playwright.subpath.config.ts
}

case "$TARGET" in
  selecao-e2e) run_e2e selecao-e2e ;;
  portal-e2e)
    run_e2e portal-e2e
    subir_portal_subpath
    run_e2e_portal_subpath
    ;;
  all)
    run_e2e selecao-e2e
    run_e2e portal-e2e
    subir_portal_subpath
    run_e2e_portal_subpath
    ;;
esac

echo ""
echo "✓ Todos os E2E concluídos com sucesso."
