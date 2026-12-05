import { aplicado } from './resultado-de-teste';
import { lerTexto } from '@uniplus/shared-ui/texto-formatado';
import { aplicarComando } from './aplicar-comando';

function selecionar(texto: string) {
  return { texto, inicio: 0, fim: texto.length };
}

it.each([
  ['italico', '- *item*', '- item'],
  ['negrito', '# **Título**', '# Título'],
] as const)('desliga %s com prefixo selecionado', (comando, texto, esperado) => {
  const resultado = aplicado(aplicarComando(selecionar(texto), comando));
  expect(resultado.texto).toBe(esperado);
  expect(lerTexto(resultado.texto)).toEqual(lerTexto(esperado));
});

it('alterna italico com prefixo selecionado', () => {
  const ligado = aplicado(aplicarComando(selecionar('- item'), 'italico'));
  expect(ligado.texto).toBe('- *item*');
  expect(lerTexto(ligado.texto)).toEqual(lerTexto('- *item*'));
  const desligado = aplicado(aplicarComando(ligado, 'italico'));
  expect(desligado.texto).toBe('- item');
  expect(lerTexto(desligado.texto)).toEqual(lerTexto('- item'));
});

it('alterna italico com apenas o conteudo selecionado', () => {
  const ligado = aplicado(aplicarComando({ texto: '- item', inicio: 2, fim: 6 }, 'italico'));
  expect(ligado.texto).toBe('- *item*');
  expect(lerTexto(ligado.texto)).toEqual(lerTexto('- *item*'));
  const desligado = aplicado(aplicarComando(ligado, 'italico'));
  expect(desligado.texto).toBe('- item');
  expect(lerTexto(desligado.texto)).toEqual(lerTexto('- item'));
});

it.each([
  ['italico', '*um*\n*dois*', 'um\ndois', ['texto']],
  ['negrito', '**um**\n**dois**', 'um\ndois', ['texto']],
  ['italico', '*um*\n\ndois', '*um*\n\n*dois*', ['enfase', 'enfase']],
] as const)('alterna %s em cada linha', (comando, texto, esperado, tipos) => {
  const resultado = aplicado(aplicarComando(selecionar(texto), comando));
  expect(resultado.texto).toBe(esperado);
  expect(
    lerTexto(resultado.texto).blocos.map(
      (bloco) => bloco.tipo === 'paragrafo' && bloco.trechos[0].tipo,
    ),
  ).toEqual(tipos);
});

it('alterna italico em linhas com negrito', () => {
  const ligado = aplicado(aplicarComando(selecionar('**um**\n**dois**'), 'italico'));
  expect(ligado.texto).toBe('***um***\n***dois***');
  expect(lerTexto(ligado.texto).blocos[0]).toEqual(lerTexto('***um*** ***dois***').blocos[0]);
  const desligado = aplicado(aplicarComando(ligado, 'italico'));
  expect(desligado.texto).toBe('**um**\n**dois**');
  expect(lerTexto(desligado.texto).blocos[0]).toEqual(lerTexto('**um** **dois**').blocos[0]);
});

it.each([
  ['italico', '- um\n- dois', '- *um*\n- *dois*'],
  ['negrito', '1. um\n2. dois', '1. **um**\n2. **dois**'],
  ['italico', '- **um**\n- **dois**', '- ***um***\n- ***dois***'],
  [
    'italico',
    '| um | dois |\n| --- | --- |\n| tres | quatro |',
    '| *um* | *dois* |\n| --- | --- |\n| *tres* | *quatro* |',
  ],
] as const)('alterna %s preservando blocos', (comando, original, esperado) => {
  const ligado = aplicado(aplicarComando(selecionar(original), comando));
  expect(ligado.texto).toBe(esperado);
  expect(lerTexto(ligado.texto)).toEqual(lerTexto(esperado));
  const desligado = aplicado(aplicarComando(ligado, comando));
  expect(desligado.texto).toBe(original);
  expect(lerTexto(desligado.texto)).toEqual(lerTexto(original));
});

it('recusa marcar lista em citação que a leitura não aceita', () => {
  const original = '> - um\n> - dois';
  const estado = selecionar(original);
  const resultado = aplicarComando(estado, 'italico');
  expect(resultado).toEqual({ recusa: 'mudaria-o-texto' });
  expect(lerTexto(estado.texto)).toEqual(lerTexto(original));
});

it.each([
  ['lista', '- texto', '- *texto*', '- **texto**'],
  ['título', '# texto', '# *texto*', '# **texto**'],
  [
    'tabela',
    '| texto |\n| --- |\n| outro |',
    '| *texto* |\n| --- |\n| *outro* |',
    '| **texto** |\n| --- |\n| **outro** |',
  ],
] as const)('aplica itálico e negrito em %s sem citação', (_tipo, original, italico, negrito) => {
  for (const [comando, esperado] of [
    ['italico', italico],
    ['negrito', negrito],
  ] as const) {
    const resultado = aplicado(aplicarComando(selecionar(original), comando));
    expect(resultado.texto).toBe(esperado);
    expect(lerTexto(resultado.texto)).toEqual(lerTexto(esperado));
  }
});

it.each([
  ['italico', '*'],
  ['negrito', '**'],
] as const)('alterna %s em celulas da mesma linha', (comando, marca) => {
  const original = '| um |  | dois |';
  const ligado = aplicado(aplicarComando(selecionar(original), comando));
  const esperado = `| ${marca}um${marca} |  | ${marca}dois${marca} |`;
  expect(ligado.texto).toBe(esperado);
  expect(lerTexto(ligado.texto)).toEqual(lerTexto(esperado));
  const desligado = aplicado(aplicarComando(ligado, comando));
  expect(desligado.texto).toBe(original);
  expect(lerTexto(desligado.texto)).toEqual(lerTexto(original));
});

const link = '[site](https://example.org)';

it.each([
  ['negrito', `- ${link}`, `- **${link}**`],
  ['italico', `primeira linha\n${link}`, `*primeira linha*\n*${link}*`],
  ['negrito', `# ${link}`, `# **${link}**`],
  ['negrito', `| ${link} |\n| --- |\n| outro |`, `| **${link}** |\n| --- |\n| **outro** |`],
  ['negrito', `> [!INFORMACAO]\n> ${link}`, `> [!INFORMACAO]\n> **${link}**`],
] as const)('alterna %s com link inteiro em bloco', (comando, original, esperado) => {
  const ligado = aplicado(aplicarComando(selecionar(original), comando));
  expect(ligado.texto).toBe(esperado);
  expect(lerTexto(ligado.texto)).toEqual(lerTexto(esperado));
  expect(
    ligado.texto.slice(ligado.texto.indexOf(link), ligado.texto.indexOf(link) + link.length),
  ).toBe(link);
  const desligado = aplicado(aplicarComando(selecionar(ligado.texto), comando));
  expect(desligado.texto).toBe(original);
  expect(lerTexto(desligado.texto)).toEqual(lerTexto(original));
  expect(
    desligado.texto.slice(
      desligado.texto.indexOf(link),
      desligado.texto.indexOf(link) + link.length,
    ),
  ).toBe(link);
});

it('recusa seleção em várias linhas que termina dentro do link', () => {
  const texto = `primeira linha\n${link}`;
  const estado = { texto, inicio: 0, fim: texto.length - 1 };
  const resultado = aplicarComando(estado, 'italico');
  expect(resultado).toEqual({ recusa: 'corta-formatacao' });
  expect(lerTexto(estado.texto)).toEqual(lerTexto(texto));
  expect(estado.texto.slice(estado.texto.indexOf(link))).toBe(link);
});
