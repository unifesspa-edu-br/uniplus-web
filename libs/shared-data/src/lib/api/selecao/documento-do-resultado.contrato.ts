import type { components } from './schema';

/** Os nomes do documento do resultado e do que impede publicá-lo, sobre o contrato gerado. */
export type DocumentoDoResultadoDto = components['schemas']['DocumentoDoResultadoDto'];
export type ArquivoDoDocumentoDoResultadoDto =
  components['schemas']['ArquivoDoDocumentoDoResultadoDto'];
export type ImpedimentosDaPublicacaoDto =
  components['schemas']['ImpedimentosDaPublicacaoDoResultadoDto'];

export { ExigenciaDoCalculoCodigo, SituacaoDoDocumentoDoResultadoCodigo } from './schema';
