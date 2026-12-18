import type { components, operations } from './schema';

export {
  EstadoDaDesignacaoNaBancaCodigo,
  FuncaoNaBancaCodigo,
  TitularidadeNaBancaCodigo,
} from './schema';

export type ComposicaoDaBancaDto = components['schemas']['ComposicaoDaBancaDto'];
export type DesignacaoDaComposicaoDto = components['schemas']['DesignacaoDaComposicaoDto'];
export type SubstituicaoNaBancaDto = components['schemas']['SubstituicaoNaBancaDto'];
export type PedidoDeIntegrante = components['schemas']['PedidoDeIntegrante'];
export type PedidoDeConfirmacaoDaComposicao =
  components['schemas']['PedidoDeConfirmacaoDaComposicao'];
export type PedidoDeSubstituicao = components['schemas']['PedidoDeSubstituicao'];
export type PedidoDeSuplenteDaPortaria = components['schemas']['PedidoDeSuplenteDaPortaria'];

/** O que se manda para achar a conta de quem vai compor a banca: só o CPF, com ou sem pontuação. */
export type PedidoDeConsultaDeConta =
  operations['ConsultarContaParaDesignacaoNaFase']['requestBody']['content']['application/json'];

/** A conta que a consulta encontrou: o identificador para designar, o nome para exibir e o CPF consultado. */
export type ContaEncontradaDto = components['schemas']['ContaParaDesignacaoDto'];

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
