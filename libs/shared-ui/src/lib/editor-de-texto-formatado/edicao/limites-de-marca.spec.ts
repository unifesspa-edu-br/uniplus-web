import { lerTexto } from '@uniplus/shared-ui/texto-formatado';
import { aplicarComando } from './aplicar-comando';
import { formatacaoAtiva } from './estado-da-formatacao';

it.each([
  [
    '*antes [link](https://example.org) depois*',
    'italico',
    'antes [link](https://example.org) depois',
  ],
  ['**a `x` b**', 'negrito', 'a `x` b'],
] as const)('desliga marca externa que envolve estrutura: %s', (selecao, comando, esperado) => {
  const texto = `prefixo ${selecao} sufixo`;
  const inicio = 'prefixo '.length;
  const estado = { texto, inicio, fim: inicio + selecao.length };
  expect(formatacaoAtiva(estado, comando)).toBe(true);
  const resultado = aplicarComando(estado, comando);
  expect(resultado.texto).toBe(`prefixo ${esperado} sufixo`);
  expect(lerTexto(resultado.texto)).toEqual(lerTexto(`prefixo ${esperado} sufixo`));
  expect(resultado.texto.slice(0, inicio)).toBe(texto.slice(0, inicio));
  expect(resultado.texto.slice(-' sufixo'.length)).toBe(texto.slice(estado.fim));
});

it.each([
  ['`a*b`', 'b'],
  ['\\*', '*'],
  ['[a*b](https://example.org) c*d', 'b'],
  ['a*b [c*d](https://example.org)', 'b'],
])('recusa pareamento entre contextos: %s', (texto, selecao) => {
  const inicio = texto.indexOf(selecao);
  const estado = { texto, inicio, fim: inicio + selecao.length };
  const resultado = aplicarComando(estado, 'italico');
  expect(resultado).toEqual(estado);
  expect(lerTexto(resultado.texto)).toEqual(lerTexto(texto));
  expect(resultado.texto.slice(0, inicio)).toBe(texto.slice(0, inicio));
  expect(resultado.texto.slice(estado.fim)).toBe(texto.slice(estado.fim));
});

it.each([
  ['[a*b](https://example.org) c*d', 'b'],
  ['`a*b` c*d', 'b'],
  ['``a*b`` c*d', 'b'],
  ['![a*b](https://example.org) c*d', 'b'],
  ['[x](https://example.org/a*(b)) c*d', 'b'],
  ['[x](<https://example.org/a)*b>) c*d', 'b'],
  ['\\*a*', '*a'],
])('recusa alteracao em estrutura ou literal: %s', (texto, selecao) => {
  const inicio = texto.indexOf(selecao);
  const estado = { texto, inicio, fim: inicio + selecao.length };
  const resultado = aplicarComando(estado, 'italico');
  expect(resultado).toEqual(estado);
  expect(lerTexto(resultado.texto)).toEqual(lerTexto(texto));
});

it('reconhece enfase entre linhas do mesmo paragrafo', () => {
  const texto = '*um\ndois*';
  const resultado = aplicarComando({ texto, inicio: 1, fim: 3 }, 'italico');
  expect(resultado.texto).toBe('um\ndois');
  expect(lerTexto(resultado.texto)).toEqual(lerTexto('um\ndois'));
});

it.each([
  ['a * b', 'b', 'a * *b*'],
  ['| a*b | c*d |', 'b', '| a*b | c*d |'],
  ['* item*', 'item', '* item*'],
  ['a*b\n\nc*d', 'b', 'a*b\n\nc*d'],
  ['[a*b](https://example.org) c*d', 'c', '[a*b](https://example.org) c*d'],
])('preserva os caracteres fora da selecao: %s', (texto, selecao, esperado) => {
  const inicio = texto.indexOf(selecao);
  const resultado = aplicarComando({ texto, inicio, fim: inicio + selecao.length }, 'italico');
  expect(resultado.texto).toBe(esperado);
  expect(lerTexto(resultado.texto)).toEqual(lerTexto(esperado));
  expect(resultado.texto.startsWith(texto.slice(0, inicio))).toBe(true);
  expect(resultado.texto.endsWith(texto.slice(inicio + selecao.length))).toBe(true);
});
