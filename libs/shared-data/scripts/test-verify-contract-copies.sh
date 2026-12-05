#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
temporario=$(mktemp -d)
trap 'rm -rf "$temporario"' EXIT
base="$temporario/shared-data"
origem="$temporario/origem"
mkdir -p "$base/scripts" "$base/openapi" "$temporario/bin"
cp "$script_dir/verify-contract-copies.sh" "$script_dir/contract-copies.txt" "$base/scripts/"
printf '{}\n' > "$base/openapi/project.json"

while IFS=$'\t' read -r copia repositorio caminho; do
  [[ -z "$copia" || "$copia" == \#* ]] && continue
  case "$repositorio" in
    api) repositorio=unifesspa-edu-br/uniplus-api ;;
    geo) repositorio=unifesspa-edu-br/unifesspa-geo-api ;;
    *) echo "Repositório desconhecido: $repositorio" >&2; exit 1 ;;
  esac
  mkdir -p "$(dirname "$base/$copia")" "$(dirname "$origem/$repositorio/contracts/$caminho")"
  printf "conteúdo sintético de %s\n" "$copia" > "$base/$copia"
  cp "$base/$copia" "$origem/$repositorio/contracts/$caminho"
done < "$base/scripts/contract-copies.txt"

verificar() {
  local esperado="$1" trecho="$2" status=0
  shift 2
  "$@" >"$temporario/saida" 2>&1 || status=$?
  if [[ "$status" != "$esperado" ]] || ! grep -Fq "$trecho" "$temporario/saida"; then
    echo "Falha: esperado código $esperado e mensagem contendo '$trecho'; obtido $status:" >&2
    cat "$temporario/saida" >&2
    exit 1
  fi
}

conferir_saida() {
  local trecho="$1"
  if ! grep -Fq "$trecho" "$temporario/saida"; then
    echo "Falha: saída não contém '$trecho':" >&2
    cat "$temporario/saida" >&2
    exit 1
  fi
}

executar_local() {
  API_REF=referencia-de-teste CONTRACTS_LOCAL_DIR="$origem" bash "$base/scripts/verify-contract-copies.sh"
}

verificar 0 "Todas as cópias registradas são iguais" executar_local
mv "$base/scripts/contract-copies.txt" "$temporario/lista-salva"
verificar 2 "Lista de cópias ausente ou ilegível" executar_local
mkdir "$base/scripts/contract-copies.txt"
verificar 2 "Lista de cópias ausente ou ilegível" executar_local
rmdir "$base/scripts/contract-copies.txt"
mv "$temporario/lista-salva" "$base/scripts/contract-copies.txt"
chmod 000 "$base/scripts/contract-copies.txt"
if [[ ! -r "$base/scripts/contract-copies.txt" ]]; then
  verificar 2 "Lista de cópias ausente ou ilegível" executar_local
fi
chmod 600 "$base/scripts/contract-copies.txt"
exemplo=openapi/exemplos/selecao/inscricao-pelo-sistema.json
printf "divergente\n" >> "$base/$exemplo"
verificar 1 "Copie o arquivo da origem." executar_local
conferir_saida "$exemplo"
conferir_saida "unifesspa-edu-br/uniplus-api@referencia-de-teste"
conferir_saida "contracts/selecao/configuracao/exemplos/inscricao-pelo-sistema.json"
if grep -Fq "Regenere o cliente" "$temporario/saida"; then
  echo "Exemplos não exigem regeneração do cliente." >&2
  exit 1
fi
cp "$origem/unifesspa-edu-br/uniplus-api/contracts/selecao/configuracao/exemplos/inscricao-pelo-sistema.json" "$base/$exemplo"

contrato=openapi/selecao.openapi.json
printf "divergente\n" >> "$base/$contrato"
verificar 1 "Regenere o cliente com nx run shared-data:codegen-api e corrija o que o compilador apontar." executar_local
conferir_saida "$contrato"
conferir_saida "Copie o arquivo da origem."
conferir_saida "unifesspa-edu-br/uniplus-api@referencia-de-teste"
conferir_saida "contracts/openapi.selecao.json"
cp "$origem/unifesspa-edu-br/uniplus-api/contracts/openapi.selecao.json" "$base/$contrato"

copia_espaco="openapi/exemplos/com espaço/cópia local.json"
caminho_espaco="subpasta com espaço/origem com espaço.json"
printf '%s\tapi\t%s\n' "$copia_espaco" "$caminho_espaco" >> "$base/scripts/contract-copies.txt"
mkdir -p "$(dirname "$base/$copia_espaco")" "$(dirname "$origem/unifesspa-edu-br/uniplus-api/contracts/$caminho_espaco")"
printf 'conteúdo com espaço\n' > "$base/$copia_espaco"
cp "$base/$copia_espaco" "$origem/unifesspa-edu-br/uniplus-api/contracts/$caminho_espaco"
verificar 0 "Todas as cópias registradas são iguais" executar_local

