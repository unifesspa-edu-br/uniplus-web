import { TestBed } from '@angular/core/testing';
import { EditorDeTextoFormatadoComponent } from './editor-de-texto-formatado';
import { enderecoPermitido, lerTexto } from '@uniplus/shared-ui/texto-formatado';
import { palavrasPreservadas, textoPreservado } from './texto-preservado';

function montar(texto = 'Portaria nº 1915/2026') {
  const fixture = TestBed.createComponent(EditorDeTextoFormatadoComponent);
  fixture.componentRef.setInput('campoId', 'termo');
  fixture.componentRef.setInput('rotulo', 'Termo');
  fixture.componentInstance.writeValue(texto);
  fixture.detectChanges();
  const tela = fixture.nativeElement as HTMLElement;
  const campo = tela.querySelector('textarea') as HTMLTextAreaElement;
  campo.focus();
  campo.setSelectionRange(0, texto.length);
  return { fixture, tela, campo };
}
function abrir(ctx: ReturnType<typeof montar>, metaKey = false) {
  ctx.campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: !metaKey, metaKey }));
  ctx.fixture.detectChanges();
}
function preencher(tela: HTMLElement, seletor: string, valor: string) {
  const input = tela.querySelector(seletor) as HTMLInputElement;
  input.value = valor;
  input.dispatchEvent(new Event('input'));
}
function clicar(tela: HTMLElement, rotulo: string) {
  Array.from(tela.querySelectorAll('button'))
    .find((b) => b.textContent?.trim() === rotulo)
    ?.click();
}

it.each([false, true])('abre por atalho e insere o link, meta: %s', async (meta) => {
  const ctx = montar();
  expect(ctx.tela.querySelector('dialog')).toBeNull();
  abrir(ctx, meta);
  preencher(ctx.tela, '#termo-endereco-link', 'https://exemplo.org');
  clicar(ctx.tela, 'Inserir link');
  ctx.fixture.detectChanges();
  await Promise.resolve();
  expect(ctx.campo.value).toBe('[Portaria nº 1915/2026](https://exemplo.org)');
  expect(ctx.campo.value.slice(ctx.campo.selectionStart, ctx.campo.selectionEnd)).toBe(
    'Portaria nº 1915/2026',
  );
  expect(document.activeElement).toBe(ctx.campo);
  expect(ctx.tela.querySelector('dialog')).toBeNull();
});
it('rejeita endereço inválido sem fechar', () => {
  const ctx = montar();
  abrir(ctx);
  preencher(ctx.tela, '#termo-endereco-link', 'javascript:alert(1)');
  clicar(ctx.tela, 'Inserir link');
  ctx.fixture.detectChanges();
  expect(ctx.tela.querySelector('#termo-endereco-link')?.getAttribute('aria-invalid')).toBe('true');
  expect(ctx.tela.querySelector('.field__error')?.textContent).toContain('Informe um endereço');
  expect(ctx.tela.querySelector('dialog')).not.toBeNull();
});
it.each(['cancelar', 'esc'])('restaura seleção ao %s', async (acao) => {
  const ctx = montar('texto');
  ctx.campo.setSelectionRange(1, 3);
  abrir(ctx);
  if (acao === 'esc')
    ctx.tela.querySelector('dialog')?.dispatchEvent(new Event('cancel', { cancelable: true }));
  else clicar(ctx.tela, 'Cancelar');
  ctx.fixture.detectChanges();
  await Promise.resolve();
  expect(ctx.campo.value).toBe('texto');
  expect([ctx.campo.selectionStart, ctx.campo.selectionEnd]).toEqual([1, 3]);
  expect(document.activeElement).toBe(ctx.campo);
});
it('escapa endereço e colchetes e desfaz em um passo', async () => {
  const ctx = montar('original');
  abrir(ctx);
  preencher(ctx.tela, '#termo-endereco-link', 'https://exemplo.org/a)');
  preencher(ctx.tela, '#termo-texto-link', 'um [dois]');
  clicar(ctx.tela, 'Inserir link');
  ctx.fixture.detectChanges();
  await Promise.resolve();
  expect(ctx.campo.value).toBe(String.raw`[um \[dois\]](https://exemplo.org/a%29)`);
  expect(lerTexto(ctx.campo.value).blocos[0]).toMatchObject({ trechos: [{ tipo: 'link' }] });
  ctx.campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
  expect(ctx.campo.value).toBe('original');
});
it('codifica parenteses no endereco do link', async () => {
  const ctx = montar('texto');
  abrir(ctx);
  preencher(ctx.tela, '#termo-endereco-link', 'https://example.org/a(b)');
  clicar(ctx.tela, 'Inserir link');
  await Promise.resolve();
  const endereco = 'https://example.org/a%28b%29';
  expect(enderecoPermitido(endereco)).toBe(true);
  expect(ctx.campo.value).toBe(`[texto](${endereco})`);
  expect(lerTexto(ctx.campo.value).blocos[0]).toMatchObject({
    trechos: [{ tipo: 'link', endereco, trechos: [{ tipo: 'texto', texto: 'texto' }] }],
  });
});
it('recusa link que ultrapassa o limite e restaura o foco e a seleção', async () => {
  const ctx = montar('abc');
  ctx.campo.setSelectionRange(1, 2);
  ctx.fixture.componentRef.setInput('limiteDeCaracteres', 5);
  abrir(ctx);
  preencher(ctx.tela, '#termo-endereco-link', 'https://exemplo.org');
  clicar(ctx.tela, 'Inserir link');
  ctx.fixture.detectChanges();
  await Promise.resolve();
  expect(ctx.campo.value).toBe('abc');
  expect(ctx.tela.querySelector('dialog')).toBeNull();
  expect(ctx.tela.textContent).toContain('esta formatação');
  expect(document.activeElement).toBe(ctx.campo);
  expect([ctx.campo.selectionStart, ctx.campo.selectionEnd]).toEqual([1, 2]);
});

