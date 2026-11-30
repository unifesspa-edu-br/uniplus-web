import { describe, expect, it } from 'vitest';
import { dadosDeMembroParaAcrescentar } from './catalogo-de-campos';
import { conteudo, dado } from './conteudos-de-exemplo.testing';

describe('dados calculados da família', () => {
  it('não oferece idade nem maioridade como campos do editor', () => {
    const calculados = ['IDADE_MEMBRO_FAMILIA', 'MAIOR_IDADE_MEMBRO_FAMILIA'].map((codigo) =>
      dado(codigo, { escopo: 'MEMBRO_GRUPO', binding: `ATRIBUTO_CANDIDATO:${codigo}` }),
    );
    const nascimento = dado('DATA_NASCIMENTO_MEMBRO_FAMILIA', { escopo: 'MEMBRO_GRUPO' });
    const oferecidos = dadosDeMembroParaAcrescentar(conteudo({}), [...calculados, nascimento]);

    expect(oferecidos.map((f) => f.codigo)).toEqual(['DATA_NASCIMENTO_MEMBRO_FAMILIA']);
  });
});
