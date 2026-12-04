import { continuarLista, mudarNivel } from './teclas-de-lista';

function estado(texto: string, inicio = texto.length, fim = inicio) {
  return { texto, inicio, fim };
}

it.each(['- ', '* ', '+ ', '3. ', '3) ', '  > - '])('continua %s', (prefixo) => {
  const resultado = continuarLista(estado(prefixo + 'texto'));
  expect(resultado?.texto).toBe(prefixo + 'texto\n' + prefixo.replace('3', '4'));
});
it('divide o item e substitui a seleção', () => {
  expect(continuarLista(estado('- abcdef', 4, 6))?.texto).toBe('- ab\n- ef');
});
it('encerra item vazio e sobe item recuado', () => {
  expect(continuarLista(estado('1. '))?.texto).toBe('');
  expect(continuarLista(estado('    - '))?.texto).toBe('- ');
});
it('preserva CRLF', () => {
  expect(continuarLista(estado('a\r\n1. b'))?.texto).toBe('a\r\n1. b\r\n2. ');
});
it('muda todos os itens selecionados', () => {
  expect(mudarNivel(estado('- a\n- b', 0, 7), false)?.texto).toBe('    - a\n    - b');
});
it('reinicia a numeracao do primeiro filho', () => {
  expect(mudarNivel(estado('1. pai\n2. filho'), false)?.texto).toBe('1. pai\n    1. filho');
});
it('nao altera linha fora de lista', () => {
  expect(mudarNivel(estado('texto'), false)).toBeUndefined();
});
