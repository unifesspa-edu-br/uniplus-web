import type { components } from './schema';

type Schemas = components['schemas'];

/** O que impede publicar o resultado e o documento que o sistema gera, sobre o contrato gerado. */
export type ImpedimentosDaPublicacaoDto = Schemas['ImpedimentosDaPublicacaoDoResultadoDto'];
export type ArquivoDoDocumentoDoResultadoDto = Schemas['ArquivoDoDocumentoDoResultadoDto'];
export type DocumentoDoResultadoDto = Schemas['DocumentoDoResultadoDto'];

export {
  ExigenciaDoCalculoCodigo,
  FormatoDeDocumentoCodigo,
  SituacaoDoDocumentoDoResultadoCodigo,
} from './schema';
