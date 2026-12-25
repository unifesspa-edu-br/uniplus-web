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

export type ComposicaoDaBancaDto = components['schemas']['ComposicaoDaBancaDto'];
export type DesignacaoDaComposicaoDto = components['schemas']['DesignacaoDaComposicaoDto'];
export type SubstituicaoNaBancaDto = components['schemas']['SubstituicaoNaBancaDto'];
export type PedidoDeSubstituicao = components['schemas']['PedidoDeSubstituicao'];
export type PedidoDeSuplenteDaPortaria = components['schemas']['PedidoDeSuplenteDaPortaria'];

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
