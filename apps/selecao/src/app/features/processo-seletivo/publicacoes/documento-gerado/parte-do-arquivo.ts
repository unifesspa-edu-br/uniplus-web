import {
  FormatoDeDocumentoCodigo,
  type ArquivoDoDocumentoDoResultadoDto,
} from '@uniplus/shared-data/selecao';

/** Só o PDF se assina; a planilha do documento é publicada como foi gerada. */
export const pedeAssinatura = ({
  formato,
}: Pick<ArquivoDoDocumentoDoResultadoDto, 'formato'>): boolean =>
  formato.codigo === FormatoDeDocumentoCodigo.PDF;
