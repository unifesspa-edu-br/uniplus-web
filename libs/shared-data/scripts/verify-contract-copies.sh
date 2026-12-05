#!/usr/bin/env bash
# A web usa o texto das cópias exatamente como a origem o publica; uma cópia
# atrasada pode levar texto ou código desatualizado à aplicação sem aviso.
set -euo pipefail

API_REPO="${API_REPO:-unifesspa-edu-br/uniplus-api}"
API_REF="${API_REF:-main}"
GEO_REPO="${GEO_REPO:-unifesspa-edu-br/unifesspa-geo-api}"
GEO_REF="${GEO_REF:-main}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BASE_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
LISTA="$SCRIPT_DIR/contract-copies.txt"
if ! temporario=$(mktemp -d); then
  echo "Não foi possível criar o diretório temporário para a verificação." >&2
  exit 2
fi
baixado="$temporario/baixado"
trap 'rm -rf "$temporario"' EXIT

conferir_arquivo_registrado() {
  local arquivo="$1" registrado
  for registrado in "${copias[@]}"; do
    [[ "$arquivo" == "$registrado" ]] && return 0
  done
  echo "Cópia não registrada: $arquivo. Registre o arquivo em $LISTA." >&2
  return 1
}

baixar_contrato() {
  local copia="$1" repositorio="$2" referencia="$3" caminho="$4"
  if [[ -n "${CONTRACTS_LOCAL_DIR:-}" ]]; then
    if ! cat "$CONTRACTS_LOCAL_DIR/$repositorio/contracts/$caminho" >"$baixado"; then
      echo "Não foi possível ler a origem de $copia: contracts/$caminho em $repositorio." >&2
      return 2
    fi
  else
    if ! gh api -H "Accept: application/vnd.github.raw" \
      "repos/$repositorio/contents/contracts/$caminho?ref=$referencia" >"$baixado"; then
      echo "Não foi possível consultar a origem de $copia: contracts/$caminho em $repositorio@$referencia (arquivo ausente, rede ou login do gh)." >&2
      return 2
    fi
  fi
}

if [[ ! -f "$LISTA" || ! -r "$LISTA" ]] || ! cat "$LISTA" > "$temporario/lista"; then
  echo "Lista de cópias ausente ou ilegível: $LISTA." >&2
  exit 2
fi

copias=()
repositorios=()
caminhos=()
while IFS=$'\t' read -r copia origem caminho; do
  [[ -z "$copia" || "$copia" == \#* ]] && continue
  copias+=("$copia")
  repositorios+=("$origem")
  caminhos+=("$caminho")
done < "$temporario/lista"

orientar_correcao() {
  local copia="$1" orientacao="Copie o arquivo da origem."
  if [[ "$copia" == *.openapi.json ]]; then
    orientacao+=" Regenere o cliente com nx run shared-data:codegen-api e corrija o que o compilador apontar."
  fi
  echo "$orientacao"
}

resultado=0
if ! find "$BASE_DIR/openapi" -type f -print0 > "$temporario/arquivos"; then
  echo "Não foi possível enumerar as cópias em $BASE_DIR/openapi." >&2
  exit 2
fi
while IFS= read -r -d '' arquivo; do
  # Este arquivo configura o projeto Nx; não é uma cópia de contrato.
  [[ "$arquivo" == "$BASE_DIR/openapi/project.json" ]] && continue
  if ! conferir_arquivo_registrado "${arquivo#"$BASE_DIR/"}"; then
    resultado=1
  fi
done < "$temporario/arquivos"

for indice in "${!copias[@]}"; do
  copia="${copias[$indice]}"
  if [[ ! -f "$BASE_DIR/$copia" || ! -r "$BASE_DIR/$copia" ]]; then
    echo "Cópia local ausente ou ilegível: $copia." >&2
    exit 2
  fi
  case "${repositorios[$indice]}" in
    api) repositorio="$API_REPO"; referencia="$API_REF" ;;
    geo) repositorio="$GEO_REPO"; referencia="$GEO_REF" ;;
    *) echo "Origem inválida para $copia: ${repositorios[$indice]}." >&2; exit 2 ;;
  esac
  baixar_contrato "$copia" "$repositorio" "$referencia" "${caminhos[$indice]}" || exit 2
  status=0
  cmp -s "$baixado" "$BASE_DIR/$copia" || status=$?
  if ((status == 1)); then
    echo "Cópia diferente da origem: $copia. Origem: $repositorio@$referencia, contracts/${caminhos[$indice]}. $(orientar_correcao "$copia")" >&2
    resultado=1
  elif ((status != 0)); then
    echo "Não foi possível comparar a cópia $copia com a origem." >&2
    exit 2
  fi
done

if ((resultado != 0)); then
  exit "$resultado"
fi
echo "Todas as cópias registradas são iguais às origens consultadas."
