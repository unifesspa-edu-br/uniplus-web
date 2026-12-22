import {
  type ProblemDetails,
  type ProblemValidationError,
  motivoDaRecusa,
} from '@uniplus/shared-core/http';
import type { FormularioApresentadoDoProcessoDto } from '@uniplus/shared-data/selecao';
import type { ErroDoServidor, SimulacaoDoFormulario } from '@uniplus/shared-inscricao/formulario';

import { separarRecusas } from '../formulario/recusas-da-inscricao';
import {
  type RecusaNoFormulario,
  type RecusasPorFormulario,
  recusasPorFormulario,
} from '../formulario/recusas-por-formulario';
import { FORA_DO_PRAZO } from './situacao-do-recurso';

/**
 * As recusas de quem enviou sem conhecer a última versão gravada: outra aba, outro aparelho ou um envio
 * anterior cuja resposta não chegou. A tela lê de novo o que está gravado antes de aceitar outro envio.
 */
export const RECUSAS_POR_VERSAO_ANTERIOR: ReadonlySet<string> = new Set([
  'uniplus.selecao.recurso.precondicao_falhou',
  'uniplus.selecao.recurso.precondicao_requerida',
  'uniplus.selecao.recurso.ja_apresentado',
  'uniplus.selecao.recurso.conflito_de_concorrencia',
]);

type RecusaDeCampo = Pick<ErroDoServidor, 'campo' | 'mensagem'>;

/** O que foi enviado, para ligar cada recusa ao que ela aponta. */
export interface ConteudoEnviado {
  readonly formulario: FormularioApresentadoDoProcessoDto;
  readonly simulacao: SimulacaoDoFormulario;
  /** O nome de cada decisão, na ordem em que foram enviadas; nulo quando a tela não o conhece. */
  readonly nomesDasDecisoes: readonly (string | null)[];
}

/** As recusas de um envio, separadas pelo lugar em que a tela as mostra. */
export interface RecusasDoRecurso {
  readonly foraDoPrazo: boolean;
  /** As que apontam um campo, um grupo ou um termo do formulário. */
  readonly doFormulario: readonly ErroDoServidor[];
  readonly dasDecisoes: readonly string[];
  readonly gerais: readonly string[];
  /** Todas, menos a do prazo, cada uma com o nome do que foi recusado. */
  readonly emTexto: readonly string[];
}

/** Separa todas as recusas do envio, sem perder nenhuma; o texto de cada uma é o da API. */
export function recusasDoRecurso(
  problema: ProblemDetails,
  enviado: ConteudoEnviado,
): RecusasDoRecurso {
  const causas = causasDoProblema(problema);
  const { porCampo, gerais } = separarRecusas(causas.filter((c) => !ehDoPrazo(c)));
  const separadas = { gerais, ...separarPorLugar(porCampo, enviado) };
  return { foraDoPrazo: causas.some(ehDoPrazo), ...recusasPorLugar(separadas) };
}

interface RecusasSeparadas {
  readonly gerais: readonly string[];
  readonly dasDecisoes: readonly string[];
  readonly localizadas: RecusasPorFormulario;
}

function recusasPorLugar({
  gerais,
  dasDecisoes,
  localizadas,
}: RecusasSeparadas): Omit<RecusasDoRecurso, 'foraDoPrazo'> {
  return {
    doFormulario: [...localizadas.porFormulario.values()].flat(),
    dasDecisoes,
    gerais: [...gerais, ...localizadas.gerais.map((r) => r.mensagem)],
    emTexto: [...dasDecisoes, ...localizadas.itens.map(comRotulo), ...gerais],
  };
}

function separarPorLugar(
  porCampo: readonly RecusaDeCampo[],
  enviado: ConteudoEnviado,
): Omit<RecusasSeparadas, 'gerais'> {
  return {
    dasDecisoes: porCampo.filter(ehDaDecisao).map((r) => comNomeDaDecisao(r, enviado)),
    localizadas: localizarNoFormulario(porCampo, enviado),
  };
}

function ehDoPrazo({ code }: { readonly code?: string }): boolean {
  return code === FORA_DO_PRAZO;
}

function localizarNoFormulario(
  recusas: readonly RecusaDeCampo[],
  { formulario, simulacao }: ConteudoEnviado,
): RecusasPorFormulario {
  const foraDasDecisoes = recusas.filter((r) => !ehDaDecisao(r));
  return recusasPorFormulario(foraDasDecisoes, {
    formularios: [formulario],
    documentos: [],
    simulacao,
  });
}

/** A recusa única que não aponta campo vem só na raiz do problema, sem a lista de causas. */
function causasDoProblema(problema: ProblemDetails): readonly ProblemValidationError[] {
  return problema.errors?.length
    ? problema.errors
    : [{ code: problema.code, message: motivoDaRecusa(problema) }];
}

const CAMPO_DAS_DECISOES = /^decisoes(?:\[(\d+)\])?$/;

function ehDaDecisao({ campo }: RecusaDeCampo): boolean {
  return CAMPO_DAS_DECISOES.test(campo);
}

/** A recusa de uma decisão traz a posição dela no envio; a da lista inteira não traz posição. */
function comNomeDaDecisao(
  { campo, mensagem }: RecusaDeCampo,
  { nomesDasDecisoes }: ConteudoEnviado,
): string {
  const posicao = CAMPO_DAS_DECISOES.exec(campo)?.[1];
  const nome = posicao === undefined ? null : nomesDasDecisoes[Number(posicao)];
  return nome ? `${nome}: ${mensagem}` : mensagem;
}

function comRotulo({ rotulo, mensagem }: RecusaNoFormulario): string {
  return rotulo ? `${rotulo}: ${mensagem}` : mensagem;
}
