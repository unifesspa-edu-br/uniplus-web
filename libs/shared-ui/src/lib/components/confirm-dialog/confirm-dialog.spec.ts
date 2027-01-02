import { By } from '@angular/platform-browser';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialogComponent } from './confirm-dialog';

describe('ConfirmDialogComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [ConfirmDialogComponent] });
  });

  function setup() {
    const fixture: ComponentFixture<ConfirmDialogComponent> =
      TestBed.createComponent(ConfirmDialogComponent);
    const component = fixture.componentInstance;

    const dialog = () => fixture.debugElement.query(By.css('[role="dialog"]'));
    const heading = () => fixture.debugElement.query(By.css('h3'));
    const message = () => fixture.debugElement.query(By.css('p'));
    const closeButton = () =>
      fixture.debugElement.query(By.css('[data-testid="confirm-dialog-close"]'));
    const cancelButton = () =>
      fixture.debugElement.query(By.css('[data-testid="confirm-dialog-cancel"]'));
    const confirmButton = () =>
      fixture.debugElement.query(By.css('[data-testid="confirm-dialog-confirm"]'));
    const confirmedSpy = vi.spyOn(component.confirmed, 'emit');
    const cancelledSpy = vi.spyOn(component.cancelled, 'emit');

    return {
      fixture,
      component,
      dialog,
      heading,
      message,
      closeButton,
      cancelButton,
      confirmButton,
      confirmedSpy,
      cancelledSpy,
    };
  }

  function open(fixture: ComponentFixture<ConfirmDialogComponent>): void {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
  }

  it('não move o foco após abertura e fechamento imediatos', async () => {
    const acionador = document.createElement('button');
    document.body.appendChild(acionador);
    try {
      acionador.focus();
      const { fixture } = setup();
      open(fixture);
      fixture.componentRef.setInput('visible', false);
      fixture.detectChanges();
      await Promise.resolve();
      expect(document.activeElement).toBe(acionador);
    } finally {
      acionador.remove();
    }
  });

  it('foca o diálogo após reabertura rápida', async () => {
    const { fixture, closeButton } = setup();
    open(fixture);
    fixture.componentRef.setInput('visible', false);
    fixture.detectChanges();
    open(fixture);
    await Promise.resolve();
    expect(document.activeElement).toBe(closeButton().nativeElement);
  });

  it('cancela pelo evento nativo e devolve o foco ao acionador', async () => {
    const acionador = document.createElement('button');
    document.body.appendChild(acionador);
    try {
      acionador.focus();
      const { fixture, closeButton, cancelledSpy, confirmedSpy } = setup();
      open(fixture);
      await Promise.resolve();
      expect(document.activeElement).toBe(closeButton().nativeElement);
      const dialogo = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
      dialogo.dispatchEvent(new Event('cancel', { cancelable: true }));
      fixture.detectChanges();
      expect(dialogo.open).toBe(false);
      expect(cancelledSpy).toHaveBeenCalledOnce();
      expect(confirmedSpy).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(acionador);
    } finally {
      acionador.remove();
    }
  });

  it('não tira o foco de onde a tela o pôs quando o aviso nativo de fechamento chega depois', () => {
    const acionador = document.createElement('button');
    const destino = document.createElement('button');
    document.body.append(acionador, destino);
    try {
      acionador.focus();
      const { fixture } = setup();
      open(fixture);
      const dialogo = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
      // Como no navegador: fecha na hora e só depois entrega o evento `close`.
      dialogo.close = () => dialogo.removeAttribute('open');
      fixture.componentRef.setInput('visible', false);
      fixture.detectChanges();
      expect(document.activeElement).toBe(acionador);

      destino.focus();
      dialogo.dispatchEvent(new Event('close'));

      expect(document.activeElement).toBe(destino);
    } finally {
      acionador.remove();
      destino.remove();
    }
  });

  describe('estado inicial', () => {
    it('inicializa o componente sem erros', () => {
      const { component } = setup();
      expect(component).toBeTruthy();
    });

    it('mantém o dialog nativo fechado quando visible() é false (default)', () => {
      const { fixture } = setup();
      fixture.detectChanges();

      const dialog = fixture.debugElement.query(By.css('dialog'))
        .nativeElement as HTMLDialogElement;
      expect(dialog.open).toBe(false);
    });
  });

  describe('quando visible() é true', () => {
    it('renderiza o dialog com role e aria-modal corretos para leitores de tela', () => {
      const { fixture, dialog } = setup();
      open(fixture);

      const dialogEl = dialog().nativeElement as HTMLElement;
      expect(dialogEl.getAttribute('role')).toBe('dialog');
      expect(dialogEl.getAttribute('aria-modal')).toBe('true');
    });

    it('usa textos default de título, mensagem e labels', () => {
      const { fixture, heading, message, cancelButton, confirmButton } = setup();
      open(fixture);

      expect(heading().nativeElement.textContent.trim()).toBe('Confirmação');
      expect(message().nativeElement.textContent.trim()).toBe('Deseja realmente prosseguir?');
      expect(cancelButton().nativeElement.textContent.trim()).toBe('Cancelar');
      expect(confirmButton().nativeElement.textContent.trim()).toBe('Confirmar');
    });
  });

  describe('emissão de eventos', () => {
    it('permite ao chamador manter a confirmação aberta', () => {
      const { fixture, component, confirmButton, confirmedSpy } = setup();
      fixture.componentRef.setInput('closeOnConfirm', false);
      open(fixture);
      (confirmButton().nativeElement as HTMLButtonElement).click();
      expect(confirmedSpy).toHaveBeenCalledOnce();
      expect(component.visible()).toBe(true);
    });

    it('explica e impede a confirmação enquanto indisponível', () => {
      const { fixture, confirmButton, confirmedSpy } = setup();
      fixture.componentRef.setInput('confirmDisabledReason', 'Lendo as datas previstas.');
      open(fixture);
      const button = confirmButton().nativeElement as HTMLButtonElement;
      expect(button.getAttribute('aria-disabled')).toBe('true');
      expect(
        fixture.nativeElement.querySelector(`#${button.getAttribute('aria-describedby')}`)
          .textContent,
      ).toContain('Lendo as datas');
      button.click();
      expect(confirmedSpy).not.toHaveBeenCalled();
    });
    it('emite cancelled() e fecha o dialog ao clicar em Cancelar', () => {
      const { fixture, component, cancelButton, cancelledSpy } = setup();
      open(fixture);

      (cancelButton().nativeElement as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(cancelledSpy).toHaveBeenCalledOnce();
      expect(component.visible()).toBe(false);
    });

    it('emite confirmed() e fecha o dialog ao clicar em Confirmar', () => {
      const { fixture, component, confirmButton, confirmedSpy } = setup();
      open(fixture);

      (confirmButton().nativeElement as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(confirmedSpy).toHaveBeenCalledOnce();
      expect(component.visible()).toBe(false);
    });

    it('não emite cancelled() quando o usuário clica em Confirmar', () => {
      const { fixture, confirmButton, cancelledSpy } = setup();
      open(fixture);

      (confirmButton().nativeElement as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(cancelledSpy).not.toHaveBeenCalled();
    });

    it('emite cancelled() pelo botão de fechar do cabeçalho', () => {
      const { fixture, component, closeButton, cancelledSpy } = setup();
      open(fixture);

      (closeButton().nativeElement as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(cancelledSpy).toHaveBeenCalledOnce();
      expect(component.visible()).toBe(false);
    });
  });

  describe('inputs customizados', () => {
    it('associa uma descrição adicional sem retirar a mensagem', () => {
      const { fixture, dialog, message } = setup();
      fixture.componentRef.setInput('additionalDescriptionId', 'aviso');
      open(fixture);
      expect(dialog().nativeElement.getAttribute('aria-describedby').split(' ')).toEqual([
        message().nativeElement.id,
        'aviso',
      ]);
    });

    it('aceita título customizado', () => {
      const { fixture, heading } = setup();
      const titulo = 'Tela de Confirmação';
      fixture.componentRef.setInput('heading', titulo);
      open(fixture);

      expect(heading().nativeElement.textContent.trim()).toBe(titulo);
    });

    it('aceita mensagem customizada', () => {
      const { fixture, message } = setup();
      const mensagem = 'Deseja realmente prosseguir com a operação?';
      fixture.componentRef.setInput('message', mensagem);
      open(fixture);

      expect(message().nativeElement.textContent.trim()).toBe(mensagem);
    });

    it('aceita label customizado para o botão de confirmação', () => {
      const { fixture, confirmButton } = setup();
      fixture.componentRef.setInput('confirmLabel', 'Aprovar matrícula');
      open(fixture);

      expect(confirmButton().nativeElement.textContent.trim()).toBe('Aprovar matrícula');
    });

    it('aceita label customizado para o botão de cancelar', () => {
      const { fixture, cancelButton } = setup();
      fixture.componentRef.setInput('cancelLabel', 'Voltar');
      open(fixture);

      expect(cancelButton().nativeElement.textContent.trim()).toBe('Voltar');
    });
  });

  describe('confirmVariant()', () => {
    it('aplica variant primary por default', () => {
      const { fixture, confirmButton } = setup();
      open(fixture);

      expect(confirmButton().nativeElement.getAttribute('data-variant')).toBe('primary');
    });

    it('aplica variant danger quando configurado', () => {
      const { fixture, confirmButton } = setup();
      fixture.componentRef.setInput('confirmVariant', 'danger');
      open(fixture);

      expect(confirmButton().nativeElement.getAttribute('data-variant')).toBe('danger');
    });
  });
});
