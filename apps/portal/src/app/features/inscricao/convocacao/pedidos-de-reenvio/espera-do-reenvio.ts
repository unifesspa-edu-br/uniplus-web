/** O que corre no formulário que os pedidos dividem, visto do botão de um deles. */
export interface AndamentoNoFormulario {
  readonly pedidoId: string;
  /** O pedido cujo reenvio espera a resposta. */
  readonly emCurso: string | null;
  /** O pedido cujo reenvio ficou sem resposta. */
  readonly semConfirmacao: string | null;
  /** Um arquivo está sendo enviado ou removido. */
  readonly comArquivo: boolean;
  /** O formulário está sendo lido de novo, ou falta ler a versão nova dele. */
  readonly desatualizado: boolean;
  /** A última leitura do formulário falhou, e a tela oferece repeti-la. */
  readonly comFalha: boolean;
}

/** Por que o botão de um pedido espera; nulo quando nada no formulário o impede. */
export function esperaDoReenvio(andamento: AndamentoNoFormulario): string | null {
  const { pedidoId, emCurso, semConfirmacao } = andamento;
  if (emCurso !== null) {
    return emCurso === pedidoId
      ? 'Reenviando os itens. Aguarde.'
      : 'Aguarde o fim do reenvio do outro pedido.';
  }
  // Repetir o reenvio sem resposta não depende do formulário: manda de novo exatamente o mesmo.
  if (semConfirmacao === pedidoId) return null;
  if (semConfirmacao !== null) {
    return 'Antes de reenviar este pedido, tente de novo o outro, que ficou sem confirmação.';
  }
  return esperaDaVersao(andamento);
}

function esperaDaVersao(andamento: AndamentoNoFormulario): string | null {
  const { comArquivo, desatualizado, comFalha } = andamento;
  if (comArquivo) return 'Aguarde o arquivo terminar de ser enviado ou removido para reenviar.';
  if (!desatualizado) return null;
  return comFalha
    ? 'Para reenviar, use antes «Tentar novamente».'
    : 'Aguarde a atualização do formulário para reenviar.';
}
