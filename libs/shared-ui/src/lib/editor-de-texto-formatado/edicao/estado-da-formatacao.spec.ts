import { aplicado } from './resultado-de-teste';
import { aplicarComando } from './aplicar-comando';
import { formatacaoAtiva, type Alternancia } from './estado-da-formatacao';

describe('estado e alternancia', () => {
  it.each([
    'a*b\n\nc*d',
    'a*b\r\n\r\nc*d',
    '- a*b\n- c*d',
    '# a*b\n# c*d',
    '> a*b\n> c*d',
    '| a*b | c*d |',
  ])('não reconhece marcas entre blocos em %s', (texto) => {
    const posicao = texto.indexOf('b') + 1;
    expect(formatacaoAtiva({ texto, inicio: posicao, fim: posicao }, 'italico')).toBe(false);
  });
  it('reconhece marcas em linhas contíguas do mesmo parágrafo', () => {
    const texto = '*a `x`\nb*';
    expect(formatacaoAtiva({ texto, inicio: 2, fim: 2 }, 'italico')).toBe(true);
  });
  it.each([
    ['**palavra**', 4, 4],
    ['**palavra**', 2, 9],
    ['**palavra**', 0, 11],
    ['*a **b** c*', 5, 6],
    ['***ambos***', 4, 4],
  ])('le negrito em %s', (texto, inicio, fim) => {
    expect(formatacaoAtiva({ texto, inicio, fim }, 'negrito')).toBe(true);
  });
  it.each([
    ['**palavra**', 4, 4, 'palavra'],
    ['**palavra**', 2, 9, 'palavra'],
    ['**palavra**', 0, 11, 'palavra'],
    ['*a **b** c*', 5, 6, '*a b c*'],
    ['***ambos***', 4, 4, '*ambos*'],
  ])('retira negrito em %s', (texto, inicio, fim, esperado) => {
    expect(aplicado(aplicarComando({ texto, inicio, fim }, 'negrito')).texto).toBe(esperado);
  });
  it.each([
    ['*palavra*', 3, 'palavra'],
    ['***ambos***', 4, '**ambos**'],
  ])('retira italico em %s', (texto, posicao, esperado) => {
    const estado = { texto, inicio: posicao, fim: posicao };
    expect(formatacaoAtiva(estado, 'italico')).toBe(true);
    expect(aplicado(aplicarComando(estado, 'italico')).texto).toBe(esperado);
  });
  it.each([
    [1, 8],
    [0, 9],
  ])('retira italico da selecao %i a %i', (inicio, fim) => {
    const resultado = aplicado(aplicarComando({ texto: '*palavra*', inicio, fim }, 'italico'));
    expect(resultado).toEqual({ texto: 'palavra', inicio: 0, fim: 7 });
  });
  it('preserva o cursor ao retirar negrito', () => {
    expect(
      aplicado(aplicarComando({ texto: '**palavra**', inicio: 5, fim: 5 }, 'negrito')),
    ).toEqual({
      texto: 'palavra',
      inicio: 3,
      fim: 3,
    });
  });
  it.each<Alternancia>(['titulo', 'subtitulo', 'lista', 'numerada'])(
    'liga e desliga %s em varias linhas',
    (comando) => {
      const ligado = aplicado(aplicarComando({ texto: 'um\ndois', inicio: 0, fim: 7 }, comando));
      expect(formatacaoAtiva(ligado, comando)).toBe(true);
      expect(aplicado(aplicarComando(ligado, comando)).texto).toBe('um\ndois');
    },
  );
  it.each([
    ['## texto', 'titulo', '# texto'],
    ['2. texto', 'lista', '- texto'],
  ])('troca prefixo de %s', (texto, comando, esperado) => {
    expect(
      aplicado(aplicarComando({ texto, inicio: 4, fim: 4 }, comando as Alternancia)).texto,
    ).toBe(esperado);
  });
  it('liga nas linhas mistas', () => {
    const texto = '# um\ndois';
    expect(aplicado(aplicarComando({ texto, inicio: 0, fim: texto.length }, 'titulo')).texto).toBe(
      '# um\n# dois',
    );
  });
});
