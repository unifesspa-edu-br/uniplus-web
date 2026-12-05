import { ehRecusa, type Recusa } from './motivo-da-recusa';
import {
  lerTexto,
  rotuloSimples,
  type BlocoDoTexto,
  type TrechoDoTexto,
} from '@uniplus/shared-ui/texto-formatado';
import { aplicarComando, type ComandoDeFormatacao, type EstadoDeEdicao } from './aplicar-comando';
import { criarLink } from './link-do-editor';
import { continuarLista, mudarNivel } from './teclas-de-lista';
import { preservarEnter, preservarPalavras } from './texto-preservado';

function trechos(itens: TrechoDoTexto[]): string {
  return itens
    .map((item) => {
      if (item.tipo === 'quebraDeLinha') return ' ';
      return 'texto' in item ? item.texto : trechos(item.trechos);
    })
    .join('');
}
function bloco(item: BlocoDoTexto): string {
  if ('trechos' in item) return trechos(item.trechos);
  if (item.tipo === 'naoAceito') return item.texto;
  if (item.tipo === 'destaque') return item.blocos.map(bloco).join(' ');
  if (item.tipo === 'lista') return item.itens.map((itens) => itens.map(bloco).join(' ')).join(' ');
  return [item.cabecalho, ...item.linhas].flat().map(trechos).join(' ');
}
function visivel(texto: string): string {
  const citacao = texto.replace(/^[ \t]*>.*$/gm, (linha) =>
    linha.replace(/\[((?:\\.|[^\]\\])*)\]\([^)]*\)/g, (_, rotulo: string) =>
      rotulo.replace(/\\([\\[\]*_`])/g, '$1').replace(/&amp;/g, '&'),
    ),
  );
  const resultado = lerTexto(citacao).blocos.map(bloco).join(' ');
  return resultado.replace(/\s+/g, ' ').trim();
}
const comandos: ComandoDeFormatacao[] = [
  'titulo',
  'subtitulo',
  'lista',
  'numerada',
  'tabela',
  'informacao',
  'erro',
  'atencao',
  'sucesso',
];
const entradas = [
  'a\\*',
  '\\* x',
  '# x',
  '> x',
  '- x',
  '1. x',
  'a|b',
  'a_b',
  '[x]',
  '(x)',
  '`x`',
  '&amp;',
  'x\\y',
  'a*b',
  'x]y',
  'a(b)',
  '1. a',
  '- a',
  '# a',
  'a\nb',
  '- a\n- b',
  '# a\nb',
  '|a|\n|-|\n|b|',
  'a\n# b',
  'a\n> b',
  'a\n1. b',
  'x|y',
  '\\[x\\]',
  'a`b',
  'a &gt; b',
  '_a_',
  '**word**',
  '*word*',
  'a **b** c',
  'a-b',
];

function conferir(
  estado: EstadoDeEdicao,
  resultado: EstadoDeEdicao | Recusa,
  comando: string,
): void {
  if (ehRecusa(resultado)) {
    expect(['trecho-reservado', 'mudaria-as-palavras', 'rotulo-do-link']).toContain(
      resultado.recusa,
    );
    return;
  }
  if (resultado.texto === estado.texto) return expect(resultado).toEqual(estado);
  let depois = visivel(resultado.texto);
  if (comando === 'tabela')
    depois = depois
      .replace('Coluna 1', '')
      .replace('Coluna 2', '')
      .replace(/\bTexto\b/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  if (['informacao', 'erro', 'atencao', 'sucesso'].includes(comando))
    depois = depois.replace('Escreva aqui.', '').replace(/\s+/g, ' ').trim();
  expect(depois, JSON.stringify({ estado, resultado, comando })).toBe(visivel(estado.texto));
}
function executar(estado: EstadoDeEdicao, comando: ComandoDeFormatacao): EstadoDeEdicao | Recusa {
  if (comando !== 'link') return aplicarComando(estado, comando);
  const selecao = estado.texto.slice(estado.inicio, estado.fim);
  return criarLink(estado, rotuloSimples(selecao), 'https://x.org');
}

it('preserva palavras em todas as seleções e comandos estruturais', () => {
  for (const texto of entradas)
    for (let inicio = 0; inicio <= texto.length; inicio++)
      for (let fim = inicio; fim <= texto.length; fim++) {
        const estado = { texto, inicio, fim };
        for (const comando of comandos) conferir(estado, executar(estado, comando), comando);
        conferirLink(estado);
        conferirTeclas(estado);
      }
}, 120_000);

function conferirLink(estado: EstadoDeEdicao): void {
  if (estado.inicio !== estado.fim) return conferir(estado, executar(estado, 'link'), 'link');
  const resultado = executar(estado, 'link');
  const insercao = '[https://x.org](https://x.org)';
  const esperado = estado.texto.slice(0, estado.inicio) + insercao + estado.texto.slice(estado.fim);
  expect(ehRecusa(resultado)).toBe(false);
  if (!ehRecusa(resultado)) expect(resultado.texto).toBe(esperado);
}

function conferirTeclas(estado: EstadoDeEdicao): void {
  const resultados = [continuarLista(estado), mudarNivel(estado, false), mudarNivel(estado, true)];
  for (const resultado of resultados)
    if (resultado) conferir(estado, preservarPalavras(estado, resultado), 'tecla');
}

it('recusa Enter que apagaria a seleção de um item', () => {
  const estado = { texto: '- abc', inicio: 2, fim: 4 };
  const resultado = continuarLista(estado);
  expect(resultado && preservarPalavras(estado, resultado)).toEqual({
    recusa: 'mudaria-as-palavras',
  });
});

it('conserva o estado ao recuar uma lista dentro de citação quando altera a leitura', () => {
  const estado = { texto: '> - a\n> - b', inicio: 10, fim: 10 };
  const resultado = mudarNivel(estado, false);
  if (resultado) conferir(estado, preservarPalavras(estado, resultado), 'tecla');
});

it.each([
  ['tabela com barra', 'a|b', 'tabela'],
  ['escape no início', String.raw`\* x`, 'lista'],
  ['cerquilha no início', '# x', 'lista'],
  ['citação no início', '> x', 'titulo'],
  ['marcador no início', '- x', 'titulo'],
  ['número no início', '1. x', 'titulo'],
  ['destaque sobre lista', '- x', 'informacao'],
] as const)('preserva palavras em %s', (_descricao, texto, comando) => {
  const estado = { texto, inicio: 0, fim: texto.length };
  conferir(estado, aplicarComando(estado, comando), comando);
});

function textoSemSeparadores(texto: string): string {
  return lerTexto(texto).blocos.map(bloco).join('').replace(/\s/g, '');
}

it('Enter conserva caracteres em todas as posições dos blocos', () => {
  for (const texto of [
    '- abcd\n- efgh',
    'abcd',
    '# abcd',
    '| abcd | seguinte |\n| --- | --- |\n| efgh | intacta |',
  ]) {
    for (let inicio = 0; inicio <= texto.length; inicio++) {
      const estado = { texto, inicio, fim: inicio };
      const proposta = continuarLista(estado);
      if (!proposta) continue;
      const resultado = preservarEnter(estado, proposta);
      if (ehRecusa(resultado)) expect(resultado.recusa).toBe('mudaria-o-texto');
      else if (resultado.texto === texto) expect(resultado).toEqual(estado);
      else expect(textoSemSeparadores(resultado.texto)).toBe(textoSemSeparadores(texto));
    }
  }
});

it('Enter divide uma palavra de item sem a trava engolir a quebra', () => {
  const estado = { texto: '- abcd', inicio: 4, fim: 4 };
  const proposta = continuarLista(estado);
  if (!proposta) throw new Error('Proposta ausente');
  const resultado = preservarEnter(estado, proposta);
  expect(ehRecusa(resultado)).toBe(false);
  if (!ehRecusa(resultado)) expect(resultado.texto).toBe('- ab\n- cd');
});

function conferirInsercaoEnter(
  estado: EstadoDeEdicao,
  resultado: EstadoDeEdicao,
  marcador: string,
  linhaInicio: number,
): void {
  const { texto, inicio, fim } = estado;
  const contexto = JSON.stringify(estado);
  expect(inicio, contexto).toBe(fim);
  const antesDoConteudo = inicio <= linhaInicio + (marcador === '- ' ? 2 : 3);
  const posicao = antesDoConteudo ? linhaInicio : inicio;
  const insercao = antesDoConteudo ? '\n' : '\n' + marcador;
  expect(resultado.texto, contexto).toBe(texto.slice(0, posicao) + insercao + texto.slice(posicao));
  expect(
    resultado.texto.slice(0, posicao) + resultado.texto.slice(posicao + insercao.length),
    contexto,
  ).toBe(texto);
}

function conferirEnter(estado: EstadoDeEdicao): void {
  const { texto, inicio } = estado;
  const linhaInicio = inicio === 0 ? 0 : texto.lastIndexOf('\n', inicio - 1) + 1;
  const linhaFim = texto.indexOf('\n', inicio);
  const linha = texto.slice(linhaInicio, linhaFim < 0 ? texto.length : linhaFim);
  const marcador = linha.startsWith('- ') ? '- ' : linha.startsWith('1. ') ? '2. ' : null;
  const proposta = continuarLista(estado);
  const contexto = JSON.stringify(estado);
  if (marcador === null) {
    expect(proposta, contexto).toBeUndefined();
    expect(estado.texto, contexto).toBe(texto);
    return;
  }
  expect(proposta, contexto).toBeDefined();
  if (!proposta) throw new Error(contexto);
  const resultado = preservarEnter(estado, proposta);
  if (ehRecusa(resultado)) expect(inicio, contexto).not.toBe(estado.fim);
  else if (resultado.texto === texto) expect(resultado, contexto).toEqual(estado);
  else conferirInsercaoEnter(estado, resultado, marcador, linhaInicio);
}

it('Enter preserva literalmente o texto em todos os cursores e seleções', () => {
  const textos = [
    '- ab',
    '1. ab',
    'ab',
    '# ab',
    '| ab |\n| --- |\n| cd |',
    '',
    '- ab\n\n1. ab\n# ab',
  ];
  for (const texto of textos)
    for (let inicio = 0; inicio <= texto.length; inicio++)
      for (let fim = inicio; fim <= texto.length; fim++) conferirEnter({ texto, inicio, fim });
});

function rotuloDoLink(blocos: BlocoDoTexto[]): string {
  const primeiro = blocos[0];
  if (primeiro.tipo === 'tabela') return trechos(primeiro.cabecalho[0]);
  if (primeiro.tipo === 'lista') return primeiro.itens[0].map(bloco).join('');
  return bloco(primeiro);
}

it('rótulos literais de links mantêm caracteres em cada contexto', () => {
  const contextos = [
    'alvo',
    '# alvo',
    '- alvo',
    '| alvo | seguinte |\n| --- | --- |\n| valor | intacta |',
  ];
  const rotulos = ['x|y', 'x[y]z', 'x*y_z', String.raw`x\y`, '|[]*_\\'];
  for (const texto of contextos)
    for (const rotulo of rotulos) {
      const inicio = texto.indexOf('alvo');
      const estado = { texto, inicio, fim: inicio + 4 };
      const resultado = criarLink(estado, rotulo, 'https://x.org');
      if (ehRecusa(resultado)) throw new Error(JSON.stringify(resultado));
      const blocos = lerTexto(resultado.texto).blocos;
      expect(rotuloDoLink(blocos), JSON.stringify({ texto, rotulo, resultado })).toBe(rotulo);
      if (blocos[0].tipo === 'tabela') {
        expect(blocos[0].cabecalho).toHaveLength(2);
        expect(trechos(blocos[0].cabecalho[1])).toBe('seguinte');
        expect(trechos(blocos[0].linhas[0][1])).toBe('intacta');
      }
    }
});
