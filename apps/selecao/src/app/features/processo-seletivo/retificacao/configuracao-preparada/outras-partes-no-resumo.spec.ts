import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { mudancasDasOutrasPartes } from './outras-partes-no-resumo';

const linhas = (publicado: object, arquivo: object) =>
  mudancasDasOutrasPartes(
    publicado as DocumentoDaConfiguracao,
    arquivo as DocumentoDaConfiguracao,
  ).map(({ itens }) => itens);
const criterio = (codigo: string) => ({ regra: { codigo, versao: '1' } });
const classificacao = (...codigos: string[]) => ({
  classificacao: { criteriosDeDesempate: codigos.map(criterio) },
});

describe('mudancasDasOutrasPartes', () => {
  it('dá o nome da parte incluída e da alterada, até quando só a ordem dos critérios muda', () => {
    const arquivo = { ...classificacao('B', 'A'), taxaDeInscricao: { cobra: true } };

    expect(linhas(classificacao('A', 'B'), arquivo)).toEqual([
      ['Taxa de inscrição'],
      ['Classificação'],
    ]);
  });

  it('mostra a troca de ordem das áreas do Enem no critério de desempate', () => {
    const areas = (...codigos: string[]) => ({
      classificacao: {
        criteriosDeDesempate: [{ ...criterio('A'), parametros: { areas: codigos } }],
      },
    });

    expect(linhas(areas('X', 'Y'), areas('Y', 'X'))).toEqual([[], ['Classificação']]);
    expect(linhas(areas('X', 'Y'), areas('X', 'Y'))).toEqual([[], []]);
  });

  it('não escreve nada para o que só a API devolve nem para a parte que sai', () => {
    expect(
      linhas(
        { taxaDeInscricao: { cobra: false }, fada: { aplica: false, regra: criterio('F').regra } },
        { taxaDeInscricao: { cobra: false, fundamentos: [] } },
      ),
    ).toEqual([[], []]);
  });
});
