import { describe, expect, it } from 'vitest';
import { partesDoCodigo } from './partes-do-codigo';

describe('partesDoCodigo', () => {
  it('divide depois de pontos e sublinhados sem alterar o código', () => {
    const codigo = 'uniplus.selecao.fase_fora.do_cronograma_';
    const partes = partesDoCodigo(codigo);

    expect(partes).toEqual(['uniplus.', 'selecao.', 'fase_', 'fora.', 'do_', 'cronograma_', '']);
    expect(partes.join('')).toBe(codigo);
  });

  it('mantém inteiro o código sem separadores', () => {
    expect(partesDoCodigo('codigo')).toEqual(['codigo']);
  });

  it('mantém vazio o código vazio', () => {
    expect(partesDoCodigo('')).toEqual(['']);
  });
});
