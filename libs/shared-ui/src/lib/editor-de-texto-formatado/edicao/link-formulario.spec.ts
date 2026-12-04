import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { EditorDeTextoFormatadoComponent } from './editor-de-texto-formatado';

@Component({
  imports: [ReactiveFormsModule, EditorDeTextoFormatadoComponent],
  template: `<ui-editor-de-texto-formatado campoId="termo" rotulo="Termo" [formControl]="form" />`,
})
class FormularioDeTeste {
  readonly form = new FormControl('texto', { nonNullable: true });
}

function abrirFormulario() {
  const fixture = TestBed.createComponent(FormularioDeTeste);
  fixture.detectChanges();
  const tela = fixture.nativeElement as HTMLElement;
  const campo = tela.querySelector('textarea') as HTMLTextAreaElement;
  campo.focus();
  campo.setSelectionRange(1, 3);
  campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
  fixture.detectChanges();
  return { fixture, tela, campo };
}

function cancelar(tela: HTMLElement, acao: string) {
  if (acao === 'esc')
    tela.querySelector('dialog')?.dispatchEvent(new Event('cancel', { cancelable: true }));
  else
    Array.from(tela.querySelectorAll('button'))
      .find((b) => b.textContent?.trim() === 'Cancelar')
      ?.click();
}

it.each(['cancelar', 'esc'])('cancelar por %s nao altera formulario', async (acao) => {
  const { fixture, tela, campo } = abrirFormulario();
  const mudancas = vi.fn();
  fixture.componentInstance.form.valueChanges.subscribe(mudancas);
  cancelar(tela, acao);
  fixture.detectChanges();
  await Promise.resolve();
  expect(fixture.componentInstance.form.dirty).toBe(false);
  expect(mudancas).not.toHaveBeenCalled();
  expect([campo.selectionStart, campo.selectionEnd]).toEqual([1, 3]);
});
