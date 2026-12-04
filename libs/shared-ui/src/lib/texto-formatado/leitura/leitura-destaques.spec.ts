// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { lerTexto } from './ler-texto';

describe('leitura: destaques', () => {
  it.each(['informacao', 'erro', 'atencao', 'sucesso'])(
    'lê destaque %s nas duas formas',
    (marcador) => {
      for (const nome of [marcador, marcador.toUpperCase()]) {
        expect(lerTexto(`> [!${nome}]\n> Texto`).blocos).toMatchObject([
          { tipo: 'destaque', destaque: marcador },
        ]);
      }
    },
  );

  it('preserva parágrafos, lista e link em um destaque', () => {
    const resultado = lerTexto(
      '> [!ATENCAO]\n> Primeiro.\n>\n> Segundo [link](https://exemplo.org).\n>\n> - Item',
    );
    expect(resultado.avisos).toEqual([]);
    expect(resultado.blocos).toMatchObject([
      {
        tipo: 'destaque',
        blocos: [
          { tipo: 'paragrafo' },
          {
            tipo: 'paragrafo',
            trechos: [{ tipo: 'texto' }, { tipo: 'link' }, { tipo: 'texto', texto: '.' }],
          },
          { tipo: 'lista' },
        ],
      },
    ]);
  });
});
