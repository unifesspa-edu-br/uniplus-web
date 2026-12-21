type CampoComNomeDaFase =
  | 'unidadeResponsavelId'
  | 'inicio'
  | 'fim'
  | 'noMesmoMomentoDaAnterior'
  | 'referenciaTemporalDosDados'
  | 'atoCodigo'
  | 'papel';

/** O nome que a tela dá a cada campo da fase: os modelos da tela e o resumo da recusa leem esta tabela. */
export const NOME_DO_CAMPO_DA_FASE: Readonly<Record<CampoComNomeDaFase, string>> = {
  unidadeResponsavelId: 'Unidade responsável',
  inicio: 'Início',
  fim: 'Fim',
  noMesmoMomentoDaAnterior: 'No mesmo momento da anterior',
  referenciaTemporalDosDados: 'Data de referência dos dados desta fase',
  atoCodigo: 'Publicação',
  papel: 'Papel',
};

/** O nome com que a tela chama a fase, «ordem. nome»: o cabeçalho e o resumo da recusa usam o mesmo. */
export function nomeDaFase(ordem: number, nome: string | undefined): string {
  return nome ? `${ordem}. ${nome}` : `${ordem}.`;
}

/** «Publicação N», com a posição na lista contada de 1. */
export function nomeDaPublicacao(posicao: number): string {
  return `Publicação ${posicao + 1}`;
}
