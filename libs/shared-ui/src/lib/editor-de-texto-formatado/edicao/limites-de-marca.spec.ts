import { ehRecusa } from './motivo-da-recusa';
import { aplicado } from './resultado-de-teste';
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
  const resultado = aplicado(aplicarComando(estado, comando));
  expect(resultado.texto).toBe(`prefixo ${esperado} sufixo`);
  expect(lerTexto(resultado.texto)).toEqual(lerTexto(`prefixo ${esperado} sufixo`));
  expect(resultado.texto.slice(0, inicio)).toBe(texto.slice(0, inicio));
  expect(resultado.texto.slice(-' sufixo'.length)).toBe(texto.slice(estado.fim));
});

it.each([
  ['`a*b`', 'b', 'corta-formatacao'],
  ['\\*', '*', 'corta-formatacao'],
  ['[a*b](https://example.org) c*d', 'b', 'caractere-vizinho'],
  ['a*b [c*d](https://example.org)', 'b', 'caractere-vizinho'],
])('recusa pareamento entre contextos: %s', (texto, selecao, motivo) => {
  const inicio = texto.indexOf(selecao);
  const estado = { texto, inicio, fim: inicio + selecao.length };
  const resultado = aplicarComando(estado, 'italico');
  expect(resultado).toEqual({ recusa: motivo });
  const preservado = estado;
  expect(lerTexto(preservado.texto)).toEqual(lerTexto(texto));
  expect(preservado.texto.slice(0, inicio)).toBe(texto.slice(0, inicio));
  expect(preservado.texto.slice(estado.fim)).toBe(texto.slice(estado.fim));
});

it.each([
  ['[a*b](https://example.org) c*d', 'b', 'caractere-vizinho'],
  ['`a*b` c*d', 'b', 'corta-formatacao'],
  ['``a*b`` c*d', 'b', 'corta-formatacao'],
  ['![a*b](https://example.org) c*d', 'b', 'corta-formatacao'],
  ['[x](https://example.org/a*(b)) c*d', 'b', 'corta-formatacao'],
  ['[x](<https://example.org/a)*b>) c*d', 'b', 'corta-formatacao'],
  ['\\*a*', '*a', 'corta-formatacao'],
])('recusa alteracao em estrutura ou literal: %s', (texto, selecao, motivo) => {
  const inicio = texto.indexOf(selecao);
  const estado = { texto, inicio, fim: inicio + selecao.length };
  const resultado = aplicarComando(estado, 'italico');
  expect(resultado).toEqual({ recusa: motivo });
  const preservado = estado;
  expect(lerTexto(preservado.texto)).toEqual(lerTexto(texto));
});

it('reconhece enfase entre linhas do mesmo paragrafo', () => {
  const texto = '*um\ndois*';
  const resultado = aplicado(aplicarComando({ texto, inicio: 1, fim: 3 }, 'italico'));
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
  const preservado = ehRecusa(resultado)
    ? estadoOriginal(texto, inicio, selecao, resultado)
    : resultado;
  expect(preservado.texto).toBe(esperado);
  expect(lerTexto(preservado.texto)).toEqual(lerTexto(esperado));
  expect(preservado.texto.startsWith(texto.slice(0, inicio))).toBe(true);
  expect(preservado.texto.endsWith(texto.slice(inicio + selecao.length))).toBe(true);
});

function estadoOriginal(
  texto: string,
  inicio: number,
  selecao: string,
  recusa: { recusa: string },
) {
  expect(['corta-formatacao', 'caractere-vizinho', 'mudaria-o-texto']).toContain(recusa.recusa);
  return { texto, inicio, fim: inicio + selecao.length };
}
