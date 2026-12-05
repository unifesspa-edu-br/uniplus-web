import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { EditorDeTextoFormatadoComponent } from './editor-de-texto-formatado';
import { AGENDADOR_DO_EDITOR, AvisosDoEditor } from './avisos-do-editor';

@Component({
  imports: [ReactiveFormsModule, EditorDeTextoFormatadoComponent],
  template:
    '<ui-editor-de-texto-formatado campoId="texto" rotulo="Texto" [formControl]="controle" />',
})
class FormularioDeTeste {
  controle = new FormControl('', Validators.required);
}

function montar() {
  const fixture = TestBed.createComponent(EditorDeTextoFormatadoComponent);
  fixture.componentRef.setInput('campoId', 'texto');
  fixture.componentRef.setInput('rotulo', 'Texto');
  fixture.detectChanges();
  const tela = fixture.nativeElement as HTMLElement;
  return { fixture, tela, campo: tela.querySelector('textarea') as HTMLTextAreaElement };
}

function digitar(campo: HTMLTextAreaElement, valor: string, cursor: number) {
  campo.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertText' }));
  campo.value = valor;
  campo.setSelectionRange(cursor, cursor);
  campo.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
}

describe('revisão do editor', () => {
  it('reflete a invalidez do controle após interação', () => {
    const fixture = TestBed.createComponent(FormularioDeTeste);
    fixture.detectChanges();
    const campo = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
    expect(campo.getAttribute('aria-invalid')).toBe('false');
    fixture.componentInstance.controle.markAsTouched();
    fixture.detectChanges();
    expect(campo.getAttribute('aria-invalid')).toBe('true');
  });
  it('separa digitação após mover o cursor e restaura a seleção', () => {
    const { campo } = montar();
    digitar(campo, 'ab', 2);
    campo.setSelectionRange(0, 0);
    digitar(campo, 'xab', 1);
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
    expect(campo.value).toBe('ab');
    expect(campo.selectionStart).toBe(0);
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
    expect(campo.value).toBe('');
  });
  it('desfaz uma composição inteira em um passo', () => {
    const { campo } = montar();
    campo.dispatchEvent(new CompositionEvent('compositionstart'));
    digitar(campo, 'a', 1);
    digitar(campo, 'あ', 1);
    campo.dispatchEvent(new CompositionEvent('compositionend'));
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
    expect(campo.value).toBe('');
  });
  it('intercepta desfazer e refazer nativos', () => {
    const { campo } = montar();
    digitar(campo, 'a', 1);
    const desfazer = new InputEvent('beforeinput', { inputType: 'historyUndo', cancelable: true });
    campo.dispatchEvent(desfazer);
    expect(desfazer.defaultPrevented).toBe(true);
    expect(campo.value).toBe('');
    const refazer = new InputEvent('beforeinput', { inputType: 'historyRedo', cancelable: true });
    campo.dispatchEvent(refazer);
    expect(refazer.defaultPrevented).toBe(true);
    expect(campo.value).toBe('a');
  });
  it('impede formatação acima do limite e mostra aviso', () => {
    const { fixture, tela, campo } = montar();
    fixture.componentRef.setInput('limiteDeCaracteres', 3);
    fixture.componentInstance.writeValue('abc');
    fixture.detectChanges();
    campo.setSelectionRange(0, 3);
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true }));
    fixture.detectChanges();
    expect(campo.value).toBe('abc');
    expect(tela.textContent).toContain('O limite de 3 caracteres impede esta formatação.');
    expect(campo.getAttribute('aria-describedby')).toContain('texto-aviso-acao');
    campo.setSelectionRange(0, 2);
    campo.dispatchEvent(new Event('select'));
    fixture.detectChanges();
    expect(tela.textContent).not.toContain('O limite de 3 caracteres impede esta formatação.');
    expect(campo.getAttribute('aria-describedby')).not.toContain('texto-aviso-acao');
  });
  it('impede colagem que excederia o limite', () => {
    const { fixture, tela, campo } = montar();
    fixture.componentRef.setInput('limiteDeCaracteres', 3);
    fixture.detectChanges();
    const evento = new Event('paste', { cancelable: true });
    Object.defineProperty(evento, 'clipboardData', { value: { getData: () => 'abcd' } });
    campo.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(true);
    fixture.detectChanges();
    expect(tela.textContent).toContain('O limite de 3 caracteres impede a colagem.');
  });
  it('formata o limite no aviso de colagem', () => {
    const { fixture, tela, campo } = montar();
    fixture.componentRef.setInput('limiteDeCaracteres', 100000);
    fixture.detectChanges();
    const evento = new Event('paste', { cancelable: true });
    Object.defineProperty(evento, 'clipboardData', {
      value: { getData: () => 'x'.repeat(100001) },
    });
    campo.dispatchEvent(evento);
    fixture.detectChanges();
    expect(tela.textContent).toContain('O limite de 100.000 caracteres impede a colagem.');
  });
  it('permite colagem que cabe no limite considerando a seleção', () => {
    const { fixture, campo } = montar();
    fixture.componentRef.setInput('limiteDeCaracteres', 3);
    fixture.componentInstance.writeValue('abc');
    fixture.detectChanges();
    campo.setSelectionRange(0, 2);
    const evento = new Event('paste', { cancelable: true });
    Object.defineProperty(evento, 'clipboardData', { value: { getData: () => 'xy' } });
    campo.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(false);
  });
  it('agenda avisos para 600 ms e cancela a tarefa anterior', () => {
    const cancelar = vi.fn();
    const agendar = vi.fn(() => cancelar);
    TestBed.configureTestingModule({
      providers: [AvisosDoEditor, { provide: AGENDADOR_DO_EDITOR, useValue: { agendar } }],
    });
    const avisos = TestBed.inject(AvisosDoEditor);
    avisos.atualizar('<b>');
    expect(agendar).toHaveBeenLastCalledWith(expect.any(Function), 600);
    avisos.atualizar('texto');
    expect(cancelar).toHaveBeenCalledOnce();
  });
  it('apresenta o aviso apenas ao atingir 600 ms', () => {
    let prazo = 0;
    let tarefa: () => void = () => undefined;
    const agendar = (fn: () => void, ms: number) => {
      tarefa = fn;
      prazo = ms;
      return () => undefined;
    };
    TestBed.configureTestingModule({
      providers: [AvisosDoEditor, { provide: AGENDADOR_DO_EDITOR, useValue: { agendar } }],
    });
    const avisos = TestBed.inject(AvisosDoEditor);
    avisos.atualizar('<b>');
    prazo -= 599;
    if (prazo <= 0) tarefa();
    expect(avisos.avisos()).toEqual([]);
    prazo -= 1;
    if (prazo <= 0) tarefa();
    expect(avisos.avisos()).not.toEqual([]);
  });
  it('cancela o aviso anterior ao aplicar outro comando', () => {
    const cancelar = vi.fn();
    TestBed.configureTestingModule({
      providers: [{ provide: AGENDADOR_DO_EDITOR, useValue: { agendar: () => cancelar } }],
    });
    const { fixture, campo } = montar();
    fixture.componentInstance.writeValue('<b>');
    fixture.detectChanges();
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true }));
    expect(cancelar).toHaveBeenCalledOnce();
  });
});
