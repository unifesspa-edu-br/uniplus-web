import { TestBed } from '@angular/core/testing';
import { EditorDeTextoFormatadoComponent } from './editor-de-texto-formatado';
import { lerTexto } from '@uniplus/shared-ui/texto-formatado';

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
it('recusa link que ultrapassa o limite', () => {
  const ctx = montar('abc');
  ctx.fixture.componentRef.setInput('limiteDeCaracteres', 5);
  abrir(ctx);
  preencher(ctx.tela, '#termo-endereco-link', 'https://exemplo.org');
  clicar(ctx.tela, 'Inserir link');
  ctx.fixture.detectChanges();
  expect(ctx.campo.value).toBe('abc');
  expect(ctx.tela.querySelector('dialog [role=alert]')?.textContent).toContain('limite');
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
