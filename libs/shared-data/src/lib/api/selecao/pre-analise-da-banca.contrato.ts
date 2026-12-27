import type { components } from './schema';

type Schemas = components['schemas'];

export type ConclusaoDaPreAnaliseDto = Schemas['ConcluirPreAnaliseRequest'];
export type PedidoNaoEntregueDto = Schemas['PedidoNaoEntregueDto'];
export type PreAnaliseConcluidaDto = Schemas['PreAnaliseConcluidaDto'];
export type PreAnaliseReabertaDto = Schemas['PreAnaliseReabertaDto'];
