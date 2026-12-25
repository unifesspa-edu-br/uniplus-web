import { describe, expect, it } from 'vitest';
import {
  FinalidadeDoDocumentoCodigo,
  StatusArquivoEnviadoCodigo,
} from '@uniplus/shared-data/selecao';
import type { DocumentoAPublicarDto } from '@uniplus/shared-data/selecao';

import { comSituacaoConsultada, estadoPelaSituacao } from './situacao-do-documento-a-publicar';

const documento: DocumentoAPublicarDto = {
  id: 'documento',
  processoSeletivoId: 'processo',
  finalidade: { codigo: FinalidadeDoDocumentoCodigo.DOCUMENTO_DO_EDITAL, rotulo: 'Edital' },
  faseId: null,
  nomeArquivo: 'edital.pdf',
  tipoDeMidia: 'application/pdf',
  status: { codigo: StatusArquivoEnviadoCodigo.RECUSADO, rotulo: 'Recusado' },
  criadoEm: '2026-01-01T00:00:00Z',
  expiraEm: '2026-01-01T01:00:00Z',
  tamanhoBytes: null,
  hashSha256: null,
  confirmadoEm: null,
  motivoDaRecusa: 'PDF_COM_SENHA',
  mensagem: 'Envie o arquivo sem senha.',
};

const item = {
  id: 'item',
  name: 'edital.pdf',
  extension: 'pdf' as const,
  progress: 100,
  fase: 'verificando' as const,
  documentoAPublicarId: documento.id,
};

describe('situação do documento a publicar', () => {
  it('apresenta a mensagem da recusa e descarta os dados de confirmação', () => {
    expect(estadoPelaSituacao(documento)).toEqual({
      fase: 'erro',
      mensagem: 'Envie o arquivo sem senha.',
      etag: undefined,
      confirmacaoIndefinida: false,
      progress: 100,
    });
  });

  it('mantém a identidade do item ao receber sua situação', () => {
    expect(comSituacaoConsultada(item, [documento])).toMatchObject({
      id: 'item',
      fase: 'erro',
      mensagem: documento.mensagem,
    });
    expect(comSituacaoConsultada(item, [{ ...documento, id: 'outro' }])).toBe(item);
  });
});
