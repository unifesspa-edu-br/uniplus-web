import { describe, expect, it } from 'vitest';

import { algumDocumentoSemFormulario } from './documentos-sem-formulario';
import { exigencia, FASES, rascunho } from './exigencias.testing';

const lido = { faseCodigo: '', faseIdLido: 'fase-fora' };

describe('documentos sem formulário', () => {
  it('aponta o documento lido de fase que saiu do cronograma sem formulário', () => {
    const documentos = rascunho(exigencia({ ...lido, formularioCodigo: null }));
    expect(algumDocumentoSemFormulario(documentos, FASES)).toBe(true);
  });

  it('não aponta o documento lido que trouxe o formulário', () => {
    const documentos = rascunho(exigencia({ ...lido, formularioCodigo: 'INSCRICAO' }));
    expect(algumDocumentoSemFormulario(documentos, FASES)).toBe(false);
  });

  it('deixa o documento de fase do cronograma para a conferência da fase', () => {
    const documentos = rascunho(exigencia({ faseCodigo: 'HABILITACAO', formularioCodigo: null }));
    expect(algumDocumentoSemFormulario(documentos, FASES)).toBe(false);
  });
});