arquivo_erros=openapi/descricoes-de-erros.json
printf "%s\tapi\tdescricoes-de-erros.json\n" "$arquivo_erros" >> "$base/scripts/contract-copies.txt"
printf "origem\n" > "$origem/unifesspa-edu-br/uniplus-api/contracts/descricoes-de-erros.json"
printf "cópia diferente\n" > "$base/$arquivo_erros"
verificar 1 "$arquivo_erros" executar_local
cp "$origem/unifesspa-edu-br/uniplus-api/contracts/descricoes-de-erros.json" "$base/$arquivo_erros"
verificar 0 "Todas as cópias registradas são iguais" executar_local

nao_registrado=openapi/exemplos/selecao/novo.json
printf "novo\n" > "$base/$nao_registrado"
verificar 1 "$nao_registrado" executar_local
verificar 1 "Registre o arquivo" executar_local
rm "$base/$nao_registrado"

rm "$origem/unifesspa-edu-br/uniplus-api/contracts/descricoes-de-erros.json"
verificar 2 "$arquivo_erros" executar_local
cp "$base/$arquivo_erros" "$origem/unifesspa-edu-br/uniplus-api/contracts/descricoes-de-erros.json"
rm "$base/$arquivo_erros"
verificar 2 "Cópia local ausente ou ilegível: $arquivo_erros" executar_local

cp "$origem/unifesspa-edu-br/uniplus-api/contracts/descricoes-de-erros.json" "$base/$arquivo_erros"
cat > "$temporario/bin/mktemp" <<'MKTEMP'
#!/usr/bin/env bash
exit 1
MKTEMP
chmod +x "$temporario/bin/mktemp"
verificar 2 "Não foi possível criar o diretório temporário" env PATH="$temporario/bin:$PATH" \
  CONTRACTS_LOCAL_DIR="$origem" bash "$base/scripts/verify-contract-copies.sh"
rm "$temporario/bin/mktemp"

cat > "$temporario/bin/find" <<'FIND'
#!/usr/bin/env bash
printf '%s\0' "$1/project.json"
exit 1
FIND
chmod +x "$temporario/bin/find"
verificar 2 "Não foi possível enumerar as cópias" env PATH="$temporario/bin:$PATH" \
  CONTRACTS_LOCAL_DIR="$origem" bash "$base/scripts/verify-contract-copies.sh"
rm "$temporario/bin/find"

cat > "$temporario/bin/gh" <<'GH'
#!/usr/bin/env bash
set -euo pipefail
[[ $# == 4 && "$1" == api && "$2" == -H && "$3" == "Accept: application/vnd.github.raw" ]] || exit 1
while IFS=$'\t' read -r copia repositorio caminho; do
  case "$repositorio" in
    api) repositorio=unifesspa-edu-br/uniplus-api ;;
    geo) repositorio=unifesspa-edu-br/unifesspa-geo-api ;;
    *) exit 1 ;;
  esac
  if [[ "$4" == "repos/$repositorio/contents/contracts/$caminho?ref=main" ]]; then
    cat "$ORIGEM_TESTE/$repositorio/contracts/$caminho"
    exit 0
  fi
done < "$LISTA_TESTE"
exit 1
GH
chmod +x "$temporario/bin/gh"
executar_gh() {
  env -u CONTRACTS_LOCAL_DIR PATH="$temporario/bin:$PATH" ORIGEM_TESTE="$origem" \
    LISTA_TESTE="$base/scripts/contract-copies.txt" bash "$base/scripts/verify-contract-copies.sh"
}
verificar 0 "Todas as cópias registradas são iguais" executar_gh
printf 'divergente\n' >> "$base/$copia_espaco"
verificar 1 "$copia_espaco" executar_gh
cp "$origem/unifesspa-edu-br/uniplus-api/contracts/$caminho_espaco" "$base/$copia_espaco"

cat > "$temporario/bin/gh" <<'GH'
#!/usr/bin/env bash
exit 1
GH
verificar 2 "Não foi possível consultar a origem de openapi/selecao.openapi.json" \
  env -u CONTRACTS_LOCAL_DIR PATH="$temporario/bin:$PATH" bash "$base/scripts/verify-contract-copies.sh"
if grep -Fq "Todas as cópias registradas são iguais" "$temporario/saida"; then
  echo "A falha de acesso não pode declarar as cópias iguais." >&2
  exit 1
fi

echo "Todos os cenários da conferência de cópias passaram."
