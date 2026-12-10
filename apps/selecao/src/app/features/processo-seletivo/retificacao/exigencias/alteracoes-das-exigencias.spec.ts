import { describe, expect, it } from 'vitest';
import {
  ALTERACOES_DAS_EXIGENCIAS_VAZIAS,
  desfazerRestauracao,
  restaurarExigencias,
} from './alteracoes-das-exigencias';

describe('Identidade da restauração', () => {
  it('reconhece o mesmo grupo após uma nova leitura e desfaz o grupo inteiro', () => {
    const grupo = {
      exigencias: [
        { chave: 'a', obrigatorio: true },
        { chave: 'b', obrigatorio: true },
      ],
      regras: [],
    };
    const releitura = {
      exigencias: [...grupo.exigencias].reverse().map((item) => ({ ...item })),
      regras: [],
    };
    const alteracoes = restaurarExigencias(ALTERACOES_DAS_EXIGENCIAS_VAZIAS, grupo);
    expect(restaurarExigencias(alteracoes, releitura)).toBe(alteracoes);
    expect(desfazerRestauracao(alteracoes, releitura).restauracoes).toEqual([]);
  });
});
