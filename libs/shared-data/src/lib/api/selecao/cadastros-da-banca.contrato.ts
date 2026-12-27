import type { components } from './schema';

type Schemas = components['schemas'];

export { SituacaoDoCadastroNaBancaCodigo as SituacaoDoCadastroCodigo } from './schema';
export type SituacaoDoCadastro = Schemas['SituacaoDoCadastroNaBancaCodigo'];

/** A banca de uma etapa, como as rotas da API a endereçam. */
export interface LocalDaBancaDeAvaliacao {
  readonly processoId: string;
  readonly faseId: string;
  readonly etapaId: string;
  readonly bancaId: string;
}

export type BancaDeAvaliacaoDto = Schemas['BancaDeAvaliacaoDto'];
/** `nome` é o de exibição da pessoa candidata: o social, quando ela o escolheu. */
export type CadastroDaBancaDto = Schemas['CadastroDaBancaDto'] & {
  /** Só na pré-análise: a pessoa candidata enviou algo novo depois da conclusão. O contrato ainda não declara o campo. */
  readonly temReenvioParaRever?: boolean;
};

export type RegrasDaChamadaDto = Schemas['ChamadaNoResumoDto'] & {
  /**
   * Primeiro dia em que a banca pode analisar, em `AAAA-MM-DD`; nulo na pré-análise. O contrato
   * não declara o campo, e a tela trata a falta dele.
   */
  readonly analiseComecaEm?: string | null;
};

export type ResumoDosCadastrosDaBancaDto = Omit<Schemas['ResumoDosCadastrosDto'], 'chamadas'> & {
  readonly chamadas: readonly RegrasDaChamadaDto[];
  /** Só na pré-análise. */
  readonly minhasComReenvioParaRever?: number;
};

export type CadastroAssumidoDto = Schemas['CadastroAssumidoDto'];

/** Os filtros escolhidos na tela; nulo não filtra. */
export interface FiltroDosCadastros {
  readonly situacao: SituacaoDoCadastro | null;
  readonly modalidade: string | null;
  readonly chamadaId: string | null;
  /** Nulo traz todos os cadastros da banca. */
  readonly atribuidaAMim: true | null;
}

export type PedidoDeBuscaNosCadastrosDto = Schemas['PedidoDeBuscaNosCadastros'];
/** Até 100 cadastros; `haMais` diz que o termo encontrou mais que isso. */
export type ResultadoDaBuscaNosCadastrosDto = Schemas['ResultadoDaBuscaNosCadastrosDto'];

export type PedidoDeAtribuicaoDeCadastrosDto = Schemas['AtribuirCadastrosRequest'];
export type CadastrosAtribuidosDto = Schemas['CadastrosAtribuidosDto'];
export type DesignacaoEmExercicioNaBancaDto = Schemas['DesignacaoEmExercicioDto'];
