import { aplicado } from './resultado-de-teste';
import { aplicarComando, type ComandoDeFormatacao } from './aplicar-comando';

function aplicar(texto: string, comando: Exclude<ComandoDeFormatacao, 'link'>): string {
  return aplicado(aplicarComando({ texto, inicio: 0, fim: texto.length }, comando)).texto;
}

it.each([
  ['negrito', '  **texto** '],
  ['italico', '  *texto* '],
] as const)('preserva espaços ao redor: %s', (comando, esperado) => {
  expect(aplicar('  texto ', comando)).toBe(esperado);
});
it.each(['negrito', 'italico'] as const)(
  'preserva espaços selecionados e insere texto apenas com cursor vazio: %s',
  (comando) => {
    expect(aplicarComando({ texto: '  ', inicio: 0, fim: 2 }, comando)).toEqual({
      recusa: 'sem-conteudo',
    });
    expect(aplicado(aplicarComando({ texto: '  ', inicio: 0, fim: 0 }, comando)).texto).toBe(
      aplicar('', comando) + '  ',
    );
  },
);
it.each(['negrito', 'italico'] as const)('envolve cada parágrafo: %s', (comando) => {
  const marca = comando === 'negrito' ? '**' : '*';
  expect(aplicar('a\n\nb', comando)).toBe(`${marca}a${marca}\n\n${marca}b${marca}`);
});
it.each(['- item', '1. item', '# item'])('preserva prefixo de bloco: %s', (texto) => {
  expect(aplicar(texto, 'negrito')).toBe(texto.replace('item', '**item**'));
});
