import { describe, expect, it } from 'vitest';

import { pendenciasDoPreenchimento, pendenciasDoQuadro } from './conferencia-das-vagas';
import type { RegraCatalogoDto } from '@uniplus/shared-data/selecao';
import { AC, distribuicao } from './distribuicao-de-vagas.testing';

describe('pendenciasDoQuadro — modalidade com nome', () => {
  const semQuantidade = distribuicao({
    modalidades: [{ id: AC.id, codigo: 'ZZ_TESTE', nome: 'Modalidade de teste Alfa' }],
    quadro: [],
  });

  it('cita o código com o nome da coluna em falta', () => {
    const colunas = [{ id: AC.id, codigo: 'ZZ_TESTE', nome: 'Modalidade de teste Alfa' }];

    expect(pendenciasDoQuadro([semQuantidade], colunas, () => true)).toEqual([
      '1 oferta sem a quantidade de ZZ_TESTE — Modalidade de teste Alfa',
    ]);
  });

  it('cita só o código quando a coluna não tem nome', () => {
    const colunas = [{ id: AC.id, codigo: 'ZZ_TESTE', nome: '' }];

    expect(pendenciasDoQuadro([semQuantidade], colunas, () => true)).toEqual([
      '1 oferta sem a quantidade de ZZ_TESTE',
    ]);
  });

  it('não cobra a quantidade da oferta que não declara a modalidade', () => {
    const colunas = [{ id: AC.id, codigo: 'ZZ_TESTE', nome: '' }];

    expect(pendenciasDoQuadro([semQuantidade], colunas, () => false)).toEqual([]);
  });
});

describe('pendências do preenchimento', () => {
  const vazia = {
    regraDeOcupacao: null,
    regraDoQuadro: null,
    regraDoMomento: null,
    ordemDeOcupacao: [],
  };
  const regra = (codigo: string) => ({ codigo, versao: '1' }) as RegraCatalogoDto;

  it('pede as duas regras quando há escolhas sem seleção', () => {
    const opcoes = {
      conjunto: [],
      ocupacao: [regra('a'), regra('b')],
      quadro: [regra('c'), regra('d')],
      momento: [],
    };
    expect(pendenciasDoPreenchimento(vazia, opcoes)).toEqual([
      'Escolha a regra de ocupação.',
      'Escolha a regra do quadro de remanejamento.',
    ]);
  });

  it('não pede regras ausentes nem regras únicas aplicadas automaticamente', () => {
    const opcoes = { conjunto: [], ocupacao: [regra('a')], quadro: [], momento: [] };
    expect(pendenciasDoPreenchimento(vazia, opcoes)).toEqual([]);
  });

  it('aceita as regras escolhidas entre várias opções', () => {
    const opcoes = {
      conjunto: [],
      ocupacao: [regra('a'), regra('b')],
      quadro: [regra('c'), regra('d')],
      momento: [],
    };
    expect(
      pendenciasDoPreenchimento(
        {
          ...vazia,
          regraDeOcupacao: { codigo: 'a', versao: '1' },
          regraDoQuadro: { codigo: 'c', versao: '1' },
        },
        opcoes,
      ),
    ).toEqual([]);
  });
});
