import { ehTextoDeFaltaDeResposta } from '@uniplus/shared-core/http';

const SEM_CONFIRMACAO = [
  'Pedido enviado, sem confirmação do anexo',
  'Não foi possível confirmar se o documento foi anexado. Na página do pedido, confira a situação em Documentos e, se o envio não tiver sido concluído, anexe-o por lá.',
] as const;

/**
 * Título e texto da notificação de quando o pedido é enviado e o anexo não dá certo. `falha` é o
 * texto do desfecho, nulo na exceção. Sem resposta, o documento pode ter sido anexado; a falha do
 * armazenamento vem antes da confirmação, e nela ele não foi.
 */
export function avisoDoAnexoDoPedido(
  falha: string | null,
  noArmazenamento: boolean,
): readonly [titulo: string, texto: string] {
  const incerto = falha === null || ehTextoDeFaltaDeResposta(falha);
  if (incerto && !noArmazenamento) return SEM_CONFIRMACAO;
  const motivo = falha === null ? '' : `${falha} `;
  return [
    'Pedido enviado, mas o documento não foi anexado',
    `${motivo}Anexe-o pela página do pedido.`,
  ];
}
