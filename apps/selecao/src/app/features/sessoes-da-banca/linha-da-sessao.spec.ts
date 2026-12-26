import { describe, expect, it } from 'vitest';

import { periodoDaSessao } from './linha-da-sessao';

describe('período da sessão', () => {
  it('no mesmo dia de Belém, diz o dia uma vez, mesmo que em outro fuso sejam dois', () => {
    expect(periodoDaSessao('2027-02-03T23:30:00Z', '2027-02-04T00:10:00Z')).toBe(
      '03/02/2027, das 20:30 às 21:10',
    );
  });

  it('quando passa da meia-noite de Belém, diz o dia do início e o do término', () => {
    expect(periodoDaSessao('2027-02-03T23:30:00-03:00', '2027-02-04T00:10:00-03:00')).toBe(
      'de 03/02/2027, 23:30 até 04/02/2027, 00:10',
    );
  });
});
