interface AndamentoDaPagina {
  /** Um documento está sendo enviado ou removido. */
  readonly comDocumento: boolean;
  /** A última leitura do formulário falhou, e a página oferece repeti-la. */
  readonly comFalha: boolean;
  readonly aceitaRascunho: boolean;
  /** Na última seção o formulário também pode ser enviado. */
  readonly podeEnviar: boolean;
}

/** Por que os botões de salvar e de enviar esperam, dito com o nome dos que estão na tela. */
export function motivoDoBloqueio(andamento: AndamentoDaPagina): string {
  const acao = acaoQueEspera(andamento);
  if (andamento.comDocumento) {
    return `Aguarde o documento terminar de ser enviado ou removido para ${acao}.`;
  }
  return andamento.comFalha
    ? `Para ${acao}, use antes «Tentar novamente».`
    : `Aguarde a atualização do formulário para ${acao}.`;
}

function acaoQueEspera({ aceitaRascunho, podeEnviar }: AndamentoDaPagina): string {
  if (!aceitaRascunho) return 'enviar o formulário';
  return podeEnviar ? 'salvar o rascunho ou enviar o formulário' : 'salvar o rascunho';
}
