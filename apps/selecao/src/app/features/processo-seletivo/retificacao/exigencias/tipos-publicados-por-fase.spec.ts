import { describe, expect, it } from 'vitest';
import { comDocumentosExigidos } from '../../wizard/documento/exigencias/exigencias.testing';
import { ALTERACOES_DAS_EXIGENCIAS_VAZIAS, retirarExigencia } from './alteracoes-das-exigencias';
import { tiposPublicadosPorFase } from './tipos-publicados-por-fase';

describe('tipos publicados por fase', () => {
  it('exclui documentos retirados e mantém os das outras fases', () => {
    const base = comDocumentosExigidos(
      {
        exigencias: [
          { chave: 'a', faseChave: 'primeira', tipoDocumentoCodigo: 'TIPO_A' },
          { chave: 'b', faseChave: 'segunda', tipoDocumentoCodigo: 'TIPO_B' },
        ],
      },
      [
        { chave: 'primeira', tipoFaseCodigo: 'INSCRICAO' },
        { chave: 'segunda', tipoFaseCodigo: 'RESULTADO' },
      ],
    );
    const alteracoes = retirarExigencia(ALTERACOES_DAS_EXIGENCIAS_VAZIAS, 'a');
    expect([...tiposPublicadosPorFase(base, alteracoes)]).toEqual([
      ['INSCRICAO', []],
      ['RESULTADO', ['TIPO_B']],
    ]);
  });
});
