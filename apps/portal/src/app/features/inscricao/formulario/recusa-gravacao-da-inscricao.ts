import { type ApiFailure, type ProblemI18nService } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_PROBLEM_CODES } from '@uniplus/shared-core/idempotency';

import {
  ANUNCIO_DA_RECUSA_GERAL,
  ORIENTACAO_DA_GRAVACAO_INCERTA,
  RecusaGeral,
  TITULO_DA_GRAVACAO_INCERTA,
  TITULO_DA_RECUSA,
} from './gravacao-da-inscricao.tipo';
import { juntarTextos } from './recusas-da-inscricao';

const ORIENTACAO_DO_ENVIO_EM_PROCESSAMENTO =
  'O envio anterior ainda está sendo processado. Para repetir o mesmo envio, selecione “Enviar inscrição” sem alterar as respostas.';

/** Na falha ambígua a causa não diz se algo foi gravado: a orientação de gravação incerta acompanha-a. */
export function recusaGeralComCausa(causa: string, ambigua: boolean): RecusaGeral {
  if (!ambigua) return { titulo: TITULO_DA_RECUSA, texto: causa };
  return {
    titulo: TITULO_DA_GRAVACAO_INCERTA,
    texto: juntarTextos([causa, ORIENTACAO_DA_GRAVACAO_INCERTA]) ?? ORIENTACAO_DA_GRAVACAO_INCERTA,
  };
}

/**
 * Com causa geral, o leitor de tela a ouve: na falha ambígua, o anúncio é o da gravação incerta; nas
 * demais, o das recusas de campo, quando há, seguido da indicação de ler a mensagem geral.
 */
export function anuncioDaRecusa(total: number, comCausaGeral: boolean, ambigua: boolean): string {
  if (!comCausaGeral) return anuncioDasRecusasDeCampo(total);
  if (ambigua) return `${TITULO_DA_GRAVACAO_INCERTA}. Leia a mensagem de recusa e tente de novo.`;
  if (total === 0) return ANUNCIO_DA_RECUSA_GERAL;
  return `${anuncioDasRecusasDeCampo(total)} Leia também a mensagem de recusa.`;
}

export function anuncioDasRecusasDeCampo(total: number): string {
  return total === 1
    ? 'Uma resposta foi recusada. Corrija e tente de novo.'
    : `${total} respostas foram recusadas. Corrija e tente de novo.`;
}

export function recusarSemOndeApontar(
  falha: ApiFailure,
  ambigua: boolean,
  problemas: ProblemI18nService,
  enviando: boolean,
): RecusaGeral {
  if (!ambigua) return { titulo: TITULO_DA_RECUSA, texto: problemas.resolve(falha.problem).title };
  const processamento = falha.problem.code === IDEMPOTENCY_PROBLEM_CODES.PROCESSING_CONFLICT;
  const texto =
    processamento && enviando
      ? ORIENTACAO_DO_ENVIO_EM_PROCESSAMENTO
      : ORIENTACAO_DA_GRAVACAO_INCERTA;
  return { titulo: TITULO_DA_GRAVACAO_INCERTA, texto, orientacaoGerada: true };
}

export function recusaAposLeitura(
  recusa: RecusaGeral | null,
  aceitaEnvio: boolean,
): RecusaGeral | null {
  return aceitaEnvio || !recusa?.orientacaoGerada ? recusa : null;
}
