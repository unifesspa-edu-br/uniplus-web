import type { components } from './schema';
export { ResultadoDaDecisaoDaHomologacaoCodigo } from './schema';

export type ResultadoDoParecer = components['schemas']['ResultadoDaDecisaoDaHomologacaoCodigo'];
export type PedidoDeParecer = components['schemas']['DecidirHomologacaoDasInscricoesRequest'];
export type ReciboDoParecer = components['schemas']['ReciboDasDecisoesDto'];

export interface LocalDaDecisao {
  readonly processoId: string;
  readonly faseId: string;
  readonly bancaId: string;
}
