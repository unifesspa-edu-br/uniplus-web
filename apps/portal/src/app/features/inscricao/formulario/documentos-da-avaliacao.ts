import {
  SituacaoDoDocumentoCodigo,
  type AvaliacaoDaInscricaoDto,
} from '@uniplus/shared-data/selecao';
import type { DocumentosAvaliados } from '@uniplus/shared-inscricao/formulario';

type DocumentoDaApi = AvaliacaoDaInscricaoDto['documentos']['fases'][number]['documentos'][number];
type DocumentoAvaliado = DocumentosAvaliados['fases'][number]['documentos'][number];
type CodigoDaSituacao = DocumentoDaApi['situacao']['codigo'];
type ApresentacaoDaSituacao = Pick<DocumentoAvaliado, 'situacao' | 'exigido' | 'atendido'>;

const APRESENTACAO: Record<
  CodigoDaSituacao,
  Omit<ApresentacaoDaSituacao, 'situacao'> & {
    readonly variante: DocumentoAvaliado['situacao']['variante'];
    /** O texto da tela, quando não é o que a API manda. */
    readonly rotulo?: string;
  }
> = {
  [SituacaoDoDocumentoCodigo.NAO_EXIGIDO]: { variante: 'neutral', exigido: false, atendido: false },
  [SituacaoDoDocumentoCodigo.PENDENTE]: { variante: 'warning', exigido: true, atendido: false },
  [SituacaoDoDocumentoCodigo.PODE_SER_EXIGIDO]: {
    variante: 'info',
    exigido: false,
    atendido: false,
  },
  [SituacaoDoDocumentoCodigo.DEPENDE_DE_FASE_POSTERIOR]: {
    variante: 'neutral',
    exigido: false,
    atendido: false,
  },
  // Quem anexa procura saber se o arquivo chegou; "Satisfeita" é o nome da exigência atendida.
  [SituacaoDoDocumentoCodigo.SATISFEITA]: {
    rotulo: 'Enviado',
    variante: 'success',
    exigido: true,
    atendido: true,
  },
};

const NAO_E_PRECISO_ENVIAR: DocumentoAvaliado['situacao'] = {
  rotulo: 'Não é preciso enviar',
  variante: 'neutral',
};

/**
 * Se o conjunto já atendido dispensa o envio. Quem guarda o arquivo de um documento que ainda se pede continua
 * pendente: é nele que se anexa.
 */
function dispensaOEnvio(documento: DocumentoDaApi, daFase: readonly DocumentoDaApi[]): boolean {
  if (!pendente(documento) || !documento.dispensadoPeloGrupo) return false;
  return !daFase.some(
    (outro) =>
      outro.exigenciaDeEnvioId === documento.exigenciaId &&
      outro.ocorrenciaId === documento.ocorrenciaId &&
      pendente(outro) &&
      !outro.dispensadoPeloGrupo,
  );
}

function pendente({ situacao }: DocumentoDaApi): boolean {
  return situacao.codigo === SituacaoDoDocumentoCodigo.PENDENTE;
}

function apresentarSituacao(
  documento: DocumentoDaApi,
  daFase: readonly DocumentoDaApi[],
): ApresentacaoDaSituacao {
  const apresentacao = APRESENTACAO[documento.situacao.codigo];
  const { variante, exigido, atendido, rotulo = documento.situacao.rotulo } = apresentacao;
  let situacao = { rotulo, variante };
  if (dispensaOEnvio(documento, daFase)) situacao = NAO_E_PRECISO_ENVIAR;
  else if (pendente(documento) && !documento.obrigatorio && documento.arquivos.length === 0)
    situacao = { rotulo: 'Não enviado', variante: 'neutral' };
  return { situacao, exigido, atendido };
}

function apresentarDocumento(
  documento: DocumentoDaApi,
  daFase: readonly DocumentoDaApi[],
): DocumentoAvaliado {
  return {
    ...documento,
    formatos: apresentarFormatos(documento.formatos),
    formatosAceitos: documento.formatosAceitos.map((f) => f.codigo),
    arquivos: documento.arquivos.map(apresentarArquivo),
    ...apresentarSituacao(documento, daFase),
  };
}

function apresentarFormatos(formatos: DocumentoDaApi['formatos']): DocumentoAvaliado['formatos'] {
  return { ...formatos, lista: formatos.lista?.map((formato) => formato.codigo) ?? null };
}

function apresentarArquivo(
  arquivo: DocumentoDaApi['arquivos'][number],
): DocumentoAvaliado['arquivos'][number] {
  return { ...arquivo, situacao: arquivo.situacao.codigo };
}

export function apresentarDocumentos(
  documentos: AvaliacaoDaInscricaoDto['documentos'],
): DocumentosAvaliados {
  return {
    fases: documentos.fases.map((fase) => ({
      ...fase,
      documentos: fase.documentos.map((d) => apresentarDocumento(d, fase.documentos)),
    })),
  };
}
