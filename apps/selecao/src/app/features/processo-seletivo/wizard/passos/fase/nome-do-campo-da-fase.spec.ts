import { NOME_DO_CAMPO_DA_FASE } from './nome-do-campo-da-fase';

describe('nomes dos campos da fase', () => {
  it.each(Object.entries(NOME_DO_CAMPO_DA_FASE))(
    'o nome de %s não é vazio nem se repete',
    (_campo, nome) => {
      expect(nome.trim()).not.toBe('');
      expect(Object.values(NOME_DO_CAMPO_DA_FASE).filter((outro) => outro === nome)).toHaveLength(
        1,
      );
    },
  );
});
