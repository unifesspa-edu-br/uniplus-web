import { TestBed } from '@angular/core/testing';
import { EditorDeTextoFormatadoComponent } from './editor-de-texto-formatado';

function montar() {
  const fixture = TestBed.createComponent(EditorDeTextoFormatadoComponent);
  fixture.componentRef.setInput('campoId', 'texto');
  fixture.componentRef.setInput('rotulo', 'Texto');
  fixture.componentInstance.writeValue('exemplo');
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  const tela: HTMLElement = fixture.nativeElement;
  const campo = tela.querySelector('textarea') as HTMLTextAreaElement;
  campo.focus();
  campo.setSelectionRange(1, 5, 'backward');
  campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
  fixture.detectChanges();
  return { fixture, tela, campo };
}

function fechar(tela: HTMLElement, modo: string): void {
  const dialogo = tela.querySelector('dialog') as HTMLDialogElement;
  if (modo === 'Escape') dialogo.dispatchEvent(new Event('cancel', { cancelable: true }));
  else if (modo === 'X') dialogo.querySelector<HTMLButtonElement>('[aria-label="Fechar"]')?.click();
  else
    Array.from(dialogo.querySelectorAll('button'))
      .find((botao) => botao.textContent?.trim() === 'Cancelar')
      ?.click();
}

it.each(['Escape', 'Cancelar', 'X'])('restaura foco e seleção ao fechar por %s', async (modo) => {
  const { fixture, tela, campo } = montar();
  await Promise.resolve();
  expect(document.activeElement).not.toBe(campo);
  fechar(tela, modo);
  expect(document.activeElement).not.toBe(campo);
  fixture.detectChanges();
  expect(tela.querySelector('dialog')).toBeNull();
  expect(document.activeElement).toBe(campo);
  expect([campo.selectionStart, campo.selectionEnd, campo.selectionDirection]).toEqual([
    1,
    5,
    'backward',
  ]);
  expect(campo.value).toBe('exemplo');
  fixture.destroy();
  tela.remove();
});
