import type { components } from './schema';

type Schemas = components['schemas'];

export type ItemDoPedidoDeReenvioDto = Schemas['ItemPedidoDaPessoaDto'];
export type MotivoDoPedidoDto = Schemas['MotivoEntregueDto'];
export type PedidoDeReenvioDto = Schemas['PedidoDeReenvioDaPessoaDto'];
export type ParecerPreliminarDto = Schemas['ParecerPreliminarEntregueDto'];
export type PedidosDeReenvioDto = Schemas['PedidosDeReenvioDaConvocacaoDto'];

export {
  OrigemDoPedidoDeReenvioCodigo as OrigemDoPedidoCodigo,
  SituacaoDoPedidoDeReenvioCodigo as SituacaoDoItemDoPedidoCodigo,
} from './schema';
