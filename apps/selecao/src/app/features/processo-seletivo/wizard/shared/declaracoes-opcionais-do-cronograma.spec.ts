import { describe, expect, it } from 'vitest';
import {
  faseSemDeclaracoesAusentes,
  recursoSemDeclaracoesAusentes,
  etapaSemDeclaracoesAusentes,
} from './declaracoes-opcionais-do-cronograma';

describe('declarações opcionais do cronograma', () => {
  it('preserva os demais campos da fase', () => {
    expect(faseSemDeclaracoesAusentes({ etapaDePreAnaliseChave: null, outro: null })).toEqual({
      outro: null,
    });
    expect(faseSemDeclaracoesAusentes({ etapaDePreAnaliseChave: 'chave', outro: null })).toEqual({
      etapaDePreAnaliseChave: 'chave',
      outro: null,
    });
  });
  it('preserva os demais campos do recurso', () => {
    expect(recursoSemDeclaracoesAusentes({ formaDeAberturaDoRecurso: null, outro: null })).toEqual({
      outro: null,
    });
    expect(
      recursoSemDeclaracoesAusentes({ formaDeAberturaDoRecurso: 'forma', outro: null }),
    ).toEqual({ formaDeAberturaDoRecurso: 'forma', outro: null });
  });
  it('preserva os demais campos da etapa', () => {
    expect(
      etapaSemDeclaracoesAusentes({
        condicaoDoPublico: null,
        regraDeDivisaoDeVotos: null,
        vinculosDaPreAnalise: null,
        unidadeDasBancasId: null,
        outro: null,
      }),
    ).toEqual({ outro: null });
    expect(
      etapaSemDeclaracoesAusentes({
        condicaoDoPublico: 'a',
        regraDeDivisaoDeVotos: 'b',
        vinculosDaPreAnalise: 'c',
        unidadeDasBancasId: 'd',
        outro: null,
      }),
    ).toEqual({
      condicaoDoPublico: 'a',
      regraDeDivisaoDeVotos: 'b',
      vinculosDaPreAnalise: 'c',
      unidadeDasBancasId: 'd',
      outro: null,
    });
  });
});
