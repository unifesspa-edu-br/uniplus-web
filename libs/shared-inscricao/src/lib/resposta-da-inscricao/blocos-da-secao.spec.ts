import { describe, expect, it } from 'vitest';

import { blocosDaSecao } from './blocos-da-secao';

const pergunta = (rotulo: string, ordem: number) => ({ rotulo, ordem });
const grupo = (codigo: string, ordem: number) => ({ codigo, ordem });

describe('blocosDaSecao', () => {
  it('reúne as perguntas seguidas e intercala o grupo pela ordem', () => {
    const blocos = blocosDaSecao({
      itens: [pergunta('p0', 0), pergunta('p1', 1), pergunta('p3', 3)],
      grupos: [grupo('g2', 2)],
    });

    expect(blocos).toEqual([
      { tipo: 'perguntas', itens: [pergunta('p0', 0), pergunta('p1', 1)] },
      { tipo: 'grupo', grupo: grupo('g2', 2) },
      { tipo: 'perguntas', itens: [pergunta('p3', 3)] },
    ]);
  });

  it('põe o grupo de ordem menor antes da pergunta', () => {
    const blocos = blocosDaSecao({
      itens: [pergunta('p1', 1)],
      grupos: [grupo('g0', 0)],
    });

    expect(blocos).toEqual([
      { tipo: 'grupo', grupo: grupo('g0', 0) },
      { tipo: 'perguntas', itens: [pergunta('p1', 1)] },
    ]);
  });

  it('numa seção só com perguntas devolve um único bloco', () => {
    const blocos = blocosDaSecao({
      itens: [pergunta('p0', 0), pergunta('p1', 1)],
      grupos: [],
    });

    expect(blocos).toEqual([{ tipo: 'perguntas', itens: [pergunta('p0', 0), pergunta('p1', 1)] }]);
  });

  it('numa seção só com grupos devolve um bloco por grupo', () => {
    const blocos = blocosDaSecao({
      itens: [],
      grupos: [grupo('g0', 0), grupo('g1', 1)],
    });

    expect(blocos).toEqual([
      { tipo: 'grupo', grupo: grupo('g0', 0) },
      { tipo: 'grupo', grupo: grupo('g1', 1) },
    ]);
  });

  it('numa seção vazia não devolve bloco', () => {
    expect(blocosDaSecao({ itens: [], grupos: [] })).toEqual([]);
  });
});
