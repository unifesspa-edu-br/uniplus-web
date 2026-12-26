import { describe, expect, it } from 'vitest';
import {
  alvoDaLinha,
  alvoDaPagina,
  pendentesDoSentido,
  temAsMesmasCausas,
} from './alvo-do-parecer';
import { linhaDoParecer } from './linha-do-parecer';
import { inscricaoDesfavoravel, inscricaoFavoravel } from './parecer-da-classificacao.testing';

describe('linha do parecer', () => {
  it('identifica sem número pelo fim do código, sem outro dado da pessoa', () => {
    const linha = linhaDoParecer({
      ...inscricaoFavoravel('abcdef123456'),
      numeroInscricao: undefined,
    });

    expect(linha.numero).toBeNull();
    expect(linha.identificacao).toBe('sem número, código 123456');
  });

  it('reúne na página só quem precisa de parecer no sentido pedido', () => {
    const comParecer = { ...linhaDoParecer(inscricaoFavoravel('2')), pendente: false };
    const linhas = [
      linhaDoParecer(inscricaoFavoravel('1')),
      comParecer,
      linhaDoParecer(inscricaoDesfavoravel('3')),
    ];

    expect(pendentesDoSentido(linhas, 'FAVORAVEL').map((linha) => linha.id)).toEqual(['1']);
    expect(alvoDaPagina(linhas, 'DESFAVORAVEL').escopo).toMatchObject({ ids: ['3'] });
    expect(alvoDaLinha(comParecer).escopo).toMatchObject({ ids: ['2'] });
  });

  it('distingue conjuntos de causas pelo grupo da API', () => {
    const mesma = [inscricaoDesfavoravel('1', 'falta'), inscricaoDesfavoravel('2', 'falta')].map(
      linhaDoParecer,
    );
    const outra = linhaDoParecer(inscricaoDesfavoravel('3', 'redacao'));

    expect(temAsMesmasCausas(mesma)).toBe(true);
    expect(temAsMesmasCausas([...mesma, outra])).toBe(false);
  });
});
