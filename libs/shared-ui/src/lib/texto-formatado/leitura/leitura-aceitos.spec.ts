// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { lerTexto } from './ler-texto';
import { enderecoPermitido } from './endereco-permitido';

describe('leitura: aceitos', () => {
  it.each([1, 2, 3, 4])('preserva o nível %i do título', (nivel) => {
    expect(lerTexto(`${'#'.repeat(nivel)} Título`).blocos[0]).toMatchObject({
      tipo: 'titulo',
      nivel,
    });
  });

  it('lê parágrafos, ênfases e quebras', () => {
    expect(lerTexto('Olá *mundo* e **todos**  \nOutra linha').blocos).toEqual([
      {
        tipo: 'paragrafo',
        trechos: [
          { tipo: 'texto', texto: 'Olá ' },
          { tipo: 'enfase', trechos: [{ tipo: 'texto', texto: 'mundo' }] },
          { tipo: 'texto', texto: ' e ' },
          { tipo: 'enfaseForte', trechos: [{ tipo: 'texto', texto: 'todos' }] },
          { tipo: 'quebraDeLinha' },
          { tipo: 'texto', texto: 'Outra linha' },
        ],
      },
    ]);
  });

  it('trata a quebra simples dentro do parágrafo como espaço', () => {
    expect(lerTexto('Ao aceitar, fico autenticado(a)\ncom a minha conta').blocos).toEqual([
      {
        tipo: 'paragrafo',
        trechos: [
          { tipo: 'texto', texto: 'Ao aceitar, fico autenticado(a)' },
          { tipo: 'texto', texto: ' ' },
          { tipo: 'texto', texto: 'com a minha conta' },
        ],
      },
    ]);
  });

  it.each(['https://exemplo.org', 'http://exemplo.org', 'mailto:pessoa@exemplo.org'])(
    'aceita %s',
    (endereco) => {
      expect(enderecoPermitido(endereco)).toBe(true);
      expect(lerTexto(`[endereço](${endereco})`).blocos).toMatchObject([
        { trechos: [{ tipo: 'link', endereco }] },
      ]);
    },
  );

  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:teste',
    'data:text/html,teste',
    'vbscript:teste',
    '/relativo',
    '#secao',
  ])('recusa %s', (endereco) => {
    expect(enderecoPermitido(endereco)).toBe(false);
    expect(lerTexto(`[endereço](<${endereco}>)`).avisos.length).toBeGreaterThan(0);
  });

  it('lê listas, citação, separação e tabela', () => {
    const texto =
      '- Um\n  - Dois\n\n1. Três\n\n> Citação\n\n---\n\n| A | B | C |\n| :- | :-: | -: |\n| x | y | z |';
    const blocos = lerTexto(texto).blocos;
    expect(blocos.map((bloco) => bloco.tipo)).toEqual([
      'lista',
      'lista',
      'paragrafo',
      'paragrafo',
      'tabela',
    ]);
    expect(blocos[4]).toMatchObject({ alinhamentos: ['esquerda', 'centro', 'direita'] });
  });

  it('mantém endereço solto como texto sem aviso', () => {
    expect(lerTexto('https://exemplo.org')).toEqual({
      blocos: [{ tipo: 'paragrafo', trechos: [{ tipo: 'texto', texto: 'https://exemplo.org' }] }],
      avisos: [],
    });
  });
});
