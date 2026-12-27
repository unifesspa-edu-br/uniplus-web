import type { components } from './schema';

type Schemas = components['schemas'];

export type MarcacaoDaConferenciaDto = Schemas['MarcacaoASalvarRequest'];
export type ItemPedidoDto = Pick<
  Schemas['PedidoDoRascunhoDto'],
  'exigenciaId' | 'dadoCodigo' | 'ocorrenciaId'
>;
export type PedidoNoRascunhoDto = Schemas['PedidoASalvarRequest'];
export type PedidoNoRascunhoLidoDto = Schemas['PedidoDoRascunhoDto'];
export type ParecerPreliminarDoRascunhoDto = Schemas['ParecerPreliminarDoRascunhoDto'];
export type GravacaoDoRascunhoDto = Schemas['GravarRascunhoDaConferenciaRequest'];
export type RascunhoGravadoDto = Schemas['RascunhoGravadoDto'];
