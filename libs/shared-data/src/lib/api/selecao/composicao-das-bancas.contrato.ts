import type { components } from './schema';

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

export type PedidoDeIntegrante = Omit<
  components['schemas']['PedidoDeIntegrante'],
  'pessoaDaPortariaId'
> & {
  readonly pessoaDaPortariaId: NonNullable<
    components['schemas']['PedidoDeIntegrante']['pessoaDaPortariaId']
  >;
};
export type DesignacaoDaComposicaoDto = components['schemas']['DesignacaoDaComposicaoDto'];
export type ComposicaoDaBancaDto = components['schemas']['ComposicaoDaBancaDto'];
export type PedidoDeSubstituicao = components['schemas']['PedidoDeSubstituicao'];
