import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { esperarOperacaoEmCurso } from '@uniplus/shared-testing';
import { describe, expect, it, vi } from 'vitest';
import { RevogarConcessaoDialogComponent } from './revogar-concessao-dialog.component';

function montar(enviando = false) {
  const fixture = TestBed.createComponent(RevogarConcessaoDialogComponent);
  fixture.componentRef.setInput('visible', true);
  fixture.componentRef.setInput('email', new FormControl('x', { nonNullable: true }));
  fixture.componentRef.setInput('motivo', new FormControl('Motivo', { nonNullable: true }));
  fixture.componentRef.setInput('enviando', enviando);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const fechar = host.querySelector('[aria-label=Fechar]') as HTMLButtonElement;
  const cancelar = host.querySelector('.uni-dialog__footer .btn--tertiary') as HTMLButtonElement;
  const confirmar = host.querySelector('.uni-dialog__footer .btn--danger') as HTMLButtonElement;
  return { fixture, host, fechar, cancelar, confirmar };
}

function leitura(pendente: ReturnType<typeof signal<boolean>>) {
  return {
    pendente,
    visivel: signal(false),
    mensagem: signal(''),
    fase: signal('ociosa'),
    indisponivel: signal(false),
    tentar: vi.fn(),
  };
}

describe('RevogarConcessaoDialogComponent — operação em curso', () => {
  it('associa os botões à descrição da operação', () => {
    const { host, fechar, cancelar, confirmar } = montar(true);
    esperarOperacaoEmCurso(host, 'Aguarde a revogação da concessão terminar.');
    expect(cancelar.hasAttribute('disabled')).toBe(false);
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
    const enviado = vi.fn();
    fixture.componentInstance.confirmado.subscribe(enviado);
    confirmar.click();
    fixture.componentRef.setInput('enviando', true);
    fixture.detectChanges();
    cancelar.click();
    confirmar.click();
    host.querySelector('dialog')?.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(fixture.componentInstance.visible()).toBe(true);
    expect(enviado).toHaveBeenCalledOnce();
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

  it('mostra o carregamento da concessão até a leitura terminar', () => {
    const { fixture, host } = montar();
    const pendente = signal(true);
    fixture.componentRef.setInput('leituraDaConcessao', leitura(pendente));
    fixture.detectChanges();
    expect(host.querySelector('[role=status]')?.textContent).toContain('Carregando a concessão…');
    pendente.set(false);
    fixture.detectChanges();
    expect(host.textContent).not.toContain('Carregando a concessão…');
  });
});
