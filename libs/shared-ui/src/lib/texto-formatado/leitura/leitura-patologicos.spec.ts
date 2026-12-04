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

  it('aceita 128 níveis e recusa citação', () => {
    expect(lerTexto('>'.repeat(128) + 'x').avisos[0].mensagem)
      .toBe('Citação não é aceita; use um dos destaques.');
  });

  it.each(['*'.repeat(5000), 'a'.repeat(20000)])('lê entrada longa sem exceção', (texto) => {
    expect(() => lerTexto(texto)).not.toThrow();
  });

  it('retorna para entradas longas', () => {
    for (const caractere of ['[', '>', '*'])
      expect(lerTexto(caractere.repeat(20000))).toBeDefined();
  });
});
