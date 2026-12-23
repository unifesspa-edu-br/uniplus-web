import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ConfirmacaoDeSaidaComponent } from './confirmacao-de-saida.component';

describe('confirmação de saída', () => {
  function textosDoDialogo(entradas: Readonly<Record<string, string>>): readonly string[] {
    const fixture = TestBed.createComponent(ConfirmacaoDeSaidaComponent);
    Object.entries(entradas).forEach(([nome, texto]) => fixture.componentRef.setInput(nome, texto));
    fixture.componentRef.setInput('alterada', true);
    fixture.detectChanges();
    void fixture.componentInstance.confirmar();
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    const seletores = [
      '.uni-dialog__title',
      '[data-testid="confirm-dialog-cancel"]',
      '.uni-dialog__body',
    ];
    const textos = seletores.map(
      (seletor) => tela.querySelector(seletor)?.textContent?.trim() ?? '',
    );
    fixture.destroy();
    return textos;
  }

  it('sem dizer os textos, fala da inscrição', () => {
    expect(textosDoDialogo({})).toEqual([
      'Sair da inscrição?',
      'Continuar na inscrição',
      'As alterações não enviadas serão perdidas.',
    ]);
  });

  it('usa os textos que a página dá', () => {
    expect(
      textosDoDialogo({
        titulo: 'Sair do formulário?',
        rotuloParaContinuar: 'Continuar no formulário',
        mensagem: 'As alterações não salvas serão perdidas.',
      }),
    ).toEqual([
      'Sair do formulário?',
      'Continuar no formulário',
      'As alterações não salvas serão perdidas.',
    ]);
  });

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
});
