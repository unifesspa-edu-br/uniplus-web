import { TestBed } from '@angular/core/testing';
import { ProblemI18nService } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { ProtecaoDoCatalogoApi } from '@uniplus/shared-data/configuracao';
import { esperarOperacaoEmCurso } from '@uniplus/shared-testing';
import { NEVER } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { SolicitacaoDaProtecaoDialogComponent } from './solicitacao-da-protecao.dialog';

function configurar(solicitar: ReturnType<typeof vi.fn>): void {
  TestBed.configureTestingModule({
    providers: [
      { provide: ProtecaoDoCatalogoApi, useValue: { solicitar } },
      { provide: ProblemI18nService, useValue: {} },
      { provide: NotificationService, useValue: {} },
    ],
  });
}

function botoes(host: HTMLElement) {
  return {
    fechar: host.querySelector('[aria-label="Fechar"]') as HTMLButtonElement,
    cancelar: host.querySelector('.uni-dialog__footer .btn--tertiary') as HTMLButtonElement,
    enviar: host.querySelector('.uni-dialog__footer .btn--primary') as HTMLButtonElement,
  };
}

function montar() {
  const solicitar = vi.fn(() => NEVER);
  configurar(solicitar);
  const fixture = TestBed.createComponent(SolicitacaoDaProtecaoDialogComponent);
  fixture.componentRef.setInput('pendentes', [
    { id: '1', tipo: 'DADO', nome: 'Item', classificacaoProtecao: { rotulo: 'Pessoal' } },
  ]);
  fixture.componentRef.setInput('visible', true);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  return { fixture, host, ...botoes(host), solicitar };
}

function iniciar(dados: ReturnType<typeof montar>): void {
  dados.enviar.click();
  dados.fixture.detectChanges();
}

describe('Solicitação da proteção — operação em curso', () => {
  it('mantém o foco no botão de envio durante a operação', () => {
    const dados = montar();
    expect(dados.host.querySelector<HTMLInputElement>('[aria-label="Enviar Item"]')?.checked).toBe(
      true,
    );
    dados.enviar.focus();
    expect(document.activeElement).toBe(dados.enviar);
    iniciar(dados);
    expect(dados.solicitar).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(dados.enviar);
    expect(dados.enviar.hasAttribute('disabled')).toBe(false);
    expect(dados.enviar.getAttribute('aria-disabled')).toBe('true');
    expect(dados.enviar.getAttribute('aria-busy')).toBe('true');
  });

  it('associa os botões à descrição do envio', () => {
    const dados = montar();
    iniciar(dados);
    const { host, fechar, cancelar, enviar } = dados;
    esperarOperacaoEmCurso(host, 'Aguarde o envio da solicitação de aprovação terminar.');
    expect(cancelar.hasAttribute('disabled')).toBe(false);
    expect(enviar.hasAttribute('disabled')).toBe(false);
    expect(cancelar.getAttribute('aria-disabled')).toBe('true');
    expect(enviar.getAttribute('aria-disabled')).toBe('true');
    expect(enviar.getAttribute('aria-busy')).toBe('true');
    expect(cancelar.getAttribute('aria-describedby')).toBe(fechar.getAttribute('aria-describedby'));
    expect(enviar.getAttribute('aria-describedby')).toBe(fechar.getAttribute('aria-describedby'));
  });

  it('impede o cancelamento, o Escape e a repetição durante o envio', () => {
    const dados = montar();
    iniciar(dados);
    dados.cancelar.click();
    dados.enviar.click();
    dados.host.querySelector('dialog')?.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(dados.fixture.componentInstance.visible()).toBe(true);
    expect(dados.solicitar).toHaveBeenCalledOnce();
  });

  it('permite cancelar fora do envio sem atributos de operação', () => {
    const { fixture, fechar, cancelar, enviar } = montar();
    for (const botao of [fechar, cancelar, enviar]) {
      expect(botao.hasAttribute('aria-disabled')).toBe(false);
      expect(botao.hasAttribute('aria-busy')).toBe(false);
      expect(botao.hasAttribute('aria-describedby')).toBe(false);
    }
    cancelar.click();
    expect(fixture.componentInstance.visible()).toBe(false);
  });
});
