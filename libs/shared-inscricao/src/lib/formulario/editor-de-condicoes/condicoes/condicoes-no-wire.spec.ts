import { describe, expect, it } from 'vitest';
import {
  type ClausulasNoWire,
  clausulasDaResposta,
  deClausulasDoWire,
  predicadoComOperadores,
} from './condicoes-no-wire';

const EM_MAIUSCULAS = (codigo: string): string => codigo.toUpperCase();
const SOMENTE_IGUAL = (codigo: string): string | null => (codigo === 'igual' ? 'IGUAL' : null);

describe('predicadoComOperadores', () => {
  it('troca o operador conhecido pelo que o tradutor devolve', () => {
    const clausulas: ClausulasNoWire = [[{ dado: 'idade', operador: 'igual', valor: 18 }]];

    expect(predicadoComOperadores(clausulas, SOMENTE_IGUAL)).toEqual([
      [{ dado: 'idade', operador: 'IGUAL', valor: 18 }],
    ]);
  });

  it('troca o operador desconhecido pelo que o tradutor devolve para ele', () => {
    const clausulas: ClausulasNoWire = [[{ dado: 'idade', operador: 'parecido', valor: 18 }]];

    expect(predicadoComOperadores(clausulas, SOMENTE_IGUAL)).toEqual([
      [{ dado: 'idade', operador: null, valor: 18 }],
    ]);
  });

  it('mantém nulo o predicado nulo', () => {
    expect(predicadoComOperadores(null, EM_MAIUSCULAS)).toBeNull();
  });

  it('mantém indefinido o predicado indefinido', () => {
    expect(predicadoComOperadores(undefined, EM_MAIUSCULAS)).toBeUndefined();
  });

  it('mantém a ordem das cláusulas e das condições, o dado e o valor', () => {
    const clausulas: ClausulasNoWire = [
      [
        { dado: 'a', operador: 'x', valor: true },
        { dado: 'b', operador: 'y', valor: ['AC'] },
      ],
      [{ dado: 'c', operador: 'z', valor: 'PRETA' }],
    ];

    expect(predicadoComOperadores(clausulas, EM_MAIUSCULAS)).toEqual([
      [
        { dado: 'a', operador: 'X', valor: true },
        { dado: 'b', operador: 'Y', valor: ['AC'] },
      ],
      [{ dado: 'c', operador: 'Z', valor: 'PRETA' }],
    ]);
  });
});

describe('operador da resposta da API', () => {
  const DA_RESPOSTA = [
    [
      {
        dado: 'idade',
        operador: { codigo: 'MAIOR_OU_IGUAL', rotulo: 'Maior ou igual a' },
        valor: 18,
      },
    ],
  ];

  it('vira só o código quando o predicado vai ao pedido', () => {
    expect(clausulasDaResposta(DA_RESPOSTA)).toEqual([
      [{ dado: 'idade', operador: 'MAIOR_OU_IGUAL', valor: 18 }],
    ]);
  });

  it('deixa ausente o predicado que a resposta não traz', () => {
    expect(clausulasDaResposta(null)).toBeNull();
    expect(clausulasDaResposta(undefined)).toBeNull();
  });

  it('é lido pelo código na lista que o editor edita', () => {
    expect(deClausulasDoWire(DA_RESPOSTA)).toEqual([
      { clausula: 1, dado: 'idade', operador: 'MAIOR_OU_IGUAL', valor: '18' },
    ]);
  });
});
