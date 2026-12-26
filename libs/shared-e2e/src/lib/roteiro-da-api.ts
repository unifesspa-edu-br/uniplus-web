import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { stripVTControlCharacters } from 'node:util';
import type {
  DefinirFormularioRequest,
  DefinirItensDoFormularioRequest,
  FormatoPermitidoCodigo,
} from '@uniplus/shared-data/selecao';
import { SENHA_DAS_PERSONAS } from './credenciais';
import type { JsonDaApi } from './json-da-api';
import { OPERADOR_DO_ROTEIRO, garantirOperadorDoRoteiro } from './simulacao-real';

export function caminhoDoRoteiro(
  variavel: 'E2E_ROTEIRO_DO_PROCESSO' | 'E2E_ROTEIRO_DAS_NOTAS_DO_ENEM',
): string {
  const caminho = process.env[variavel];
  if (!caminho?.trim()) {
    throw new Error(`Defina ${variavel} com o caminho do roteiro correspondente da main da API.`);
  }
  return caminho;
}

const ID_DO_PROCESSO = /PROCESSO_ID=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/;

function identificarProcessoCriado(saida: string): string {
  const id = ID_DO_PROCESSO.exec(saida)?.[1];
  if (id === undefined) {
    throw new Error(
      `O roteiro terminou sem informar o PROCESSO_ID.\n${saida.trim().split('\n').slice(-6).join('\n')}`,
    );
  }
  return id;
}

function verificarExecucaoDoRoteiro(
  execucao: { status: number | null; signal: NodeJS.Signals | null },
  saida: string,
): void {
  if (execucao.status !== 0) {
    throw new Error(
      `O roteiro terminou com status ${String(execucao.status ?? execucao.signal)}.\n${saida.trim().split('\n').slice(-12).join('\n')}`,
    );
  }
}

function executarRoteiro(
  comando: string,
  argumentos: readonly string[],
  env: NodeJS.ProcessEnv,
  timeoutMs: number,
) {
  return spawnSync(comando, argumentos, {
    env: { ...env, ADMIN_USER: OPERADOR_DO_ROTEIRO },
    encoding: 'utf-8',
    timeout: timeoutMs,
    maxBuffer: 32 * 1024 * 1024,
  });
}

/**
 * Roda um roteiro da uniplus-api e devolve o id do processo que ele criou, lido da saída do próprio
 * roteiro: localizar o processo pela listagem do banco compartilhado pode achar outro de mesmo nome.
 * O roteiro escreve o andamento e a recusa da API no stderr, sem token nem senha, e a falha leva o
 * fim desse registro na mensagem. O roteiro roda como `OPERADOR_DO_ROTEIRO`, que recebe antes os
 * perfis de que ele precisa.
 */
export async function rodarRoteiroDeProcesso(
  comando: string,
  argumentos: readonly string[],
  env: NodeJS.ProcessEnv,
  timeoutMs: number,
): Promise<string> {
  await garantirOperadorDoRoteiro();
  const execucao = executarRoteiro(comando, argumentos, env, timeoutMs);
  const saida = stripVTControlCharacters(`${execucao.stdout}\n${execucao.stderr}`);
  verificarExecucaoDoRoteiro(execucao, saida);
  return identificarProcessoCriado(saida);
}

export interface DocumentoExigidoAjustado {
  readonly codigoDoTipo: string;
  readonly formularioCodigo: string;
  readonly faseCodigo: string;
  /** O grupo do formulário por cuja ocorrência o documento se repete. */
  readonly grupoDoFormularioParaRepeticao?: string;
  /** Sem o arquivo, a inscrição segue; sem a marca, o documento é obrigatório e elimina. */
  readonly facultativo?: boolean;
  /** Dos documentos com o mesmo valor aqui, basta enviar um. */
  readonly conjuntoEmQueBastaUm?: string;
  readonly formatosPermitidos?: readonly {
    readonly formato: `${FormatoPermitidoCodigo}`;
    readonly tamanhoMaximoBytesMax: number | null;
  }[];
  /**
   * Quando informadas, o documento só é pedido a quem as atende: as da mesma cláusula valem juntas, e
   * basta uma cláusula. Sem elas, é pedido a todos.
   */
  readonly condicoes?: readonly {
    readonly clausula: number;
    readonly dado: string;
    readonly operador: 'IGUAL';
    readonly valor: string;
  }[];
}

/** Um formulário que o processo declara além dos do roteiro, na fase de código dado. */
export interface FormularioAcrescentado {
  readonly codigo: string;
  readonly faseCodigo: string;
  readonly formulario: Omit<JsonDaApi<DefinirFormularioRequest>, 'faseId'>;
  readonly itens: JsonDaApi<DefinirItensDoFormularioRequest>;
}

