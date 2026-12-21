import { TestBed } from '@angular/core/testing';
import { esperarOperacaoEmCurso } from '@uniplus/shared-testing';
import { describe, expect, it, vi } from 'vitest';
import { ExclusaoDialogComponent } from './exclusao-dialog.component';

function montar(enviando = false) {
  const fixture = TestBed.createComponent(ExclusaoDialogComponent);
  fixture.componentRef.setInput('visible', true);
  fixture.componentRef.setInput('heading', 'Confirmar');
  fixture.componentRef.setInput('confirmLabel', 'Confirmar');
  fixture.componentRef.setInput('confirmacao', 'Confirmo');
  fixture.componentRef.setInput('enviando', enviando);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const fechar = host.querySelector('[aria-label=Fechar]') as HTMLButtonElement;
  const cancelar = host.querySelector('.uni-dialog__footer .btn--tertiary') as HTMLButtonElement;
  const confirmar = host.querySelector('.uni-dialog__footer .btn--danger') as HTMLButtonElement;
  return { fixture, host, fechar, cancelar, confirmar };
}

describe('ExclusaoDialogComponent — operação em curso', () => {
  it('associa os botões à descrição da operação', () => {
    const { host, fechar, cancelar, confirmar } = montar(true);
    esperarOperacaoEmCurso(host, 'Aguarde o envio da decisão terminar.');
    expect(cancelar.disabled).toBe(false);
    expect(cancelar.getAttribute('aria-disabled')).toBe('true');
    expect(confirmar.getAttribute('aria-disabled')).toBe('true');
    expect(confirmar.getAttribute('aria-busy')).toBe('true');
    expect(cancelar.getAttribute('aria-describedby')).toBe(fechar.getAttribute('aria-describedby'));
    expect(confirmar.getAttribute('aria-describedby')).toBe(
      fechar.getAttribute('aria-describedby'),
    );
  });

  it('impede o cancelamento e a repetição durante o envio', () => {
    const { fixture, host, cancelar, confirmar } = montar();
    const confirmado = vi.fn();
    fixture.componentInstance.confirmado.subscribe(confirmado);
    (host.querySelector('input') as HTMLInputElement).click();
    confirmar.click();
    fixture.componentRef.setInput('enviando', true);
    fixture.detectChanges();
    cancelar.click();
    confirmar.click();
    host.querySelector('dialog')?.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(fixture.componentInstance.visible()).toBe(true);
    expect(confirmado).toHaveBeenCalledOnce();
  });

  it('permite cancelar fora do envio sem atributos de operação', () => {
    const { fixture, fechar, cancelar, confirmar } = montar();
    for (const botao of [fechar, cancelar, confirmar]) {
      expect(botao.hasAttribute('aria-disabled')).toBe(false);
      expect(botao.hasAttribute('aria-busy')).toBe(false);
      expect(botao.hasAttribute('aria-describedby')).toBe(false);
    }
    cancelar.click();
    expect(fixture.componentInstance.visible()).toBe(false);
  });
});