it('usa endereço como texto sem seleção', async () => {
  const ctx = montar('fim');
  ctx.campo.setSelectionRange(0, 0);
  abrir(ctx);
  preencher(ctx.tela, '#termo-endereco-link', 'mailto:pessoa@exemplo.org');
  clicar(ctx.tela, 'Inserir link');
  ctx.fixture.detectChanges();
  await Promise.resolve();
  expect(ctx.campo.value).toBe('[mailto:pessoa@exemplo.org](mailto:pessoa@exemplo.org)fim');
});
it('recusa endereço vazio', () => {
  const ctx = montar();
  abrir(ctx);
  clicar(ctx.tela, 'Inserir link');
  ctx.fixture.detectChanges();
  expect(ctx.tela.querySelector('.field__error')).not.toBeNull();
  expect(ctx.tela.querySelector('dialog')).not.toBeNull();
});

it('preenche o texto com a seleção', () => {
  const ctx = montar();
  abrir(ctx);
  const input = ctx.tela.querySelector('#termo-texto-link') as HTMLInputElement;
  expect(input.value).toBe('Portaria nº 1915/2026');
});

it('decodifica escapes da seleção e preserva o texto visível ao criar link', async () => {
  const ctx = montar(String.raw`um \[dois\]`);
  abrir(ctx);
  const input = ctx.tela.querySelector('#termo-texto-link') as HTMLInputElement;
  expect(input.value).toBe('um [dois]');
  preencher(ctx.tela, '#termo-endereco-link', 'https://example.org');
  clicar(ctx.tela, 'Inserir link');
  await Promise.resolve();
  expect(ctx.campo.value).toBe(String.raw`[um \[dois\]](https://example.org)`);
  expect(lerTexto(ctx.campo.value).blocos[0]).toMatchObject({
    trechos: [{ tipo: 'link', trechos: [{ tipo: 'texto', texto: 'um [dois]' }] }],
  });
});

