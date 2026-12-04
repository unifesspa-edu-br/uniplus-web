import { continuarLista, mudarNivel } from './teclas-de-lista';
import { lerTexto } from '@uniplus/shared-ui/texto-formatado';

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
it('preserva selecao iniciada no primeiro item', () => {
  expect(mudarNivel(estado('- a\n- b', 0, 7), false)?.texto).toBe('- a\n- b');
});
it('recua os itens selecionados juntos', () => {
  const original = '- pai\n- filho 1\n- filho 2';
  const texto = mudarNivel(estado(original, 6, original.length), false)?.texto ?? '';
  expect(texto).toBe('- pai\n    - filho 1\n    - filho 2');
  expect(lerTexto(texto).blocos).toMatchObject([
    { tipo: 'lista', itens: [[{}, { tipo: 'lista', itens: [[{}], [{}]] }]] },
  ]);
});
it('preserva listas separadas por duas linhas vazias na selecao', () => {
  const original = '- pai\n- filho\n\n\n- outro';
  const texto = mudarNivel(estado(original, 6, original.length), false)?.texto ?? '';
  expect(texto).toBe(original);
  expect(lerTexto(texto).blocos[0].tipo).toBe('lista');
});
it('numera em sequencia os itens recuados juntos', () => {
  const original = '1. pai\n2. filho\n3. filho';
  const texto = mudarNivel(estado(original, 7, original.length), false)?.texto ?? '';
  expect(texto).toBe('1. pai\n    1. filho\n    2. filho');
  expect(lerTexto(texto).blocos).toMatchObject([
    { tipo: 'lista', itens: [[{}, { tipo: 'lista', itens: [[{}], [{}]] }]] },
  ]);
});
it('preserva o item unico e sua leitura', () => {
  const texto = mudarNivel(estado('- item'), false)?.texto ?? '';
  expect(texto).toBe('- item');
  expect(lerTexto(texto).blocos[0].tipo).toBe('lista');
});
it('cria lista aninhada valida', () => {
  const texto = mudarNivel(estado('- pai\n- filho'), false)?.texto ?? '';
  expect(texto).toBe('- pai\n    - filho');
  expect(lerTexto(texto).blocos).toMatchObject([
    { tipo: 'lista', itens: [[{}, { tipo: 'lista' }]] },
  ]);
});
it.each(['- pai\n\n\n- filho', '- pai\ntexto\n- filho', '- pai\n    - filho'])(
  'nao recua sem anterior compativel: %s',
  (texto) => {
    expect(mudarNivel(estado(texto), false)?.texto).toBe(texto);
  },
);
it('permite recuo apos uma linha em branco', () => {
  expect(mudarNivel(estado('- pai\n\n- filho'), false)?.texto).toBe('- pai\n\n    - filho');
});
it('nao recua entre listas diferentes', () => {
  expect(mudarNivel(estado('- pai\n1. outro'), false)?.texto).toBe('- pai\n1. outro');
});
it('reinicia a numeracao do primeiro filho', () => {
  expect(mudarNivel(estado('1. pai\n2. filho'), false)?.texto).toBe('1. pai\n    1. filho');
});
it('nao altera linha fora de lista', () => {
  expect(mudarNivel(estado('texto'), false)).toBeUndefined();
});

it.each([
  ['- item', 0],
  ['- item', 2],
  ['1. item', 0],
  ['1. item', 3],
])('abre linha acima de %s na posicao %i', (texto, cursor) => {
  const resultado = continuarLista(estado(texto, cursor));
  expect(resultado).toEqual({ texto: '\n' + texto, inicio: cursor + 1, fim: cursor + 1 });
  expect(lerTexto(resultado?.texto ?? '').blocos[0].tipo).toBe('lista');
});

it('preserva duas linhas vazias que comecam antes ou dentro da selecao', () => {
  const original = '- pai\n\n\n- filho';
  for (const inicio of [6, 7]) {
    const texto = mudarNivel(estado(original, inicio, original.length), false)?.texto ?? '';
    expect(texto).toBe(original);
    expect(lerTexto(texto)).toEqual(lerTexto(original));
  }
});
it('numera itens do mesmo nivel atraves de sublista selecionada', () => {
  const original = '1. pai\n2. filho\n    - neto\n3. outro';
  const esperado = '1. pai\n    1. filho\n        - neto\n    2. outro';
  const texto = mudarNivel(estado(original, 7, original.length), false)?.texto ?? '';
  expect(texto).toBe(esperado);
  expect(lerTexto(texto)).toEqual(lerTexto(esperado));
});

it.each([false, true])('recua e sobe itens em citacao, grupo: %s', (grupo) => {
  const original = '> - pai\n> - filho\n> - outro';
  const inicio = grupo ? original.indexOf('> - filho') : original.length;
  const ligado = mudarNivel(estado(original, inicio, original.length), false);
  const esperado = grupo
    ? '> - pai\n>     - filho\n>     - outro'
    : '> - pai\n> - filho\n>     - outro';
  expect(ligado?.texto).toBe(esperado);
  expect(lerTexto(ligado?.texto ?? '')).toEqual(lerTexto(esperado));
  expect(ligado && mudarNivel(ligado, true)?.texto).toBe(original);
});
