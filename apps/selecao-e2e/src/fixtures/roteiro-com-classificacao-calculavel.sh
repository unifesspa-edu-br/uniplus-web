# Carrega o roteiro das notas do ENEM da uniplus-api (ROTEIRO_DAS_NOTAS) e dá ao processo uma forma em
# que o sistema calcula a classificação: a importação numa fase própria, com a etapa da nota do ENEM e a
# banca; nenhuma homologação das inscrições; e o resultado da classificação com a banca de avaliação, o
# recurso e a alocação que atende a duas opções de curso. Tudo pela API. Não roda sozinho: quem o carrega
# chama `main`.
# shellcheck source=/dev/null
source "$ROTEIRO_DAS_NOTAS"

eval "$(declare -f api | sed '1s/^api /api_sem_ajuste_da_classificacao /')"

id_do_tipo_de_fase() {
    api_get "/api/configuracao/tipos-de-fase?limit=100" | jq -r --arg c "$1" '.[] | select(.codigo == $c) | .id'
}

# A fase própria da importação não vem na semente: é cadastro da administração.
criar_o_tipo_de_fase_da_importacao() {
    api_sem_ajuste_da_classificacao POST /api/configuracao/admin/tipos-de-fase "$(jq -nc '{
        codigo: "IMPORTACAO_NOTAS_INEP", nome: "Importação das notas do ENEM", origemData: "NO_EDITAL",
        agrupaEtapas: false, permitePedidoDeReenvio: false, coletaInscricao: false,
        coletaSolicitacaoIsencao: false, organizadaEmChamadas: false}')" >/dev/null
}

# O roteiro trata como «fase de classificação» a que recebe a etapa do ENEM e a banca de importação.
obter_fase_classificacao() {
    FASE_CLASSIFICACAO_ID=$(id_do_tipo_de_fase IMPORTACAO_NOTAS_INEP)
    if [ -z "$FASE_CLASSIFICACAO_ID" ]; then
        criar_o_tipo_de_fase_da_importacao
        FASE_CLASSIFICACAO_ID=$(id_do_tipo_de_fase IMPORTACAO_NOTAS_INEP)
    fi
    FASE_DO_CALCULO_ID=$(id_do_tipo_de_fase CLASSIFICACAO)
    exigir_id "FASE_CLASSIFICACAO_ID" "$FASE_CLASSIFICACAO_ID"
    exigir_id "FASE_DO_CALCULO_ID" "$FASE_DO_CALCULO_ID"
}

# O tipo da banca que avalia a classificação não vem na semente: é cadastro da administração.
banca_da_avaliacao_da_classificacao() {
    local codigo=BANCA_AVALIACAO_CLASSIFICACAO existente
    existente=$(api_get "/api/configuracao/tipos-banca?limit=100" \
        | jq -r --arg c "$codigo" '.[] | select((.codigo | if type == "object" then .codigo else . end) == $c) | .id')
    if [ -z "$existente" ]; then
        api_sem_ajuste_da_classificacao POST /api/configuracao/admin/tipos-banca "$(jq -nc --arg c "$codigo" '{
            codigo: $c, nome: "Banca de avaliação da classificação", papel: "AVALIA_O_MERITO",
            exigeDuasOuMaisBancas: false, encerraRecursoNaPrimeiraInstancia: false,
            tiposDeDecisaoJulgados: ["CLASSIFICACAO"]}')" >/dev/null || return 1
    fi
    banca_requerida "$codigo" | jq -c '.regraDeDeliberacao = {modo: "ATO_INDIVIDUAL", integrantes: 3, suplentes: 0}'
}

cronograma_calculavel() {
    local pedido="$1" fim_da_importacao inicio_do_resultado inicio fim avaliacao recursos
    fim_da_importacao=$(jq -r --arg id "$FASE_CLASSIFICACAO_ID" '.[] | select(.tipoFaseId == $id) | .fim' <<< "$pedido")
    inicio_do_resultado=$(jq -r --arg id "$FASE_RESULTADO_ID" '.[] | select(.tipoFaseId == $id) | .inicio' <<< "$pedido")
    inicio=$(TZ=America/Belem date -d "$fim_da_importacao + 1 second" +%Y-%m-%dT%H:%M:%S-03:00) || return 1
    fim=$(TZ=America/Belem date -d "$inicio_do_resultado - 1 second" +%Y-%m-%dT%H:%M:%S-03:00) || return 1
    avaliacao=$(banca_da_avaliacao_da_classificacao) || return 1
    recursos=$(banca_requerida BANCA_ANALISE_RECURSOS) || return 1
    jq -ce --arg importacao "$FASE_CLASSIFICACAO_ID" --arg calculo "$FASE_DO_CALCULO_ID" --arg resultado "$FASE_RESULTADO_ID" \
        --arg inicio "$inicio" --arg fim "$fim" --argjson avaliacao "$avaliacao" --argjson recursos "$recursos" '
        map(
            if .tipoFaseId == $importacao then
                ., (. + {tipoFaseId: $calculo, inicio: $inicio, fim: $fim, bancasRequeridas: []})
            elif .tipoFaseId == $resultado then
                del(.regraDeHomologacao) + {
                    bancasRequeridas: [$avaliacao, $recursos],
                    tiposDeDecisao: ["CLASSIFICACAO"],
                    regraRecurso: (.regraRecurso + {procedimentos: [
                        {tipoDeDecisao: "CLASSIFICACAO", regraCodigo: "PROCEDIMENTO_RECURSO_RECALCULO", regraVersao: "v1"}]})
                }
            else . end)
        | to_entries | map(.value + {ordem: (.key + 1)})' <<< "$pedido"
}

ajuste_do_pedido() {
    case "$1" in
        */etapas) jq -c 'map(.faseCodigo = "IMPORTACAO_NOTAS_INEP")' <<< "$2" ;;
        */cronograma-fases) cronograma_calculavel "$2" ;;
        */preenchimento-das-vagas)
            jq -c '.regraDoMomentoDoRemanejamento.codigo = "REMANEJAMENTO_DEPOIS_DA_SEGUNDA_OPCAO"' <<< "$2"
            ;;
        */classificacao) jq -c '.regraOrdemAlocacaoVersao = "v2"' <<< "$2" ;;
        *) printf '%s' "$2" ;;
    esac
}

api() {
    if [ "$1" = PUT ] && [ -n "${3:-}" ]; then
        local corpo
        corpo=$(ajuste_do_pedido "$2" "$3") || return 1
        set -- "$1" "$2" "$corpo"
    fi
    api_sem_ajuste_da_classificacao "$@"
}

# Sem homologação das inscrições não há motivo de homologação a escolher.
escolher_motivo_da_homologacao() { :; }
