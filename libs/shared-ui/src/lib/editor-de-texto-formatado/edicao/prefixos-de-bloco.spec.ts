import { lerTexto } from '@uniplus/shared-ui/texto-formatado';
import { aplicarComando } from './aplicar-comando';

function aplicar(texto: string): string {
  return aplicarComando({ texto, inicio: 0, fim: texto.length }, 'negrito').texto;
}

describe('prefixos de bloco encadeados', () => {
  it('preserva lista em destaque', () => {
    const resultado = aplicar('> [!ERRO]\n> - item');
    expect(resultado).toBe('> [!ERRO]\n> - **item**');
    expect(lerTexto(resultado)).toMatchObject({
      avisos: [],
      blocos: [{ tipo: 'destaque', blocos: [{ tipo: 'lista' }] }],
    });
  });

  it('preserva lista aninhada em destaque', () => {
    const resultado = aplicar('> [!ERRO]\n> - a\n>     - b');
    expect(resultado).toBe('> [!ERRO]\n> - **a**\n>     - **b**');
    expect(lerTexto(resultado)).toMatchObject({
      avisos: [],
      blocos: [
        {
          tipo: 'destaque',
          blocos: [{ tipo: 'lista', itens: [[{ tipo: 'paragrafo' }, { tipo: 'lista' }]] }],
        },
      ],
    });
  });

  it('preserva titulo em destaque', () => {
    const resultado = aplicar('> [!ERRO]\n> ## Título');
    expect(resultado).toBe('> [!ERRO]\n> ## **Título**');
    expect(lerTexto(resultado)).toMatchObject({
      avisos: [],
      blocos: [{ tipo: 'destaque', blocos: [{ tipo: 'titulo', nivel: 2 }] }],
    });
  });

  it('preserva numeracao em lista aninhada', () => {
    const resultado = aplicar('- a\n    1. b');
    expect(resultado).toBe('- **a**\n    1. **b**');
    expect(lerTexto(resultado)).toMatchObject({
      avisos: [],
      blocos: [
        { tipo: 'lista', itens: [[{ tipo: 'paragrafo' }, { tipo: 'lista', numerada: true }]] },
      ],
    });
  });

  it('preserva citacao dupla com lista', () => {
    const texto = '> > - x';
    const resultado = aplicar(texto);
    expect(resultado).toBe('> > - **x**');
    expect(lerTexto(resultado).avisos).toEqual(lerTexto(texto).avisos);
    expect(lerTexto(resultado).blocos.map((bloco) => bloco.tipo)).toEqual(
      lerTexto(texto).blocos.map((bloco) => bloco.tipo),
    );
  });

  it('preserva tabela em destaque', () => {
    const resultado = aplicar('> [!ERRO]\n> | a | b |\n> | --- | --- |\n> | 1 | 2 |');
    expect(resultado).toBe('> [!ERRO]\n> | **a** | **b** |\n> | --- | --- |\n> | **1** | **2** |');
    expect(lerTexto(resultado)).toMatchObject({
      avisos: [],
      blocos: [{ tipo: 'destaque', blocos: [{ tipo: 'tabela' }] }],
    });
  });
  it.each(['+ > 2) ## x', '* > > - x', '  12) + > x', '> # - x'])(
    'preserva prefixos em qualquer ordem: %s',
    (texto) => {
      expect(aplicar(texto)).toBe(texto.slice(0, -1) + '**x**');
    },
  );

  it('preserva prefixo em selecao parcial de tabela', () => {
    const texto = '> | a | b |\n> | --- | --- |\n> | 1 | 2 |';
    const inicio = texto.indexOf('a');
    expect(aplicarComando({ texto, inicio, fim: texto.length }, 'negrito').texto).toBe(
      '> | **a** | **b** |\n> | --- | --- |\n> | **1** | **2** |',
    );
  });
});
