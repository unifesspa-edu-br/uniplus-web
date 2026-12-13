import { describe, expect, it } from 'vitest';
import { faseEmConsulta } from './consulta-da-fase';
import { andamentoFicticio } from './retificacao.testing';

describe('Consulta por fase', () => {
  it('isola as fases e consulta quando o andamento não é conhecido', () => {
    const andamento = andamentoFicticio(
      new Map([
        ['concluida', 'CONCLUIDA'],
        ['ativa', 'EM_ANDAMENTO'],
      ]),
    );
    expect(faseEmConsulta(andamento, 'concluida')).toBe(true);
    expect(faseEmConsulta(andamento, 'ativa')).toBe(false);
    expect(faseEmConsulta(andamento, 'desconhecida')).toBe(true);
    expect(faseEmConsulta(null, 'ativa')).toBe(true);
  });
});
