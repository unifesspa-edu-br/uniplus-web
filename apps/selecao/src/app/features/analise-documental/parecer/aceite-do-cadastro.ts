import { ResultadoDaAnaliseCodigo, type ParecerVigenteDto } from '@uniplus/shared-data/selecao';
import type { ProblemDetails, ProblemValidationError } from '@uniplus/shared-core/http';

import type { DocumentoADecidir } from '../../comum-das-bancas/documento-a-decidir';
import { todosAceitos } from '../../comum-das-bancas/situacao-dos-documentos';
import type { ValoresDoParecer } from './formulario-do-parecer';

const NAO_INFORMADO = 'uniplus.validacao.obrigatorio';
const NAO_CABE = 'parecer_da_banca.aceite_com_exigencia_nao_atendida';

/**
 * Se o parecer leva o motivo e o texto do aceite, para um conjunto de decisões. O aceite cabe
 * quando as exigências do edital ficam atendidas, o que só a API calcula: com documento não
 * aceito, a tela só sabe pela resposta dela a essas mesmas decisões.
 */
export interface RespostaDoAceite {
  readonly decisoes: string;
  readonly cabe: boolean;
}

interface Decisao {
  readonly itemId: string;
  readonly resultado: string;
}

function chaveDas(decisoes: readonly Decisao[]): string {
  return decisoes
    .map(({ itemId, resultado }) => `${itemId}:${resultado}`)
    .sort()
    .join(' ');
}

export function respostaDoAceite(
  decisoes: readonly Decisao[],
  cabe: boolean | null,
): RespostaDoAceite | null {
  return cabe === null ? null : { decisoes: chaveDas(decisoes), cabe };
}

export function respostaDoVigente(
  vigente: ParecerVigenteDto | null | undefined,
): RespostaDoAceite | null {
  if (!vigente) return null;
  return respostaDoAceite(vigente.itens, vigente.resultado === ResultadoDaAnaliseCodigo.DEFERIDA);
}

/** Sem resposta da API para as decisões em tela, o aceite só cabe com todos aceitos. */
export function aceiteCabe(
  resposta: RespostaDoAceite | null,
  documentos: readonly DocumentoADecidir[],
  valores: ValoresDoParecer,
): boolean {
  const emTela = documentos.map(({ itemId }) => ({
    itemId,
    resultado: valores.documentos[itemId]?.resultado ?? '',
  }));
  return resposta?.decisoes === chaveDas(emTela)
    ? resposta.cabe
    : todosAceitos(documentos, valores.documentos);
}

export function ehCampoDoAceite(campo: string): campo is 'motivoFavoravelId' | 'textoDoAceite' {
  return campo === 'motivoFavoravelId' || campo === 'textoDoAceite';
}

function diz(causa: ProblemValidationError): boolean | null {
  if (causa.code.endsWith(NAO_CABE)) return false;
  return causa.code === NAO_INFORMADO ? true : null;
}

/** O que a recusa responde sobre o aceite; nulo quando ela não trata disso. */
export function aceiteSegundoARecusa(problema: ProblemDetails | null | undefined): boolean | null {
  const causas = (problema?.errors ?? []).filter((causa) => ehCampoDoAceite(causa.field ?? ''));
  const respostas = causas.map(diz);
  if (respostas.includes(false)) return false;
  return respostas.includes(true) ? true : null;
}
