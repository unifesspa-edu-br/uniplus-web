import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { stripVTControlCharacters } from 'node:util';
import type { FormatoPermitidoCodigo } from '@uniplus/shared-data/selecao';
import { SENHA_DAS_PERSONAS } from './credenciais';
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
  readonly formatosPermitidos?: readonly {
    readonly formato: `${FormatoPermitidoCodigo}`;
    readonly tamanhoMaximoBytesMax: number | null;
  }[];
}

export interface AjustesDoRoteiro {
  readonly fimDaInscricaoEmMinutos?: number;
  readonly documentosExigidos?: readonly DocumentoExigidoAjustado[];
}

export interface OpcoesDoProcessoComDocumentos {
  readonly nome: string;
  readonly identificador: string;
  readonly fimDaInscricaoEmMinutos?: number;
  readonly documentos: readonly DocumentoExigidoAjustado[];
}

const EXECUCAO_COM_AJUSTES = `set -euo pipefail
source "$1"
eval "$(declare -f api | sed '1s/^api /api_do_roteiro /')"
api() {
    if [ "$1" = PUT ] && [[ "$2" == */cronograma-fases ]] && jq -e '.fimDaInscricaoEmMinutos != null' <<< "$AJUSTES_DO_ROTEIRO" >/dev/null; then
        local fim_curto minutos
        minutos=$(jq -r '.fimDaInscricaoEmMinutos' <<< "$AJUSTES_DO_ROTEIRO")
        fim_curto=$(TZ=America/Belem date -d "+$minutos minutes" +%Y-%m-%dT%H:%M:%S-03:00)
        set -- "$1" "$2" "$(jq -c --arg fim "$fim_curto" '.[0].fim = $fim' <<< "$3")"
    fi
    if [ "$1" = PUT ] && [[ "$2" == */documentos-exigidos ]] && jq -e '.documentosExigidos != null and (.documentosExigidos | length > 0)' <<< "$AJUSTES_DO_ROTEIRO" >/dev/null; then
        local fases tipos regras
        fases=$(api_get "/api/selecao/processos-seletivos/$PROCESSO_ID")
        tipos=$(api_get "/api/configuracao/tipos-documento?limit=100")
        regras=$(jq -ce --argjson fases "$fases" --argjson tipos "$tipos" '
          [.documentosExigidos[] | . as $pedido |
            ($fases.cronogramaFases | map(select(.codigo == $pedido.faseCodigo))[0].id // error("Fase não encontrada")) as $fase |
            ($tipos | map(select(.codigo == $pedido.codigoDoTipo))[0].id // error("Tipo de documento não encontrado")) as $tipo |
            {forma:"DOCUMENTO",documento:{tipoDocumento:{id:$tipo},momento:{faseId:$fase,etapaId:null,formularioCodigo:$pedido.formularioCodigo},aplicabilidade:{tipo:"GERAL",condicoes:[]},indeferimento:{obrigatorio:true,consequenciaDoDescumprimento:"ELIMINA_DO_PROCESSO",basesLegais:[{referencia:"Edital sintético de teste",abrangencia:"INTERNA_EDITAL",situacao:"RESOLVIDO",observacao:null}]},requisitos:{formatosPermitidos:($pedido.formatosPermitidos // "QUALQUER"),tamanhoMaximoBytes:null,prazoDeEmissao:{escolha:"SEM_PRAZO"},validade:{escolha:"NAO_EXIGE_DOCUMENTO_VALIDO"},modelo:null}}}]' <<< "$AJUSTES_DO_ROTEIRO")
        set -- "$1" "$2" "$(jq -c --argjson regras "$regras" '. + $regras' <<< "$3")"
    fi
    api_do_roteiro "$@"
}
main`;

export function rodarRoteiroComAjustes(
  caminho: string,
  ajustes: AjustesDoRoteiro,
  env: NodeJS.ProcessEnv,
  timeoutMs: number,
): Promise<string> {
  if (ajustes.fimDaInscricaoEmMinutos === undefined && !ajustes.documentosExigidos?.length)
    return rodarRoteiroDeProcesso('bash', [caminho], env, timeoutMs);
  return rodarRoteiroDeProcesso(
    'bash',
    ['-c', EXECUCAO_COM_AJUSTES, 'bash', caminho],
    { ...env, AJUSTES_DO_ROTEIRO: JSON.stringify(ajustes) },
    timeoutMs,
  );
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
      fimDaInscricaoEmMinutos: opcoes.fimDaInscricaoEmMinutos,
    },
    ambienteDoProcesso(opcoes, identificador),
    600_000,
  );
}
