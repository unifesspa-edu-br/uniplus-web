import { describe, expect, it } from 'vitest';
import { formatarTamanhoDeArquivo } from './tamanho-de-arquivo.util';

describe('formatarTamanhoDeArquivo', () => {
  it('escolhe a unidade e usa até uma casa decimal com vírgula', () => {
    expect(formatarTamanhoDeArquivo(512)).toBe('512 B');
    expect(formatarTamanhoDeArquivo(1023)).toBe('1023 B');
    expect(formatarTamanhoDeArquivo(1075)).toBe('1 KB');
    expect(formatarTamanhoDeArquivo(1126)).toBe('1,1 KB');
    expect(formatarTamanhoDeArquivo(2048)).toBe('2 KB');
    expect(formatarTamanhoDeArquivo(2560)).toBe('2,5 KB');
    expect(formatarTamanhoDeArquivo(12800)).toBe('12,5 KB');
    expect(formatarTamanhoDeArquivo(46080)).toBe('45 KB');
    expect(formatarTamanhoDeArquivo(122880)).toBe('120 KB');
    expect(formatarTamanhoDeArquivo(1048575)).toBe('1 MB');
    expect(formatarTamanhoDeArquivo(1048576)).toBe('1 MB');
    expect(formatarTamanhoDeArquivo(2.5 * 1048576)).toBe('2,5 MB');
    expect(formatarTamanhoDeArquivo(1073741824)).toBe('1024 MB');
  });

  it('usa KB como unidade mínima sem expor bytes', () => {
    const opcoes = { unidadeMinima: 'KB' } as const;
    expect(
      [1, 51, 52, 836, 1023, 0].map((bytes) => formatarTamanhoDeArquivo(bytes, opcoes)),
    ).toEqual(['< 0,1 KB', '< 0,1 KB', '0,1 KB', '0,8 KB', '1 KB', '0 KB']);
    expect(formatarTamanhoDeArquivo(836)).toBe('836 B');
  });

  it('recusa o que não é número finito', () => {
    expect(formatarTamanhoDeArquivo(null)).toBe('tamanho indisponível');
    expect(formatarTamanhoDeArquivo(Number.NaN)).toBe('tamanho indisponível');
  });
});