export interface AjustesDoRoteiro {
  readonly fimDaInscricaoEmMinutos?: number;
  /** Mantém a classificação aberta para os testes após o encerramento da inscrição. */
  readonly faseDeClassificacaoAbertaPorHoras?: number;
  readonly documentosExigidos?: readonly DocumentoExigidoAjustado[];
  readonly formulariosAcrescentados?: readonly FormularioAcrescentado[];
}

export interface OpcoesDoProcessoComDocumentos {
  readonly nome: string;
  readonly identificador: string;
  readonly fimDaInscricaoEmMinutos?: number;
  readonly documentos: readonly DocumentoExigidoAjustado[];
  readonly formulariosAcrescentados?: readonly FormularioAcrescentado[];
}

export const EXECUCAO_COM_AJUSTES = `set -euo pipefail
source "$1"
eval "$(declare -f api | sed '1s/^api /api_do_roteiro /')"
acrescentar_formulario() {
    local processo="$1" pedido="$2" codigo fase caminho
    codigo=$(jq -r '.codigo' <<< "$pedido")
    fase=$(jq -r --argjson pedido "$pedido" '.cronogramaFases | map(select(.codigo == $pedido.faseCodigo))[0].id // error("Fase do formulário não encontrada")' <<< "$processo") || return 1
    caminho="/api/selecao/admin/processos-seletivos/$PROCESSO_ID/formularios/$codigo"
    api_do_roteiro PUT "$caminho" "$(jq -c --arg fase "$fase" '.formulario + {faseId: $fase}' <<< "$pedido")" >/dev/null || return 1
    api_do_roteiro PUT "$caminho/itens" "$(jq -c '.itens' <<< "$pedido")" >/dev/null
}
acrescentar_formularios() {
    local pedidos pedido processo
    mapfile -t pedidos < <(jq -c '.formulariosAcrescentados // [] | .[]' <<< "$AJUSTES_DO_ROTEIRO")
    [ "\${#pedidos[@]}" -gt 0 ] || return 0
    processo=$(api_get "/api/selecao/processos-seletivos/$PROCESSO_ID")
    for pedido in "\${pedidos[@]}"; do
        acrescentar_formulario "$processo" "$pedido" || return 1
    done
}
api() {
    if [ "$1" = PUT ] && [[ "$2" == */cronograma-fases ]] && jq -e '.fimDaInscricaoEmMinutos != null' <<< "$AJUSTES_DO_ROTEIRO" >/dev/null; then
        local fim_curto minutos
        minutos=$(jq -r '.fimDaInscricaoEmMinutos' <<< "$AJUSTES_DO_ROTEIRO")
        fim_curto=$(TZ=America/Belem date -d "+$minutos minutes" +%Y-%m-%dT%H:%M:%S-03:00)
        if jq -e '.faseDeClassificacaoAbertaPorHoras != null' <<< "$AJUSTES_DO_ROTEIRO" >/dev/null; then
            local inicio_classificacao fim_classificacao horas cronograma
            [ -n "\${FASE_CLASSIFICACAO_ID:-}" ] || { echo "ID da fase de classificação não informado." >&2; return 1; }
            horas=$(jq -r '.faseDeClassificacaoAbertaPorHoras' <<< "$AJUSTES_DO_ROTEIRO")
            inicio_classificacao=$(TZ=America/Belem date -d "$fim_curto + 1 second" +%Y-%m-%dT%H:%M:%S-03:00)
            fim_classificacao=$(TZ=America/Belem date -d "$fim_curto + $horas hours" +%Y-%m-%dT%H:%M:%S-03:00)
            cronograma=$(jq -ce --arg fim "$fim_curto" --arg id "$FASE_CLASSIFICACAO_ID" --arg inicio "$inicio_classificacao" --arg fim_classificacao "$fim_classificacao" 'if any(.[]; .tipoFaseId == $id) then .[0].fim = $fim | map(if .tipoFaseId == $id then .inicio = $inicio | .fim = $fim_classificacao else . end) else error("Fase de classificação não encontrada") end' <<< "$3") || return 1
            set -- "$1" "$2" "$cronograma"
        else
            set -- "$1" "$2" "$(jq -c --arg fim "$fim_curto" '.[0].fim = $fim' <<< "$3")"
        fi
    fi
    if [ "$1" = PUT ] && [[ "$2" == */documentos-exigidos ]]; then
        acrescentar_formularios || return 1
    fi
    if [ "$1" = PUT ] && [[ "$2" == */documentos-exigidos ]] && jq -e '.documentosExigidos != null and (.documentosExigidos | length > 0)' <<< "$AJUSTES_DO_ROTEIRO" >/dev/null; then
        local fases tipos regras
        fases=$(api_get "/api/selecao/processos-seletivos/$PROCESSO_ID")
        tipos=$(api_get "/api/configuracao/tipos-documento?limit=100")
        regras=$(jq -ce --argjson fases "$fases" --argjson tipos "$tipos" '
          [.documentosExigidos[] | . as $pedido |
            ($fases.cronogramaFases | map(select(.codigo == $pedido.faseCodigo))[0].id // error("Fase não encontrada")) as $fase |
            ($tipos | map(select(.codigo == $pedido.codigoDoTipo))[0].id // error("Tipo de documento não encontrado")) as $tipo |
            {conjunto:$pedido.conjuntoEmQueBastaUm,forma:"DOCUMENTO",grupoDoFormularioParaRepeticao:$pedido.grupoDoFormularioParaRepeticao,documento:{tipoDocumento:{id:$tipo},momento:{faseId:$fase,etapaId:null,formularioCodigo:$pedido.formularioCodigo},aplicabilidade:{tipo:(if $pedido.condicoes then "CONDICIONAL" else "GERAL" end),condicoes:($pedido.condicoes // [])},indeferimento:{obrigatorio:($pedido.facultativo != true),consequenciaDoDescumprimento:(if $pedido.facultativo then null else "ELIMINA_DO_PROCESSO" end),basesLegais:[{referencia:"Edital sintético de teste",abrangencia:"INTERNA_EDITAL",situacao:"RESOLVIDO",observacao:null}]},requisitos:{formatosPermitidos:($pedido.formatosPermitidos // "QUALQUER"),tamanhoMaximoBytes:null,prazoDeEmissao:{escolha:"SEM_PRAZO"},validade:{escolha:"NAO_EXIGE_DOCUMENTO_VALIDO"},modelo:null}}}] |
          map(select(.conjunto == null) | del(.conjunto)) + (map(select(.conjunto != null)) | group_by(.conjunto) |
            map({forma:"QUANTIDADE_MINIMA_DE_ITENS",cardinalidade:{quantidadeMinima:1},indeferimento:{consequenciaDoDescumprimento:"ELIMINA_DO_PROCESSO",basesLegais:.[0].documento.indeferimento.basesLegais},itens:map(del(.conjunto) | .documento.indeferimento.consequenciaDoDescumprimento = null)}))' <<< "$AJUSTES_DO_ROTEIRO")
        set -- "$1" "$2" "$(jq -c --argjson regras "$regras" '. + $regras' <<< "$3")"
    fi
    api_do_roteiro "$@"
}
main`;

