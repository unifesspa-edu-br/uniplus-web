import type { components } from './schema';
export {
  CausaDaPendenciaDoCalculoCodigo,
  MotivoDaDesatualizacaoDoCalculoCodigo,
  SituacaoDaClassificacaoDoItemCodigo,
  SituacaoDaOfertaNoCalculoCodigo,
  SituacaoDoCalculoCodigo,
} from './schema';

export type CalculoDaClassificacao = components['schemas']['CalculoDaClassificacaoDto'];
export type CalculoDaClassificacaoDoItem = components['schemas']['CalculoDaClassificacaoDoItemDto'];
export type DetalheDoCalculoDaClassificacao =
  components['schemas']['DetalheDoCalculoDaClassificacaoDto'];
export type CursoNoCalculo = components['schemas']['CursoNoCalculoDto'];
export type ModalidadeNoCalculo = components['schemas']['ModalidadeNoCalculoDto'];
export type TotaisDoCalculo = components['schemas']['TotaisDoCalculoDto'];
export type SituacaoDaClassificacaoDoItem =
  components['schemas']['SituacaoDaClassificacaoDoItemDto'];

/** O item de resultado do edital para o qual a classificação é calculada e consultada. */
export interface ItemDaClassificacao {
  readonly processoId: string;
  readonly produtoId: string;
}
