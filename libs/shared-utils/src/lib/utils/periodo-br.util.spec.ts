import { describe, expect, it } from 'vitest';

import { formatarPeriodoBr } from './periodo-br.util';

describe('formatarPeriodoBr', () => {
  it('no mesmo dia de Belém, diz o dia uma vez, mesmo que em outro fuso sejam dois', () => {
    expect(formatarPeriodoBr('2027-02-03T23:30:00Z', '2027-02-04T00:10:00Z')).toBe(
      '03/02/2027, das 20:30 às 21:10',
    );
  });

  it('quando passa da meia-noite de Belém, diz o dia do início e o do término', () => {
    expect(formatarPeriodoBr('2027-02-04T02:30:00+00:00', '2027-02-04T03:10:00+00:00')).toBe(
      'de 03/02/2027, 23:30 até 04/02/2027, 00:10',
    );
  });
});
