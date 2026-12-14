import { describe, expect, it } from 'vitest';
import { formatarPrazoDaCorrecao } from './prazo-da-correcao';

describe('formatarPrazoDaCorrecao', () => {
  it('não apresenta prazo quando não foi lido', () => {
    expect(formatarPrazoDaCorrecao(null)).toBeNull();
  });

  it('formata o fim do prazo no fuso informado', () => {
    expect(
      formatarPrazoDaCorrecao({
        aberto: true,
        fim: '2026-12-20T02:59:00Z',
        fusoHorario: { id: 'America/Belem', nome: 'Belém' },
      }),
    ).toContain('19/12/2026');
  });
});
