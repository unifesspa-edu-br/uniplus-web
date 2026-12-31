import { describe, expect, it } from 'vitest';
import {
  alvoDaLinha,
  alvoDaPagina,
  pendentesDoSentido,
  temAsMesmasCausas,
} from './alvo-do-parecer';
import { linhaDoParecer } from './linha-do-parecer';
import {
  cursoClassificado,
  inscricaoDesfavoravel,
  inscricaoFavoravel,
} from './parecer-da-classificacao.testing';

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

  it('dá a cada opção de curso a posição, as notas, o desempate e o empate sem critério', () => {
    const segunda = cursoClassificado({
      opcao: 2,
      nome: 'Química',
      posicao: 4,
      notaFinal: 650,
      acrescimoAplicado: false,
      desempate: null,
      empateSemCriterio: null,
    });
    const inscricao = { ...inscricaoFavoravel('1'), cursos: [cursoClassificado(), segunda] };

    expect(linhaDoParecer(inscricao).cursos).toEqual([
      {
        titulo: '1ª opção: Física',
        conferencia: [
          'Posição: 12º',
          'Nota final: 740,5',
          'Nota sem acréscimo: 700,25',
          'Desempate: Maior nota em área (Redação)',
          'Empate sem critério nº 3',
        ],
      },
      { titulo: '2ª opção: Química', conferencia: ['Posição: 4º', 'Nota final: 650'] },
    ]);
  });

  it('não escreve zero para quem foi eliminado: diz que não há posição nem nota', () => {
    const [curso] = linhaDoParecer(inscricaoDesfavoravel('1')).cursos;

    expect(curso).toEqual({
      titulo: '1ª opção: Física (com eliminação neste curso)',
      conferencia: ['Sem posição', 'Sem nota'],
    });
  });

  it('leva os dados dos cursos ao diálogo só quando o parecer é de uma pessoa', () => {
    const uma = [linhaDoParecer(inscricaoFavoravel('1'))];
    const duas = [...uma, linhaDoParecer(inscricaoFavoravel('2'))];

    expect(alvoDaLinha(uma[0]).cursos).toEqual(uma[0].cursos);
    expect(alvoDaPagina(uma, 'FAVORAVEL').cursos).toEqual(uma[0].cursos);
    expect(alvoDaPagina(duas, 'FAVORAVEL').cursos).toEqual([]);
  });
});
