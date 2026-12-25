import type { ProblemDetails } from '@uniplus/shared-core/http';
import {
  FinalidadeDoDocumentoCodigo,
  type DocumentoAPublicarDto,
  StatusArquivoEnviadoCodigo,
} from '@uniplus/shared-data/selecao';
import { emVerificacao } from '@uniplus/shared-testing';

const DOCUMENTO_SELADO: Omit<DocumentoAPublicarDto, 'id'> = {
  processoSeletivoId: '01960000-0000-7000-0000-0000000005aa',
  finalidade: {
    codigo: FinalidadeDoDocumentoCodigo.DOCUMENTO_DE_ATO,
    rotulo: 'Documento do ato',
  },
  nomeArquivo: 'aviso.pdf',
  tipoDeMidia: 'application/pdf',
  status: { codigo: StatusArquivoEnviadoCodigo.CONFIRMADO, rotulo: 'Confirmado' },
  criadoEm: '2026-08-20T12:00:00Z',
  expiraEm: '2026-08-20T12:15:00Z',
  hashSha256: 'a'.repeat(64),
  confirmadoEm: '2026-08-20T12:05:00Z',
  tamanhoBytes: 2048,
  motivoDaRecusa: null,
  mensagem: null,
  faseId: null,
};

/** A recusa da remoção como a tela a receberia; a formatação é de quem monta a tela. */
export function recusaSimulada({ code, title }: ProblemDetails) {
  return { codigo: code, mensagem: title, pagina: null };
}

/** Um documento de ato já selado pelo servidor. */
export function documentoConfirmado(id: string): DocumentoAPublicarDto {
  return { id, ...DOCUMENTO_SELADO };
}

export function documentoEmVerificacao(documento: DocumentoAPublicarDto): DocumentoAPublicarDto {
  return emVerificacao(documento, StatusArquivoEnviadoCodigo.EM_VERIFICACAO);
}
