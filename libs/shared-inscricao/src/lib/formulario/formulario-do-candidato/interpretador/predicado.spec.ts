import { describe, expect, it } from 'vitest';
import {
  avaliarOuVerdadeiro,
  avaliarPredicado,
  comparaComLista,
  ehNegacao,
  ehOperador,
  dadosCitadosPor,
  type Condicao,
} from './predicado';
import { DADO_NAO_APLICAVEL, DADO_NAO_INFORMADO, resolvido } from './logica';
import type { ValorJson } from './regras-do-formulario';

function avaliar(condicao: Condicao, valor: ValorJson) {
  return avaliarPredicado({ clausulas: [[condicao]] }, new Map([['A', resolvido(valor)]]));
}

describe('operadores do predicado', () => {
  it('só EM e NENHUM_DE comparam com uma lista', () => {
    expect(['ALGUM_DE', 'NENHUM_DE'].every(comparaComLista)).toBe(true);
    expect(['IGUAL', 'DIFERENTE', 'MAIOR_IGUAL', 'MENOR_IGUAL'].some(comparaComLista)).toBe(false);
  });

  it('só DIFERENTE e NENHUM_DE são negação', () => {
    expect(['DIFERENTE', 'NENHUM_DE'].every(ehNegacao)).toBe(true);
    expect(['IGUAL', 'ALGUM_DE', 'MAIOR_IGUAL', 'MENOR_IGUAL', ''].some(ehNegacao)).toBe(false);
  });

  it('o operador desconhecido não é reconhecido', () => {
    expect(ehOperador('IGUAL')).toBe(true);
    expect(ehOperador('PARECIDO')).toBe(false);
  });
});

it('predicado ausente vale sempre e o vazio é falso', () => {
  expect(avaliarOuVerdadeiro(null, new Map())).toBe('VERDADEIRO');
  expect(avaliarPredicado({ clausulas: [] }, new Map())).toBe('FALSO');
});

it('lista dados citados sem duplicatas', () => {
  const condicao: Condicao = { dado: 'A', operador: 'IGUAL', valor: true };
  expect(dadosCitadosPor({ clausulas: [[condicao, condicao]] })).toEqual(['A']);
  expect(dadosCitadosPor(null)).toEqual([]);
});

it('mantém indeterminação quando falta dado', () => {
  const predicado = { clausulas: [[{ dado: 'A', operador: 'IGUAL' as const, valor: true }]] };
  expect(avaliarPredicado(predicado, new Map())).toBe('INDETERMINADO');
});

it('dado não aplicável ou não informado não satisfaz nem negação', () => {
  const predicado = { clausulas: [[{ dado: 'A', operador: 'DIFERENTE' as const, valor: true }]] };
  expect(avaliarPredicado(predicado, new Map([['A', DADO_NAO_APLICAVEL]]))).toBe('FALSO');
  expect(avaliarPredicado(predicado, new Map([['A', DADO_NAO_INFORMADO]]))).toBe('FALSO');
});

it('compara igualdade e sua negação em valores da mesma forma', () => {
  expect(avaliar({ dado: 'A', operador: 'IGUAL', valor: 'Sim' }, 'Sim')).toBe('VERDADEIRO');
  expect(avaliar({ dado: 'A', operador: 'DIFERENTE', valor: 'Sim' }, 'Não')).toBe('VERDADEIRO');
});

it('mantém indeterminada a comparação de formas diferentes', () => {
  expect(avaliar({ dado: 'A', operador: 'DIFERENTE', valor: 1 }, '1')).toBe('INDETERMINADO');
});

it('compara número nos limites inclusivos', () => {
  expect(avaliar({ dado: 'A', operador: 'MAIOR_IGUAL', valor: 2 }, 2)).toBe('VERDADEIRO');
  expect(avaliar({ dado: 'A', operador: 'MENOR_IGUAL', valor: 2 }, 3)).toBe('FALSO');
});

it('compara valores escolhidos com a lista configurada', () => {
  expect(avaliar({ dado: 'A', operador: 'ALGUM_DE', valor: ['B', 'C'] }, ['A', 'B'])).toBe(
    'VERDADEIRO',
  );
  expect(avaliar({ dado: 'A', operador: 'NENHUM_DE', valor: ['B'] }, 'A')).toBe('VERDADEIRO');
  expect(avaliar({ dado: 'A', operador: 'IGUAL', valor: 'A' }, ['A', 'B'])).toBe('VERDADEIRO');
});
