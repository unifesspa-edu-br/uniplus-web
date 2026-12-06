import { formatarTamanhoDeArquivoSemCasaDecimalZero as formatar } from './tamanho-de-arquivo.util';

it('formata tamanhos sem casa decimal zero', () => {
  expect(formatar(122880)).toBe('120 KB');
  expect(formatar(46080)).toBe('45 KB');
  expect(formatar(2560)).toBe('2,5 KB');
  expect(formatar(512)).toBe('512 B');
  expect(formatar(1023)).toBe('1023 B');
  expect(formatar(1075)).toBe('1 KB');
  expect(formatar(1126)).toBe('1,1 KB');
  expect(formatar(1048576)).toBe('1 MB');
  expect(formatar(2.5 * 1048576)).toBe('2,5 MB');
  expect(formatar(null)).toBe('tamanho indisponível');
  expect(formatar(Number.NaN)).toBe('tamanho indisponível');
});
