import type { DadosDaBancaCadastrada, LocalDaBanca } from '@uniplus/shared-data/selecao';

/** A banca que a janela de cadastro altera: o lugar dela, o cadastro e a revisão lida. */
export interface BancaParaAlterar {
  readonly local: LocalDaBanca;
  readonly dados: DadosDaBancaCadastrada;
  readonly revisao: string;
}
