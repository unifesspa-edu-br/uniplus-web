import { TestBed } from '@angular/core/testing';
import { EditorDeTextoFormatadoComponent } from './editor-de-texto-formatado';

function montar(texto: string) {
  const fixture = TestBed.createComponent(EditorDeTextoFormatadoComponent);
  fixture.componentRef.setInput('campoId', 'editor');
  fixture.componentRef.setInput('rotulo', 'Texto');
  fixture.componentInstance.writeValue(texto);
  fixture.detectChanges();
  return fixture;
}

function elementos(tela: HTMLElement) {
  return {
    campo: tela.querySelector('textarea') as HTMLTextAreaElement,
    negrito: tela.querySelector('[aria-label="Negrito"]') as HTMLButtonElement,
    desfazer: tela.querySelector('[aria-label="Desfazer"]') as HTMLButtonElement,
  };
}

it('desliga o negrito e informa o estado', () => {
  const fixture = montar('**palavra**');
  const { campo, negrito, desfazer } = elementos(fixture.nativeElement as HTMLElement);
  campo.setSelectionRange(4, 4);
  campo.dispatchEvent(new Event('select'));
  fixture.detectChanges();
  expect(negrito.getAttribute('aria-pressed')).toBe('true');
  negrito.click();
  fixture.detectChanges();
  expect(campo.value).toBe('palavra');
  expect(negrito.getAttribute('aria-pressed')).toBe('false');
  desfazer.click();
  expect(campo.value).toBe('**palavra**');
});

it('atualiza o estado pelo atalho', () => {
  const fixture = montar('palavra');
  const { campo, negrito, desfazer } = elementos(fixture.nativeElement as HTMLElement);
  campo.setSelectionRange(0, 7);
  campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true }));
  fixture.detectChanges();
  expect(campo.value).toBe('**palavra**');
  expect(negrito.getAttribute('aria-pressed')).toBe('true');
  expect(desfazer.hasAttribute('aria-pressed')).toBe(false);
});
