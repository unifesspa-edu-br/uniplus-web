import { describe, expect, it } from 'vitest';

import { sugestaoDaProximaSessao } from './campos-da-sessao';

describe('sugestão da próxima sessão', () => {
  it.each([
    [
      'a próxima passa da meia-noite',
      { inicio: '2027-02-03T23:00:00-03:00', termino: '2027-02-03T23:40:00-03:00' },
      { inicio: '2027-02-03T23:40', termino: '2027-02-04T00:20' },
    ],
    [
      'a anterior já passou da meia-noite',
      { inicio: '2027-02-03T23:30:00-03:00', termino: '2027-02-04T00:10:00-03:00' },
      { inicio: '2027-02-04T00:10', termino: '2027-02-04T00:50' },
    ],
  ])('começa no término, com a mesma duração, quando %s', (_caso, anterior, proxima) => {
    expect(sugestaoDaProximaSessao(anterior)).toEqual({ ...proxima, local: '' });
  });

  it('leva o local e nunca os links', () => {
    const sugestao = sugestaoDaProximaSessao({
      inicio: '2027-02-03T12:00:00+00:00',
      termino: '2027-02-03T12:30:00+00:00',
      local: 'Sala 2',
      linkDaEntrevista: 'https://sala.exemplo.invalid/a',
      linkDaDiscussao: 'https://sala.exemplo.invalid/b',
    });

    expect(sugestao).toEqual({
      inicio: '2027-02-03T09:30',
      termino: '2027-02-03T10:00',
      local: 'Sala 2',
    });
  });
});
