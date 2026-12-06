import { describe, expect, it } from 'vitest';

import { COM_LISTA, SO_IGUALDADE } from './operadores-de-exemplo.testing';
import { type CondicaoEmClausula } from './condicoes/condicoes-em-clausulas';
import { dadoEscolhivel, type DadoEscolhivel } from './condicoes/dados-escolhiveis';
import {
  QUEM_ATENDE_AS_CONDICOES,
  TODOS_OS_CANDIDATOS,
  descreverAlternativas,
  descreverCondicao,
  dadosParaLeitura,
  resumoDaRegra,
} from './leitura-de-condicoes';

const COR_RACA = dadoEscolhivel({
  codigo: 'COR_RACA',
  nome: 'Cor/raça',
  dominio: { codigo: 'OPCAO', rotulo: 'OPCAO' },
  valoresDominio: ['PRETA', 'PARDA', 'INDIGENA', 'NAO_DECLARADA'],
  valoresDominioDeclarados: [
    { codigo: 'PRETA', descricao: 'Preta' },
    { codigo: 'PARDA', descricao: 'Parda' },
    { codigo: 'INDIGENA', descricao: 'Indígena' },
    { codigo: 'NAO_DECLARADA', descricao: null },
  ],
  binding: 'CAMPO_FORMULARIO:corRaca',
  operadoresAdmitidos: COM_LISTA,
}) as DadoEscolhivel;
const ESCOLA_PUBLICA = dadoEscolhivel({
  codigo: 'ESCOLA_PUBLICA',
  nome: 'Cursou o ensino médio em escola pública',
  dominio: { codigo: 'SIM_OU_NAO', rotulo: 'SIM_OU_NAO' },
  binding: 'CAMPO_FORMULARIO:escolaPublica',
  operadoresAdmitidos: SO_IGUALDADE,
}) as DadoEscolhivel;
const DADOS = new Map([COR_RACA, ESCOLA_PUBLICA].map((dado) => [dado.codigo, dado]));

describe('leitura das condições', () => {
  it('nomeia o dado que saiu do catálogo e a condição ainda sem valor', () => {
    expect(descreverCondicao({ dado: 'RENDA', operador: 'IGUAL', valor: '1' }, undefined)).toBe(
      'RENDA — fora do catálogo',
    );
    expect(descreverCondicao({ dado: 'COR_RACA', operador: 'IGUAL', valor: '' }, COR_RACA)).toBe(
      'Cor/raça é (valor não escolhido)',
    );
  });

  it('mostra o valor pela descrição do cadastro, e pelo código só quando ele não tem descrição', () => {
    expect(
      descreverCondicao(
        { dado: 'COR_RACA', operador: 'ALGUM_DE', valor: '["PRETA","INDIGENA","NAO_DECLARADA"]' },
        COR_RACA,
      ),
    ).toBe('Cor/raça é um de Preta, Indígena, NAO_DECLARADA');
  });

  it('lê cada alternativa com as condições ligadas por "e", na ordem das cláusulas', () => {
    const condicoes: CondicaoEmClausula[] = [
      { clausula: 2, dado: 'COR_RACA', operador: 'IGUAL', valor: '"INDIGENA"' },
      { clausula: 1, dado: 'ESCOLA_PUBLICA', operador: 'IGUAL', valor: 'true' },
      { clausula: 1, dado: 'COR_RACA', operador: 'DIFERENTE', valor: '"PARDA"' },
    ];

    expect(descreverAlternativas(condicoes, DADOS)).toEqual([
      'Cursou o ensino médio em escola pública é sim e Cor/raça não é Parda',
      'Cor/raça é Indígena',
    ]);
  });

  it('resume a regra numa linha: sem condição vale para todos, e sem o catálogo a com condição só se anuncia', () => {
    const condicoes: CondicaoEmClausula[] = [
      { clausula: 1, dado: 'ESCOLA_PUBLICA', operador: 'IGUAL', valor: 'true' },
      { clausula: 2, dado: 'COR_RACA', operador: 'IGUAL', valor: '"INDIGENA"' },
    ];

    expect(resumoDaRegra([], null)).toBe(TODOS_OS_CANDIDATOS);
    expect(resumoDaRegra(condicoes, null)).toBe(QUEM_ATENDE_AS_CONDICOES);
    expect(resumoDaRegra(condicoes, DADOS)).toBe(
      'Cursou o ensino médio em escola pública é sim; ou Cor/raça é Indígena',
    );
  });
});

it('mostra que falta escolha quando a condição de lista está vazia', () => {
  expect(descreverCondicao({ dado: 'COR_RACA', operador: 'ALGUM_DE', valor: '' }, COR_RACA)).toBe(
    'Cor/raça é um de (valor não escolhido)',
  );
});

it('lê o valor booleano falso como não', () => {
  expect(
    descreverCondicao(
      { dado: 'ESCOLA_PUBLICA', operador: 'IGUAL', valor: 'false' },
      ESCOLA_PUBLICA,
    ),
  ).toBe('Cursou o ensino médio em escola pública é não');
});

it('omite da leitura os dados com domínio desconhecido', () => {
  const catalogo = [
    {
      codigo: 'A',
      nome: 'Alternativa',
      dominio: { codigo: 'OUTRO', rotulo: 'Outro' },
      binding: '',
      operadoresAdmitidos: [],
    },
  ];
  expect(dadosParaLeitura(catalogo).size).toBe(0);
});
