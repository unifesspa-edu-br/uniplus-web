import type { HttpResourceRequest } from '@angular/common/http';
import { RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA, STATUS_HTTP } from '@uniplus/shared-core/http';
import type { ProblemDetails, SituacaoDaLista } from '@uniplus/shared-core/http';
import {
  SOMENTE_AS_MENSAGENS_DA_API,
  recusaVista,
  type RecusaDoCampo,
} from '@uniplus/shared-ui/components';

/** A leitura cuja recusa por falta de permissão não tira a pessoa da tela. */
export function comRecusaNaTela(pedido: HttpResourceRequest): HttpResourceRequest {
  pedido.context?.set(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA, true);
  return pedido;
}

/** O que a página mostra abaixo do que a pessoa escolhe. */
export type VistaDaLista = 'recusada' | 'nao-encontrado' | 'sem-acesso' | 'lista';

export function vistaDaLista(
  situacao: SituacaoDaLista,
  problema: ProblemDetails | null,
): VistaDaLista {
  if (problema?.status === STATUS_HTTP.RECUSA_DE_NEGOCIO) return 'recusada';
  if (situacao.estado === 'nao-encontrado') return 'nao-encontrado';
  if (situacao.estado === 'acesso-negado') return 'sem-acesso';
  return 'lista';
}

/** Os motivos da recusa 422, todos e na ordem da API; vazio quando não houve recusa dela. */
export function recusasDaConsulta(problema: ProblemDetails | null): readonly RecusaDoCampo[] {
  if (problema?.status !== STATUS_HTTP.RECUSA_DE_NEGOCIO) return [];
  return recusaVista({ problema, incerta: false }, {}, SOMENTE_AS_MENSAGENS_DA_API).gerais;
}

/** O motivo da falha que se pode tentar de novo; `null` quando não há o que repetir. */
export function falhaDaConsulta(
  situacao: SituacaoDaLista,
  problema: ProblemDetails | null,
): string | null {
  if (situacao.estado !== 'falha') return null;
  if (problema?.status === STATUS_HTTP.RECUSA_DE_NEGOCIO) return null;
  return situacao.mensagem;
}