it.each([
  ['**word**', 'word'],
  ['*word*', 'word'],
  ['a **b** c', 'a b c'],
  ['`x`', 'x'],
])('preserva a seleção formatada %s no link', async (original, visivel) => {
  const ctx = montar(original);
  abrir(ctx);
  expect((ctx.tela.querySelector('#termo-texto-link') as HTMLInputElement).value).toBe(visivel);
  preencher(ctx.tela, '#termo-endereco-link', 'https://example.org');
  clicar(ctx.tela, 'Inserir link');
  await Promise.resolve();
  expect(ctx.campo.value).toBe(`[${original}](https://example.org)`);
  expect(lerTexto(ctx.campo.value).blocos[0]).toMatchObject({ trechos: [{ tipo: 'link' }] });
  expect(palavrasPreservadas(original, ctx.campo.value)).toBe(true);
});

it('usa o rótulo editado sobre seleção formatada', async () => {
  const ctx = montar('**word**');
  abrir(ctx);
  preencher(ctx.tela, '#termo-texto-link', 'novo');
  preencher(ctx.tela, '#termo-endereco-link', 'https://example.org');
  clicar(ctx.tela, 'Inserir link');
  await Promise.resolve();
  expect(ctx.campo.value).toBe('[novo](https://example.org)');
  expect(lerTexto(ctx.campo.value).blocos[0]).toMatchObject({
    trechos: [{ tipo: 'link', trechos: [{ texto: 'novo' }] }],
  });
});

it('recusa seleção parcial dentro de formatação', async () => {
  const ctx = montar('**word**');
  ctx.campo.setSelectionRange(0, 4);
  abrir(ctx);
  preencher(ctx.tela, '#termo-endereco-link', 'https://example.org');
  clicar(ctx.tela, 'Inserir link');
  await Promise.resolve();
  expect(ctx.campo.value).toBe('**word**');
});

it.each([
  [1, 7, 'um **dois**'],
  [5, 7, 'um **[X](https://example.org)is**'],
])('valida seleção com rótulo editado de %i a %i', async (inicio, fim, esperado) => {
  const ctx = montar('um **dois**');
  ctx.campo.setSelectionRange(inicio, fim);
  abrir(ctx);
  preencher(ctx.tela, '#termo-texto-link', 'X');
  preencher(ctx.tela, '#termo-endereco-link', 'https://example.org');
  clicar(ctx.tela, 'Inserir link');
  await Promise.resolve();
  expect(ctx.campo.value).toBe(esperado);
  expect(lerTexto(ctx.campo.value)).toEqual(lerTexto(esperado));
  expect(lerTexto(ctx.campo.value).avisos).toEqual([]);
});

it.each([
  ['do', 5, 7, 'um **[do](https://example.org)is**'],
  ['m **do', 1, 7, 'um **dois**'],
])(
  'preserva o visível ao criar link com seleção parcial %s',
  async (_selecao, inicio, fim, esperado) => {
    const original = 'um **dois**';
    const ctx = montar(original);
    ctx.campo.setSelectionRange(inicio, fim);
    abrir(ctx);
    preencher(ctx.tela, '#termo-endereco-link', 'https://example.org');
    clicar(ctx.tela, 'Inserir link');
    await Promise.resolve();
    expect(ctx.campo.value).toBe(esperado);
    const lido = lerTexto(ctx.campo.value);
    expect(lido.avisos).toEqual(lerTexto(original).avisos);
    expect(textoPreservado(original, ctx.campo.value, true)).toBe(true);
    if (ctx.campo.value !== original) {
      expect(lido.blocos[0]).toMatchObject({ tipo: 'paragrafo' });
      expect(ctx.campo.value).toContain('](https://example.org)');
    }
  },
);