function validarAjustes(ajustes: AjustesDoRoteiro): void {
  if (
    ajustes.faseDeClassificacaoAbertaPorHoras !== undefined &&
    ajustes.fimDaInscricaoEmMinutos === undefined
  )
    throw new Error('O ajuste da classificação exige o fim da inscrição em minutos.');
}

function semAjustes(ajustes: AjustesDoRoteiro): boolean {
  return (
    ajustes.fimDaInscricaoEmMinutos === undefined &&
    !ajustes.documentosExigidos?.length &&
    !ajustes.formulariosAcrescentados?.length
  );
}

export function rodarRoteiroComAjustes(
  caminho: string,
  ajustes: AjustesDoRoteiro,
  env: NodeJS.ProcessEnv,
  timeoutMs: number,
): Promise<string> {
  validarAjustes(ajustes);
  if (semAjustes(ajustes)) return rodarRoteiroDeProcesso('bash', [caminho], env, timeoutMs);
  const argumentos = ['-c', EXECUCAO_COM_AJUSTES, 'bash', caminho];
  const ambiente = { ...env, AJUSTES_DO_ROTEIRO: JSON.stringify(ajustes) };
  return rodarRoteiroDeProcesso('bash', argumentos, ambiente, timeoutMs);
}

function ambienteDoProcesso(
  opcoes: OpcoesDoProcessoComDocumentos,
  identificador: string,
): NodeJS.ProcessEnv {
  return {
    ...process.env,
    ADMIN_PASS: SENHA_DAS_PERSONAS,
    IDENTIFICADOR_PROCESSO: identificador,
    NOME_PROCESSO: `${opcoes.nome} ${identificador}`,
  };
}

export function criarProcessoComDocumentosNaInscricao(
  opcoes: OpcoesDoProcessoComDocumentos,
): Promise<string> {
  const identificador = `${opcoes.identificador}-${randomUUID()}`;
  return rodarRoteiroComAjustes(
    caminhoDoRoteiro('E2E_ROTEIRO_DO_PROCESSO'),
    {
      documentosExigidos: opcoes.documentos,
      formulariosAcrescentados: opcoes.formulariosAcrescentados,
      fimDaInscricaoEmMinutos: opcoes.fimDaInscricaoEmMinutos,
    },
    ambienteDoProcesso(opcoes, identificador),
    600_000,
  );
}
