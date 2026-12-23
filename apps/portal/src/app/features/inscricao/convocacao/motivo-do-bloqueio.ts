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
    ? pedirNovaTentativa(acao)
    : `Aguarde a atualização do formulário para ${acao}.`;
}

/** Por que o botão de desfazer as mudanças nos documentos espera. */
export function motivoParaNaoDesfazer(comFalha: boolean): string {
  return comFalha
    ? pedirNovaTentativa('desfazer as mudanças')
    : 'Aguarde o fim da operação em andamento.';
}

const pedirNovaTentativa = (acao: string): string => `Para ${acao}, use antes «Tentar novamente».`;

function acaoQueEspera({ aceitaRascunho, podeEnviar }: AndamentoDaPagina): string {
  if (!aceitaRascunho) return 'enviar o formulário';
  return podeEnviar ? 'salvar o rascunho ou enviar o formulário' : 'salvar o rascunho';
}
