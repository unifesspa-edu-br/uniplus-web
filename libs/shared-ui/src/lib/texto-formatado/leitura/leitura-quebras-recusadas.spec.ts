// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { lerTexto } from './ler-texto';

describe('leitura: quebras em marcacao recusada', () => {
  it.each([
    ['`primeira\nsegunda` ~~riscado~~', 2],
    ['`primeira\nsegunda\nterceira` ~~riscado~~', 3],
    ['[primeira\nsegunda](caminho) ~~riscado~~', 2],
    ['[`primeira\nsegunda`](caminho) ~~riscado~~', 2],
  ])('localiza aviso depois de quebra em %s', (texto, linha) => {
    expect(lerTexto(texto).avisos.at(-1)).toEqual({
      linha,
      mensagem: 'Texto riscado não é aceito.',
    });
  });

  it.each([
    ['~~primeira\nsegunda~~', 'primeira segunda'],
    ['[primeira\nsegunda](caminho)', 'primeira segunda caminho'],
    ['~~primeira\\\nsegunda~~', 'primeira segunda'],
  ])('separa texto recusado em %s', (texto, esperado) => {
    expect(lerTexto(texto).blocos).toEqual([
      { tipo: 'paragrafo', trechos: [{ tipo: 'naoAceito', texto: esperado }] },
    ]);
  });
});
