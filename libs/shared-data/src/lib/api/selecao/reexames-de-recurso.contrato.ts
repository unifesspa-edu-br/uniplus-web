import type { components } from './schema';

type Schemas = components['schemas'];

export {
  SituacaoDoArquivoNoReexameCodigo,
  SituacaoDoDocumentoNoReexameCodigo,
  SituacaoDoReexameCodigo,
} from './schema';

export type ArquivoReenviadoDto = Schemas['ArquivoReenviadoDto'];
export type ConclusaoDoDocumentoDto = Schemas['ConclusaoDoDocumentoDto'];
export type ItemDoReexameDto = Schemas['ItemDoReexameDto'];
export type PedidoDeReexameDto = Schemas['ConcluirReexameDoRecursoRequest'];
export type RecusaDoDocumentoDto = Schemas['RecusaDoDocumentoDto'];
export type ReexameAbertoDto = Schemas['ReexameAbertoDto'];
export type ReexameConcluidoDto = Schemas['ReexameConcluidoDto'];
export type ReexameNaListaDto = Schemas['ReexameNaListaDto'];