it.each([false, true])(
  'cria link em parte formatada de célula, rótulo editado: %s',
  async (editar) => {
    const original = '| a **b** | c |\n| --- | --- |\n| d | e |';
    const ctx = montar(original);
    const inicio = original.indexOf('b');
    ctx.campo.setSelectionRange(inicio, inicio + 1);
    abrir(ctx);
    if (editar) preencher(ctx.tela, '#termo-texto-link', 'x|y');
    preencher(ctx.tela, '#termo-endereco-link', 'https://example.org');
    clicar(ctx.tela, 'Inserir link');
    await Promise.resolve();
    const esperado = original.replace(
      'b',
      editar ? '[x\\|y](https://example.org)' : '[b](https://example.org)',
    );
    expect(ctx.campo.value).toBe(esperado);
    expect(lerTexto(ctx.campo.value)).toEqual(lerTexto(esperado));
    expect(lerTexto(ctx.campo.value).blocos[0]).toMatchObject({ tipo: 'tabela' });
    expect(
      textoPreservado(editar ? original.replace('b', 'x\\|y') : original, ctx.campo.value, true),
    ).toBe(true);
  },
);

it('preserva formatação ao criar link em célula de tabela', async () => {
  const original = '| **word** | outra |\n| --- | --- |\n| valor | intacta |';
  const ctx = montar(original);
  ctx.campo.setSelectionRange(2, 10);
  abrir(ctx);
  expect((ctx.tela.querySelector('#termo-texto-link') as HTMLInputElement).value).toBe('word');
  preencher(ctx.tela, '#termo-endereco-link', 'https://example.org');
  clicar(ctx.tela, 'Inserir link');
  await Promise.resolve();
  expect(ctx.campo.value).toBe(original.replace('**word**', '[**word**](https://example.org)'));
  expect(lerTexto(ctx.campo.value).blocos[0]).toMatchObject({
    tipo: 'tabela',
    cabecalho: [[{ tipo: 'link' }], [{ texto: 'outra' }]],
  });
  expect(palavrasPreservadas(original, ctx.campo.value)).toBe(true);
});
it('identifica o botão que abre o diálogo', () => {
  const ctx = montar();
  expect(ctx.tela.querySelector('[aria-label="Link"]')?.getAttribute('aria-haspopup')).toBe(
    'dialog',
  );
});

it.each([
  ['- item', '- [item](https://example.org)'],
  ['1. item', '1. [item](https://example.org)'],
  ['## Título', '## [Título](https://example.org)'],
  ['> texto', '> [texto](https://example.org)'],
  ['| item |', '| [item](https://example.org) |'],
])('insere link preservando prefixo em %s', (original, esperado) => {
  const ctx = montar(original);
  abrir(ctx);
  preencher(ctx.tela, '#termo-endereco-link', 'https://example.org');
  clicar(ctx.tela, 'Inserir link');
  return Promise.resolve().then(() => {
    expect(ctx.campo.value).toBe(esperado);
    expect(lerTexto(ctx.campo.value)).toEqual(lerTexto(esperado));
  });
});

it('mantém a célula seguinte ao editar rótulo e endereço com barras', async () => {
  const ctx = montar('| original | seguinte |\n| --- | --- |\n| valor | intacta |');
  ctx.campo.setSelectionRange(2, 10);
  abrir(ctx);
  preencher(ctx.tela, '#termo-texto-link', 'x|y');
  preencher(ctx.tela, '#termo-endereco-link', 'https://exemplo.org/a|b');
  clicar(ctx.tela, 'Inserir link');
  await Promise.resolve();
  expect(ctx.campo.value).toContain('https://exemplo.org/a%7Cb');
  const tabela = lerTexto(ctx.campo.value).blocos[0];
  expect(tabela).toMatchObject({
    tipo: 'tabela',
    cabecalho: [
      [{ tipo: 'link', endereco: 'https://exemplo.org/a%7Cb', trechos: [{ texto: 'x|y' }] }],
      [{ texto: 'seguinte' }],
    ],
  });
});
