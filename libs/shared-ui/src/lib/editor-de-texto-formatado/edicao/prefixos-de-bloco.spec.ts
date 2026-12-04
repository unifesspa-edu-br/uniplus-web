import { aplicado } from './resultado-de-teste';
import { lerTexto } from '@uniplus/shared-ui/texto-formatado';
import { aplicarComando } from './aplicar-comando';

function aplicar(texto: string): string {
  return aplicado(aplicarComando({ texto, inicio: 0, fim: texto.length }, 'negrito')).texto;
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

  it('recusa marcar lista em citação dupla que a leitura não aceita', () => {
    const texto = '> > - x';
    const resultado = aplicarComando({ texto, inicio: 0, fim: texto.length }, 'negrito');
    expect(resultado).toEqual({ recusa: 'mudaria-o-texto' });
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
    'recusa marcar prefixos com citação que a leitura não aceita: %s',
    (texto) => {
      const resultado = aplicarComando({ texto, inicio: 0, fim: texto.length }, 'negrito');
      expect(resultado).toEqual({ recusa: 'mudaria-o-texto' });
    },
  );

  it('recusa marcar seleção parcial de tabela em citação que a leitura não aceita', () => {
    const texto = '> | a | b |\n> | --- | --- |\n> | 1 | 2 |';
    const inicio = texto.indexOf('a');
    const resultado = aplicarComando({ texto, inicio, fim: texto.length }, 'negrito');
    expect(resultado).toEqual({ recusa: 'mudaria-o-texto' });
  });
});
