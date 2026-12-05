import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SondaDoNavegador } from './sonda-do-navegador';
import { INSTALADORES_DA_LEITURA_DE_ESTILO } from './sonda-de-estilo';

const NOME = 'sondaDeTeste';

describe('leitura de cor da sonda', () => {
  let sonda: SondaDoNavegador;

  beforeEach(() => {
    sonda = {} as SondaDoNavegador;
    vi.stubGlobal('window', { [NOME]: sonda });
    INSTALADORES_DA_LEITURA_DE_ESTILO.forEach((instalar) => instalar(NOME));
  });

  afterEach(() => vi.unstubAllGlobals());

  it('lê a cor em color(srgb) com transparência depois da barra', () => {
    expect(sonda.parseColor('color(srgb 1 1 1 / 0.75)')).toEqual({
      r: 255,
      g: 255,
      b: 255,
      a: 0.75,
    });
  });

  it('lê a cor em color(srgb) sem transparência como opaca', () => {
    expect(sonda.parseColor('color(srgb 0 0.5 1)')).toEqual({ r: 0, g: 127.5, b: 255, a: 1 });
  });

  it('lê a cor em rgb com transparência depois da barra', () => {
    expect(sonda.parseColor('rgb(0 0 0 / 0.5)')).toEqual({ r: 0, g: 0, b: 0, a: 0.5 });
  });

  it('lê a cor em rgba com vírgulas', () => {
    expect(sonda.parseColor('rgba(10, 20, 30, 0.4)')).toEqual({ r: 10, g: 20, b: 30, a: 0.4 });
  });

  it('devolve nada para formato desconhecido', () => {
    expect(sonda.parseColor('oklch(0.5 0.1 200)')).toBeNull();
  });

  it('compõe a cor com transparência sobre o fundo antes do contraste', () => {
    const texto = sonda.parseColor('color(srgb 1 1 1 / 0.75)')!;
    const fundo = { r: 0, g: 0, b: 0, a: 1 };
    const composta = sonda.blend(texto, fundo);
    expect(composta).toEqual({ r: 191.25, g: 191.25, b: 191.25, a: 1 });
    expect(sonda.contrastRatio(composta, fundo)).toBeGreaterThan(4.5);
  });
});
