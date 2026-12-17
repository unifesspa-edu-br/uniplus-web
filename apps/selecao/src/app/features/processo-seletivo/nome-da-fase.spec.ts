import { describe, expect, it } from 'vitest';

import { nomeDaFasePeloCodigo } from './nome-da-fase';

describe('nomeDaFasePeloCodigo', () => {
  const nomeDaFase = nomeDaFasePeloCodigo([{ codigo: 'HOMOLOGACAO', nome: 'Homologação' }]);

  it('devolve o nome do cadastro para o código que ele traz', () => {
    expect(nomeDaFase('HOMOLOGACAO')).toBe('Homologação');
  });

  it('devolve o próprio código quando o cadastro não o traz', () => {
    expect(nomeDaFase('OUTRA')).toBe('OUTRA');
  });
});
