import { describe, expect, it } from 'vitest';
import { NOME_DO_CONTROLE_DA_HOMOLOGACAO } from './nome-do-controle-da-homologacao';

describe('nomes dos controles da homologação', () => {
  it.each(Object.entries(NOME_DO_CONTROLE_DA_HOMOLOGACAO))(
    '%s tem nome preenchido e único',
    (controle, nome) => {
      expect(nome.trim()).not.toBe('');
      expect(
        Object.entries(NOME_DO_CONTROLE_DA_HOMOLOGACAO).filter(
          ([outro, valor]) => outro !== controle && valor === nome,
        ),
      ).toEqual([]);
    },
  );
});
