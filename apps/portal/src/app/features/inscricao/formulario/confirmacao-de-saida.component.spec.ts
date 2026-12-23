import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ConfirmacaoDeSaidaComponent } from './confirmacao-de-saida.component';

describe('confirmação de saída', () => {
  it('permite sair sem dado alterado', () => {
    const fixture = TestBed.createComponent(ConfirmacaoDeSaidaComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.confirmar()).toBe(true);
    fixture.destroy();
  });

  it('permite cancelar a saída com o texto e devolve o foco', async () => {
    const origem = document.createElement('button');
    document.body.appendChild(origem);
    origem.focus();
    const fixture = TestBed.createComponent(ConfirmacaoDeSaidaComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.componentRef.setInput('alterada', true);
    fixture.detectChanges();
    const resultado = fixture.componentInstance.confirmar();
    fixture.detectChanges();
    const dialogo = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    expect(dialogo.textContent).toContain('As alterações não enviadas serão perdidas.');
    await Promise.resolve();
    (dialogo.querySelector('[data-testid="confirm-dialog-cancel"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(await resultado).toBe(false);
    dialogo.dispatchEvent(new Event('close'));
    expect(document.activeElement).toBe(origem);
    fixture.destroy();
    origem.remove();
  });

  it('permite sair quando a pessoa confirma', async () => {
    const fixture = TestBed.createComponent(ConfirmacaoDeSaidaComponent);
    fixture.componentRef.setInput('alterada', true);
    fixture.detectChanges();
    const resultado = fixture.componentInstance.confirmar();
    fixture.detectChanges();
    (
      fixture.nativeElement.querySelector(
        '[data-testid="confirm-dialog-confirm"]',
      ) as HTMLButtonElement
    ).click();
    expect(await resultado).toBe(true);
    fixture.destroy();
  });

  it('sem textos informados, fala da inscrição; com eles, usa os de quem a mostra', () => {
    const fixture = TestBed.createComponent(ConfirmacaoDeSaidaComponent);
    fixture.detectChanges();
    const dialogo = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    expect(dialogo.textContent).toContain('Sair da inscrição?');
    expect(dialogo.textContent).toContain('Continuar na inscrição');

    fixture.componentRef.setInput('titulo', 'Sair sem enviar o recurso?');
    fixture.componentRef.setInput('mensagem', 'O texto será perdido.');
    fixture.componentRef.setInput('rotuloDeFicar', 'Continuar no recurso');
    fixture.detectChanges();

    expect(dialogo.textContent).toContain('Sair sem enviar o recurso?');
    expect(dialogo.textContent).toContain('O texto será perdido.');
    expect(dialogo.textContent).toContain('Continuar no recurso');
    expect(dialogo.textContent).not.toContain('inscrição');
  });
});
