import type { components } from './schema';
export { CausaDaPendenciaDoCalculoCodigo, SituacaoDoCalculoCodigo } from './schema';

export type CalculoDaClassificacao = components['schemas']['CalculoDaClassificacaoDto'];

/** O item de resultado do edital para o qual a classificação é calculada e consultada. */
export interface ItemDaClassificacao {
  readonly processoId: string;
  readonly produtoId: string;
}
