import { describe, expect, it } from 'vitest';

import type { EtapaPontuada } from '../../processo-seletivo.models';
import { ATO_INDIVIDUAL, COLEGIADA } from '../../shared/deliberacao/regra-de-deliberacao.testing';
import {
  catalogoDeFases,
  etapa,
  etapaValida,
  faseDeAvaliacao,
  problemasDe,
} from './cronograma-do-certame.testing';

describe('regra de deliberação das bancas da etapa', () => {
  function problemasDaRegra(
    regraDeDeliberacao: EtapaPontuada['bancas'][number]['regraDeDeliberacao'],
  ) {
    return problemasDe(
      [faseDeAvaliacao],
      [
        etapa({
          ...etapaValida,
          nome: 'Entrevista',
          bancas: [
            {
              id: null,
              identificadorLocal: 'banca-teste',
              consequenciaDaAusencia: null,
              copiaDoTipo: null,
              tipoBancaId: 'banca-1',
              regraDeDeliberacao,
            },
          ],
        }),
      ],
      catalogoDeFases,
      [],
    ).filter((problema) => problema.includes('regra de deliberação'));
  }

  it('não cobra a banca sem regra: ela só é exigida na publicação', () => {
    expect(problemasDaRegra(null)).toEqual([]);
  });

  it('não cobra a regra completa', () => {
    expect(problemasDaRegra(COLEGIADA)).toEqual([]);
  });

  it('cobra a regra incompleta nomeando a etapa', () => {
    expect(problemasDaRegra({ ...COLEGIADA, criterio: '' })).toEqual([
      'A regra de deliberação de uma banca da etapa "Entrevista" está incompleta: corrija os campos marcados.',
    ]);
  });
  it('cobra titulares ausentes no ato individual da etapa', () => {
    expect(problemasDaRegra({ ...ATO_INDIVIDUAL, integrantes: '' })).toEqual([
      'A regra de deliberação de uma banca da etapa "Entrevista" está incompleta: corrija os campos marcados.',
    ]);
  });

  it('aceita a faixa sem número de titulares no ato individual da etapa', () => {
    expect(
      problemasDaRegra({
        ...ATO_INDIVIDUAL,
        integrantes: '',
        faixaDeIntegrantes: { minimo: 3, maximo: 7 },
      }),
    ).toEqual([]);
  });
});
