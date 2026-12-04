import { aplicado } from './resultado-de-teste';
import { aplicarComando, type ComandoDeFormatacao } from './aplicar-comando';
import { lerTexto } from '@uniplus/shared-ui/texto-formatado';
import { HistoricoDeEdicao } from './historico-de-edicao';

it.each([
  ['**forte** fora', 4, 14, 'italico'],
  ['fora **forte**', 0, 10, 'italico'],
  ['*suave* fora', 3, 12, 'negrito'],
  ['fora *suave*', 0, 8, 'negrito'],
] as const)('recusa seleção que corta a marca em %s', (texto, inicio, fim, comando) => {
  expect(aplicarComando({ texto, inicio, fim }, comando)).toEqual({ recusa: 'corta-formatacao' });
});

it('preserva a seleção na primeira célula da tabela', () => {
  const resultado = aplicado(aplicarComando({ texto: 'abc', inicio: 0, fim: 3 }, 'tabela'));
  expect(resultado.texto).toContain('| abc | Texto |');
});
it.each(['a | b', 'a\nb', 'a\r\nb'])('preserva seleção incompatível: %s', (texto) => {
  const resultado = aplicado(aplicarComando({ texto, inicio: 0, fim: texto.length }, 'tabela'));
  const quebra = texto.includes('\r\n') ? '\r\n' : '\n';
  expect(resultado.texto).toBe(
    texto +
      quebra +
      quebra +
      ['| Coluna 1 | Coluna 2 |', '| --- | --- |', '| Texto | Texto |'].join(quebra),
  );
  expect(lerTexto(resultado.texto).avisos).toEqual([]);
});
it('insere a tabela modelo sem seleção', () => {
  const resultado = aplicado(aplicarComando({ texto: '', inicio: 0, fim: 0 }, 'tabela'));
  expect(resultado.texto).toContain('| Texto | Texto |');
});
it.each<Exclude<ComandoDeFormatacao, 'link'>>([
  'negrito',
  'italico',
  'titulo',
  'subtitulo',
  'lista',
  'numerada',
  'tabela',
  'informacao',
  'erro',
  'atencao',
  'sucesso',
])('produz marcação aceita: %s', (comando) => {
  const resultado = aplicado(aplicarComando({ texto: 'Um texto', inicio: 0, fim: 8 }, comando));
  expect(lerTexto(resultado.texto).avisos).toEqual([]);
});
it.each<Exclude<ComandoDeFormatacao, 'link'>>(['titulo', 'subtitulo', 'lista', 'numerada'])(
  'preserva o trecho selecionado em %s',
  (comando) => {
    const resultado = aplicado(
      aplicarComando({ texto: 'antes\ndepois', inicio: 2, fim: 9 }, comando),
    );
    expect(
      resultado.texto.slice(resultado.inicio, resultado.fim).replace(/(?:##? |\d+\. |- )/g, ''),
    ).toBe('tes\ndep');
  },
);
it('aplica negrito à seleção após título', () => {
  const titulo = aplicado(aplicarComando({ texto: 'um texto aqui', inicio: 3, fim: 8 }, 'titulo'));
  expect(aplicado(aplicarComando(titulo, 'negrito')).texto).toBe('# um **texto** aqui');
});
it('preserva quebras CRLF e numera linhas', () => {
  const resultado = aplicado(
    aplicarComando({ texto: 'um\r\ndois', inicio: 0, fim: 9 }, 'numerada'),
  );
  expect(resultado.texto).toBe('1. um\r\n2. dois');
});
it('insere destaque vazio', () => {
  expect(aplicado(aplicarComando({ texto: '', inicio: 0, fim: 0 }, 'erro')).texto).toBe(
    '> [!ERRO]\n> Escreva aqui.',
  );
});
it('agrupa digitacao e permite refazer', () => {
  let tempo = 0;
  const historico = new HistoricoDeEdicao(() => tempo, 2);
  const estado = (texto: string) => ({ texto, inicio: texto.length, fim: texto.length });
  historico.registrar(estado(''), true);
  tempo = 100;
  historico.registrar(estado('a'), true);
  expect(historico.desfazer(estado('ab'))).toEqual(estado(''));
  expect(historico.refazer(estado(''))).toEqual(estado('ab'));
});
it('limita a profundidade do historico', () => {
  const historico = new HistoricoDeEdicao(() => 0, 2);
  const estado = (texto: string) => ({ texto, inicio: texto.length, fim: texto.length });
  historico.registrar(estado('ab'));
  historico.registrar(estado('abc'));
  expect(historico.desfazer(estado('abcd'))).toEqual(estado('abc'));
  historico.registrar(estado('abc'), true);
  expect(historico.podeRefazer).toBe(false);
  expect(historico.desfazer(estado('d'))).toEqual(estado('abc'));
  expect(historico.desfazer(estado('abc'))).toEqual(estado('ab'));
  expect(historico.desfazer(estado('ab'))).toBeUndefined();
});
