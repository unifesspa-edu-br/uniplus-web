import { describe, expect, it } from 'vitest';

import { algumDocumentoAguardaFormulario } from './documentos-aguardando-formulario';
import {
  ETAPAS_POR_CHAVE,
  FASES,
  FORMULARIOS_POR_FASE,
  ID_RG,
  exigencia,
  rascunho,
} from './exigencias.testing';

const PROCESSO = {
  faseIdPorCodigo: FASES,
  modalidadesOfertadas: ['AC'],
  etapaIdPorChave: ETAPAS_POR_CHAVE,
  formulariosPorFase: FORMULARIOS_POR_FASE,
};

describe('documentos aguardando formulário', () => {
  it('aponta a cópia do documento lido na fase que tem mais de um formulário', () => {
    const lido = exigencia({ faseCodigo: '', faseIdLido: 'fase-fora', formularioCodigo: 'X' });
    const estendido = { ...rascunho(lido), emTodasAsFases: [ID_RG] };
    expect(algumDocumentoAguardaFormulario(estendido, PROCESSO)).toBe(true);
  });

  it('não aponta o documento lido que não foi estendido a outras fases', () => {
    const lido = exigencia({ faseCodigo: '', faseIdLido: 'fase-fora', formularioCodigo: 'X' });
    expect(algumDocumentoAguardaFormulario(rascunho(lido), PROCESSO)).toBe(false);
  });
});
