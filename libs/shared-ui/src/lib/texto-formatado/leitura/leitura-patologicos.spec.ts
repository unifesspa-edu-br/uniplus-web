// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { lerTexto } from './ler-texto';
import { CASOS_DE_ANINHAMENTO_EXCESSIVO } from './casos-da-leitura';

describe('leitura: patologicos', () => {
  it.each(CASOS_DE_ANINHAMENTO_EXCESSIVO)('recusa aninhamento excessivo', (texto) => {
    expect(lerTexto(texto)).toEqual({
      blocos: [{ tipo: 'paragrafo', trechos: [{ tipo: 'texto', texto }] }],
      avisos: [{ linha: 1, mensagem: 'Marcações aninhadas demais; simplifique o texto.' }],
    });
  });

  it('aceita 127 níveis e recusa citação', () => {
    expect(lerTexto('>'.repeat(127) + 'x').avisos[0].mensagem).toBe(
      'Citação não é aceita; use um dos destaques.',
    );
  });

  it.each([
    ['citações separadas abaixo do limite', '> '.repeat(127) + 'x', false],
    ['citações separadas no limite', '> '.repeat(128) + 'x', true],
    ['citações e lista abaixo do limite', '> '.repeat(125) + '- x', false],
    ['citações e lista no limite', '> '.repeat(126) + '- x', true],
    ['colchetes de link', '['.repeat(150) + 'x' + '](u)'.repeat(150), false],
    ['ênfase', '*a _'.repeat(150), false],
  ])('fronteira da web: %s', (_, texto, excede) => {
    expect(
      lerTexto(texto).avisos.some(
        (aviso) => aviso.mensagem === 'Marcações aninhadas demais; simplifique o texto.',
      ),
    ).toBe(excede);
  });

  it('recusa listas aninhadas acima do limite', () => {
    const texto = Array.from({ length: 129 }, (_, nivel) => '  '.repeat(nivel) + '- item').join(
      '\n',
    );
    expect(lerTexto(texto).avisos[0].mensagem).toBe(
      'Marcações aninhadas demais; simplifique o texto.',
    );
  });

  it('não confunde colchetes literais com estruturas', () => {
    expect(lerTexto('['.repeat(129) + 'texto').avisos).toEqual([]);
  });

  it.each(['*'.repeat(5000), 'a'.repeat(20000)])('lê entrada longa sem exceção', (texto) => {
    expect(() => lerTexto(texto)).not.toThrow();
  });

  it('retorna para entradas longas', () => {
    for (const caractere of ['[', '>', '*'])
      expect(lerTexto(caractere.repeat(20000))).toBeDefined();
  });

  it('recusa milhares de citações da web sem exceção', () => {
    const texto = '>'.repeat(20000) + 'x';
    expect(lerTexto(texto).avisos).toEqual([
      { linha: 1, mensagem: 'Marcações aninhadas demais; simplifique o texto.' },
    ]);
  });
});
