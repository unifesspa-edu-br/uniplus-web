import {
  ModoDeDistribuicaoCodigo,
  SituacaoDaConvocacaoCodigo,
  type ConvocacaoDaAnaliseDto,
} from '@uniplus/shared-data/selecao';

/** A unidade indica a banca no modo manual, que vale também enquanto não houver definição. */
export function aceitaIndicacao(modo: {
  readonly forma: { readonly codigo: ModoDeDistribuicaoCodigo };
}): boolean {
  return modo.forma.codigo === ModoDeDistribuicaoCodigo.MANUAL;
}

/** Só quem espera a indicação da unidade pode ser marcado. */
export function podeSerIndicada(pessoa: ConvocacaoDaAnaliseDto): boolean {
  return pessoa.situacao.codigo === SituacaoDaConvocacaoCodigo.ESPERA_INDICACAO;
}
