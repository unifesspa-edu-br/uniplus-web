import { type ApiFailure, type ProblemI18nService } from '@uniplus/shared-core/http';
import { SituacaoInscricaoCodigo } from '@uniplus/shared-data/selecao';
import {
  CODIGO_ESPERA_ESGOTADA,
  IDEMPOTENCY_PROBLEM_CODES,
} from '@uniplus/shared-core/idempotency';

import {
  ANUNCIO_DA_RECUSA_GERAL,
  ORIENTACAO_DA_GRAVACAO_INCERTA,
  Operacao,
  RecusaGeral,
  SituacaoRelida,
  TentativaDeGravacao,
  TITULO_DA_GRAVACAO_INCERTA,
  TITULO_DA_RECUSA,
} from './gravacao-da-inscricao.tipo';
import { juntarTextos } from './recusas-da-inscricao';

const ORIENTACAO_DO_ENVIO_EM_PROCESSAMENTO =
  'O envio anterior ainda está sendo processado. Para repetir o mesmo envio, envie novamente sem alterar as respostas.';

export const ENVIO_NAO_GRAVADO = 'Este envio não foi gravado. Outra operação estava em andamento.';
export const SITUACAO_NAO_CONSULTADA =
  'Não conseguimos consultar a situação atual. Recarregue a página antes de continuar.';
export const RECUSA_ESPERA_ESGOTADA: RecusaGeral = {
  titulo: TITULO_DA_RECUSA,
  texto: ENVIO_NAO_GRAVADO,
};
export const RECUSA_ESPERA_SEM_SITUACAO: RecusaGeral = {
  titulo: TITULO_DA_RECUSA,
  texto: juntarTextos([ENVIO_NAO_GRAVADO, SITUACAO_NAO_CONSULTADA]) ?? ENVIO_NAO_GRAVADO,
};

export function esperaEsgotada(falha: ApiFailure, operacao: Operacao | null): boolean {
  return (
    operacao === 'enviando' && falha.status === 503 && falha.problem.code === CODIGO_ESPERA_ESGOTADA
  );
}

const CORRECAO_NAO_CONFIRMADA =
  'Não conseguimos confirmar esta correção. Confira o comprovante do último envio.';
const REVISAR_CORRECAO = 'Revise as respostas antes de enviar uma correção.';
export function recusaDoPrazoDoEnvio(reenvio: boolean): RecusaGeral {
  const verbo = reenvio ? 'reenviar' : 'enviar';
  const orientacao = reenvio
    ? 'Sua inscrição vale como está no seu comprovante.'
    : 'Confira o comprovante da última inscrição enviada.';
  return { titulo: TITULO_DA_RECUSA, texto: `O prazo para ${verbo} terminou. ${orientacao}` };
}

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

function confirmada(tentativa: TentativaDeGravacao, relida: SituacaoRelida): boolean {
  if (!relida.inscricao) return false;
  if (tentativa.correcao && tentativa.operacao === 'enviando')
    return (
      tentativa.numeroDoComprovante !== null &&
      relida.numeroDoComprovante !== null &&
      relida.numeroDoComprovante > tentativa.numeroDoComprovante
    );
  if (relida.inscricao.eTag === tentativa.eTag) return false;
  return (
    tentativa.operacao === 'salvando' ||
    relida.inscricao.situacao.codigo !== SituacaoInscricaoCodigo.RASCUNHO
  );
}

function recusaDaCorrecao(recusa: RecusaGeral | null): RecusaGeral {
  const causa =
    recusa?.orientacaoGerada &&
    recusa.texto !== ORIENTACAO_DO_ENVIO_EM_PROCESSAMENTO &&
    recusa.texto !== REVISAR_CORRECAO
      ? null
      : (recusa?.texto ?? null);
  return {
    titulo: TITULO_DA_GRAVACAO_INCERTA,
    texto: juntarTextos([CORRECAO_NAO_CONFIRMADA, causa]) ?? CORRECAO_NAO_CONFIRMADA,
  };
}

function recusaAposLeitura(
  tentativa: TentativaDeGravacao,
  relida: SituacaoRelida,
  recusa: RecusaGeral | null,
): RecusaGeral | null {
  const mudou = relida.inscricao?.eTag !== tentativa.eTag;
  if (recusa && recusa.texto === ORIENTACAO_DO_ENVIO_EM_PROCESSAMENTO && mudou)
    recusa = { ...recusa, texto: REVISAR_CORRECAO, orientacaoGerada: false };
  if (tentativa.correcao && tentativa.operacao === 'enviando') return recusaDaCorrecao(recusa);
  return relida.aceitaEnvio || !recusa?.orientacaoGerada ? recusa : null;
}

export function resultadoDaGravacaoSemResposta(
  tentativa: TentativaDeGravacao,
  relida: SituacaoRelida,
  recusa: RecusaGeral | null,
): { confirmada: boolean; recusa: RecusaGeral | null } {
  const houveConfirmacao = confirmada(tentativa, relida);
  return {
    confirmada: houveConfirmacao,
    recusa: houveConfirmacao ? null : recusaAposLeitura(tentativa, relida, recusa),
  };
}
