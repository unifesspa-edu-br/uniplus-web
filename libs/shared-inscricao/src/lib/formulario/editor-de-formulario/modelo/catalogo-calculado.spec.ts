import { describe, expect, it } from 'vitest';
import { dadosDeMembroParaAcrescentar } from './catalogo-de-campos';
import { conteudo, idade, maioridade, nascimento } from './conteudos-de-exemplo.testing';

describe('dados calculados da família', () => {
  it('não oferece idade nem maioridade como campos do editor', () => {
    const oferecidos = dadosDeMembroParaAcrescentar(conteudo({}), [idade, maioridade, nascimento]);

    expect(oferecidos.map((f) => f.codigo)).toEqual(['DATA_NASCIMENTO_MEMBRO_FAMILIA']);
  });
});
