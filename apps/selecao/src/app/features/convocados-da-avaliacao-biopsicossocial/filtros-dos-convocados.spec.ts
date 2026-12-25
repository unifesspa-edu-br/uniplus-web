import { describe, expect, it } from 'vitest';

import { RESUMO } from './convocados.testing';
import { deficienciasAEscolher } from './filtros-dos-convocados';

const nomes = (escolhida: string | null) =>
  deficienciasAEscolher(RESUMO, escolhida).map(({ nome }) => nome);

describe('deficiências a escolher', () => {
  it('deixa de fora a que ninguém da chamada informou', () => {
    expect(nomes(null)).toEqual(['Deficiência auditiva', 'Deficiência visual']);
  });

  it('mantém a já escolhida, mesmo sem ninguém', () => {
    expect(nomes('DEFICIENCIA_FISICA')).toContain('Deficiência física');
  });

  it('não oferece nenhuma antes do resumo', () => {
    expect(deficienciasAEscolher(null, null)).toEqual([]);
  });
});
