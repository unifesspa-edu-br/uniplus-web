import { TestBed } from '@angular/core/testing';
import { EditorDeTextoFormatadoComponent } from './editor-de-texto-formatado';

function montar(texto: string, limite?: number) {
  const fixture = TestBed.createComponent(EditorDeTextoFormatadoComponent);
  fixture.componentRef.setInput('campoId', 'editor');
  fixture.componentRef.setInput('rotulo', 'Texto');
  if (limite !== undefined) fixture.componentRef.setInput('limiteDeCaracteres', limite);
  fixture.componentInstance.writeValue(texto);
  fixture.detectChanges();
  const campo = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
  campo.setSelectionRange(campo.value.length, campo.value.length);
  return { fixture, campo };
}

function tecla(campo: HTMLTextAreaElement, key: string, opcoes: KeyboardEventInit = {}) {
  const evento = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...opcoes });
  campo.dispatchEvent(evento);
  return evento;
}

it('continua e encerra lista numerada', () => {
  const { campo } = montar('1. Primeiro');
  tecla(campo, 'Enter');
  expect(campo.value).toBe('1. Primeiro\n2. ');
  tecla(campo, 'Enter');
  expect(campo.value).toBe('1. Primeiro\n');
});
it('muda o nivel e libera o Tab', () => {
  const { campo, fixture } = montar('- item');
  tecla(campo, 'Tab');
  expect(campo.value).toBe('    - item');
  tecla(campo, 'Tab', { shiftKey: true });
  expect(campo.value).toBe('- item');
  tecla(campo, 'Escape');
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('[aria-live]').textContent).toContain(
    'Tab move o foco para fora do campo',
  );
  expect(tecla(campo, 'Tab').defaultPrevented).toBe(false);
});
it('cancela a liberacao com outra tecla', () => {
  const { campo } = montar('- item');
  tecla(campo, 'Escape');
  tecla(campo, 'a');
  expect(tecla(campo, 'Tab').defaultPrevented).toBe(true);
});
it('cancela a liberacao ao perder o foco', () => {
  const { campo } = montar('- item');
  tecla(campo, 'Escape');
  campo.dispatchEvent(new Event('blur'));
  expect(tecla(campo, 'Tab').defaultPrevented).toBe(true);
});
it('libera Shift+Tab apos Esc', () => {
  const { campo } = montar('    - item');
  tecla(campo, 'Escape');
  expect(tecla(campo, 'Tab', { shiftKey: true }).defaultPrevented).toBe(false);
});
it('permite Tab em texto comum', () => {
  expect(tecla(montar('texto').campo, 'Tab').defaultPrevented).toBe(false);
});
it('recusa operacao acima do limite', () => {
  const { campo, fixture } = montar('- a', 3);
  expect(tecla(campo, 'Enter').defaultPrevented).toBe(true);
  fixture.detectChanges();
  expect(campo.value).toBe('- a');
  expect(fixture.nativeElement.querySelector('[aria-live]').textContent).toContain('limite');
});
it('desfaz cada operacao de lista', () => {
  const { campo } = montar('- a');
  tecla(campo, 'Enter');
  tecla(campo, 'Tab');
  tecla(campo, 'z', { ctrlKey: true });
  expect(campo.value).toBe('- a\n- ');
  tecla(campo, 'z', { ctrlKey: true });
  expect(campo.value).toBe('- a');
});
it('nao intercepta Enter em composicao', () => {
  const { campo } = montar('- a');
  campo.dispatchEvent(new CompositionEvent('compositionstart'));
  expect(tecla(campo, 'Enter').defaultPrevented).toBe(false);
  expect(campo.value).toBe('- a');
});
