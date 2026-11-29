import { describe, expect, it } from 'vitest';

import { alvosDoControleDosParametros, idsDosParametros } from './ids-dos-parametros';
import type { CampoDosParametros } from './parametros-do-recurso';

const PREFIXO = 'recurso-x';

const IDS_ESPERADOS = {
  prazoDeInterposicao: {
    valor: 'recurso-x-prazo-interposicao-valor',
    unidade: 'recurso-x-prazo-interposicao-unidade',
    recusasDoValor: 'recurso-x-prazo-interposicao-recusas-valor',
    recusasDaUnidade: 'recurso-x-prazo-interposicao-recusas-unidade',
    situacao: 'recurso-x-prazo-interposicao-situacao',
    ajuda: 'recurso-x-prazo-interposicao-ajuda',
  },
  prazoDaSegundaInstancia: {
    valor: 'recurso-x-prazo-segunda-valor',
    unidade: 'recurso-x-prazo-segunda-unidade',
    recusasDoValor: 'recurso-x-prazo-segunda-recusas-valor',
    recusasDaUnidade: 'recurso-x-prazo-segunda-recusas-unidade',
    situacao: 'recurso-x-prazo-segunda-situacao',
    retirar: 'recurso-x-prazo-segunda-retirar',
  },
  instanciaSuperior: {
    sim: 'recurso-x-superior-sim',
    nao: 'recurso-x-superior-nao',
    ajuda: 'recurso-x-superior-ajuda',
    encerra: 'recurso-x-superior-encerra',
    erro: 'recurso-x-superior-erro',
    recusas: 'recurso-x-superior-recusas',
  },
  efeito: 'recurso-x-efeito',
  quemPodeRecorrer: 'recurso-x-quem-pode-recorrer',
  formularioCodigo: 'recurso-x-formulario',
  guarda: 'recurso-x-guarda',
  aviso: 'recurso-x-aviso',
};

describe('idsDosParametros', () => {
  it('deriva todos os ids do prefixo da tela, para a fase e a etapa não colidirem', () => {
    expect(idsDosParametros(PREFIXO)).toEqual(IDS_ESPERADOS);
  });

  it('não repete id entre as partes', () => {
    const { prazoDeInterposicao, prazoDaSegundaInstancia, instanciaSuperior, ...resto } =
      idsDosParametros(PREFIXO);
    const todos = [
      ...Object.values(prazoDeInterposicao),
      ...Object.values(prazoDaSegundaInstancia),
      ...Object.values(instanciaSuperior),
      ...Object.values(resto),
    ];

    expect(new Set(todos).size).toBe(todos.length);
  });
});

describe('alvosDoControleDosParametros', () => {
  it.each<[CampoDosParametros, readonly string[]]>([
    ['prazoValor', ['recurso-x-prazo-interposicao-valor']],
    [
      'prazoUnidade',
      ['recurso-x-prazo-interposicao-unidade', 'recurso-x-prazo-interposicao-situacao'],
    ],
    ['prazoSegundaInstanciaValor', ['recurso-x-prazo-segunda-valor']],
    [
      'prazoSegundaInstanciaUnidade',
      ['recurso-x-prazo-segunda-unidade', 'recurso-x-prazo-segunda-situacao'],
    ],
  ])('leva %s aos controles dele, do preferido ao de reserva', (controle, esperados) => {
    expect(alvosDoControleDosParametros(PREFIXO, controle, null)).toEqual(esperados);
  });

  it.each<[CampoDosParametros, readonly string[]]>([
    ['efeitoSuspensivo', ['recurso-x-efeito-grupo']],
    ['quemPodeRecorrer', ['recurso-x-quem-pode-recorrer-grupo']],
    ['guardaDaVaga', ['recurso-x-guarda-grupo']],
  ])('leva a escolha %s aos controles dela', (controle, esperados) => {
    expect(alvosDoControleDosParametros(PREFIXO, controle, null)).toEqual(esperados);
  });

  it.each([
    [true, 'recurso-x-superior-sim'],
    [false, 'recurso-x-superior-nao'],
    [null, 'recurso-x-superior-sim'],
  ])(
    'leva a instância superior à opção marcada (%s), ou à primeira sem marca',
    (marcada, opcao) => {
      expect(alvosDoControleDosParametros(PREFIXO, 'admiteInstanciaSuperior', marcada)).toEqual([
        opcao,
        'recurso-x-superior-recusas',
      ]);
    },
  );
});
