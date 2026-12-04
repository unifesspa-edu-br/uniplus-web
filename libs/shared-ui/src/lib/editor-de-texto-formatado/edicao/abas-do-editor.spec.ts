import { TestBed } from '@angular/core/testing';
import { EditorDeTextoFormatadoComponent } from './editor-de-texto-formatado';

function montar(texto = '') {
  const fixture = TestBed.createComponent(EditorDeTextoFormatadoComponent);
  fixture.componentRef.setInput('campoId', 'texto');
  fixture.componentRef.setInput('rotulo', 'Texto');
  fixture.componentInstance.writeValue(texto);
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  const tela = fixture.nativeElement as HTMLElement;
  const campo = tela.querySelector('textarea') as HTMLTextAreaElement;
  const abas = Array.from(tela.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  return { fixture, tela, campo, abas };
}

afterEach(() => {
  document.body.replaceChildren();
});

it('visualiza o texto e retorna ao campo com a selecao', () => {
  const { fixture, tela, campo, abas } = montar('Um **destaque**');
  campo.focus();
  campo.setSelectionRange(3, 6);
  abas[1].click();
  expect(tela.querySelector('strong')?.textContent).toBe('destaque');
  expect(campo.closest('[role="tabpanel"]')?.hasAttribute('hidden')).toBe(true);
  abas[0].click();
  expect(document.activeElement).toBe(campo);
  expect([campo.selectionStart, campo.selectionEnd]).toEqual([3, 6]);
  fixture.destroy();
});

it.each([
  ['ArrowRight', 1],
  ['ArrowLeft', 1],
  ['End', 1],
  ['Home', 0],
])('ativa a aba com %s', (tecla, indice) => {
  const { fixture, abas } = montar();
  if (tecla === 'Home') abas[1].click();
  abas[tecla === 'Home' ? 1 : 0].dispatchEvent(
    new KeyboardEvent('keydown', { key: tecla, bubbles: true, cancelable: true }),
  );
  expect(document.activeElement).toBe(abas[indice]);
  expect(abas[indice].getAttribute('aria-selected')).toBe('true');
  expect(abas[indice].tabIndex).toBe(0);
  expect(abas[1 - indice].tabIndex).toBe(-1);
  fixture.destroy();
});

it.each(['ArrowLeft', 'ArrowRight', 'Home'])('mantem foco na aba escrever com %s', (tecla) => {
  const { fixture, campo, abas } = montar('abcdef');
  campo.setSelectionRange(2, 4);
  abas[1].click();
  abas[1].dispatchEvent(new KeyboardEvent('keydown', { key: tecla, bubbles: true }));
  expect(document.activeElement).toBe(abas[0]);
  campo.focus();
  expect([campo.selectionStart, campo.selectionEnd]).toEqual([2, 4]);
  fixture.destroy();
});

it.each(['Enter', ' '])('ativa escrever com %s e foca o campo', (tecla) => {
  const { fixture, campo, abas } = montar('abcdef');
  campo.setSelectionRange(2, 4);
  abas[1].click();
  abas[0].dispatchEvent(new KeyboardEvent('keydown', { key: tecla, bubbles: true }));
  abas[0].click();
  expect(document.activeElement).toBe(campo);
  expect([campo.selectionStart, campo.selectionEnd]).toEqual([2, 4]);
  fixture.destroy();
});

it('preserva o campo e o historico ao alternar', () => {
  const { fixture, tela, campo, abas } = montar('abc');
  campo.setSelectionRange(0, 3);
  tela.querySelector<HTMLButtonElement>('[aria-label="Negrito"]')?.click();
  abas[1].click();
  expect(campo.value).toBe('**abc**');
  abas[0].click();
  campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
  expect(campo.value).toBe('abc');
  fixture.destroy();
});

it('informa quando nao ha texto para visualizar', () => {
  const { fixture, tela, abas } = montar();
  abas[1].click();
  expect(tela.querySelector('#texto-painel-visualizar')?.textContent).toContain(
    'Nada para visualizar.',
  );
  fixture.destroy();
});
