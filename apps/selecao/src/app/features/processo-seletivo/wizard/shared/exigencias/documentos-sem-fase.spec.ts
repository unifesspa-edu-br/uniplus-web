import { describe, expect, it } from 'vitest';

import { algumDocumentoSemFase, faseDoDocumento } from './documentos-sem-fase';
import { exigencia, FASES, ID_HABILITACAO, rascunho } from './exigencias.testing';

describe('documentos sem fase', () => {
  it('liga o documento à fase do cronograma gravado pelo código', () => {
    expect(faseDoDocumento(exigencia({ faseCodigo: 'HABILITACAO' }), FASES)).toBe(ID_HABILITACAO);
  });

  it('usa o id da fase que o servidor trouxe quando o cronograma já não a tem', () => {
    const lida = exigencia({ faseCodigo: '', faseIdLido: 'fase-lida' });
    expect(faseDoDocumento(lida, FASES)).toBe('fase-lida');
  });

  it('não inventa fase para o documento que não tem código nem id conhecidos', () => {
    expect(
      faseDoDocumento(exigencia({ faseCodigo: 'FASE_AUSENTE', faseIdLido: null }), FASES),
    ).toBeNull();
  });

  it('aponta o conjunto que tem um documento sem fase', () => {
    const documentos = rascunho(
      exigencia({ faseCodigo: 'HABILITACAO' }),
      exigencia({ faseCodigo: 'FASE_AUSENTE' }),
    );
    expect(algumDocumentoSemFase(documentos, FASES)).toBe(true);
  });

  it('não aponta o conjunto em que todo documento tem fase', () => {
    expect(algumDocumentoSemFase(rascunho(exigencia({ faseCodigo: 'HABILITACAO' })), FASES)).toBe(
      false,
    );
  });
});
