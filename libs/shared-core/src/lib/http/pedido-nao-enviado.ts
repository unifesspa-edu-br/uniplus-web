import type { ProblemDetails } from './problem-details';

/** Código do pedido que a web não mandou porque o servidor de login não respondeu à renovação. */
export const CODIGO_PEDIDO_NAO_ENVIADO = 'uniplus.client.pedido_nao_enviado';

/** Status «dependência falhou»: o pedido parou na renovação do acesso e não chegou à API. */
export const STATUS_PEDIDO_NAO_ENVIADO = 424;

/** O texto do pedido que não saiu; não é o da falta de resposta do servidor, que já pode ter gravado. */
export const MENSAGEM_PEDIDO_NAO_ENVIADO =
  'O servidor de login não respondeu, e este pedido não foi enviado. Tente de novo em instantes.';

/** A falha de um envio que não saiu: o servidor de login não respondeu à renovação do acesso. */
export function pedidoNaoEnviado(): ProblemDetails {
  return {
    type: 'about:blank',
    title: MENSAGEM_PEDIDO_NAO_ENVIADO,
    status: STATUS_PEDIDO_NAO_ENVIADO,
    code: CODIGO_PEDIDO_NAO_ENVIADO,
    traceId: '',
  };
}

/**
 * Este pedido não chegou a sair da web: a API não o recebeu, então nada foi gravado e o mesmo envio
 * pode ser repetido. A pergunta é feita pelo status e o código que a web cunha, e não pela faixa 4xx,
 * onde a falha sintética cai.
 */
export function ehPedidoNaoEnviado(
  problema: { readonly status?: number | null; readonly code?: string | null } | null | undefined,
): boolean {
  return (
    problema?.status === STATUS_PEDIDO_NAO_ENVIADO && problema.code === CODIGO_PEDIDO_NAO_ENVIADO
  );
}
