import { aplicarComando, type ComandoDeFormatacao } from './aplicar-comando';

function aplicar(texto: string, comando: ComandoDeFormatacao): string {
  return aplicarComando({ texto, inicio: 0, fim: texto.length }, comando).texto;
}

describe('envolvimento da seleção', () => {
  it.each([
    ['negrito', '  **texto** '],
    ['italico', '  *texto* '],
    ['link', '  [texto](https://endereco.exemplo.br) '],
  ] as const)('preserva espaços ao redor: %s', (comando, esperado) => {
    expect(aplicar('  texto ', comando)).toBe(esperado);
  });
  it.each(['negrito', 'italico', 'link'] as const)(
    'trata espaços como seleção vazia: %s',
    (comando) => {
      expect(aplicar('  ', comando)).toBe(aplicar('', comando) + '  ');
    },
  );
  it.each(['negrito', 'italico'] as const)('envolve cada parágrafo: %s', (comando) => {
    const marca = comando === 'negrito' ? '**' : '*';
    expect(aplicar('a\n\nb', comando)).toBe(`${marca}a${marca}\n\n${marca}b${marca}`);
  });
  it.each(['- item', '1. item', '# item'])('preserva prefixo de bloco: %s', (texto) => {
    expect(aplicar(texto, 'negrito')).toBe(texto.replace('item', '**item**'));
  });
  it('preserva linhas e prefixos ao criar link em várias linhas', () => {
    expect(aplicar('a\r\nb', 'link')).toBe('a\r\nb');
  });
});
