import type {
  FuncaoNaBancaCodigo as Funcao,
  TitularidadeNaBancaCodigo as Titularidade,
  components,
} from './schema';

export {
  EstadoDaDesignacaoNaBancaCodigo,
  FuncaoNaBancaCodigo,
  TitularidadeNaBancaCodigo,
} from './schema';

export type SubstituicaoNaBancaDto = components['schemas']['SubstituicaoNaBancaDto'];

/**
 * Onde a banca está no processo publicado. A banca da etapa tem `etapaId`; a da fase não o tem, e a
 * API serve cada uma por uma rota própria.
 */
export interface LocalDaBanca {
  readonly processoId: string;
  readonly faseId: string;
  readonly etapaId: string | null;
  readonly bancaId: string;
}

/** Quem entra na banca é uma pessoa da portaria: a conta e o nome vêm de lá. */
export interface PedidoDeIntegrante {
  readonly pessoaDaPortariaId: string;
  readonly titularidade: Titularidade | null;
  readonly funcao: Funcao | null;
  readonly vigenteDe: string | null;
  readonly vigenteAte: string | null;
}

/** A linha diz de qual pessoa da portaria veio; nula só na linha em montagem anterior à portaria. */
export type DesignacaoDaComposicaoDto = components['schemas']['DesignacaoDaComposicaoDto'] & {
  readonly portariaId?: string | null;
  readonly pessoaDaPortariaId?: string | null;
};

export type ComposicaoDaBancaDto = Omit<
  components['schemas']['ComposicaoDaBancaDto'],
  'designacoes'
> & { readonly designacoes: readonly DesignacaoDaComposicaoDto[] };

/** Quem substitui vem de uma só forma: da composição ou, se ainda não está nela, da portaria. */
export interface PedidoDeSubstituicao {
  readonly designacaoSubstituidaId: string;
  readonly designacaoSubstitutaId?: string;
  readonly pessoaDaPortariaId?: string;
  readonly inicio: string;
  readonly fim: string;
  readonly motivo: string;
}
