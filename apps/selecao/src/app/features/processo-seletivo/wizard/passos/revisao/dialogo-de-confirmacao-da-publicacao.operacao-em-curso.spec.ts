import { TestBed } from '@angular/core/testing';
import {
  esperarBotaoDoRodapeEmOperacao,
  esperarFecharIndisponivel,
  esperarOperacaoEmCurso,
} from '@uniplus/shared-testing';
import { describe, expect, it, vi } from 'vitest';
import { DialogoDeConfirmacaoDaPublicacaoComponent } from './dialogo-de-confirmacao-da-publicacao.component';

const confirmacao = {
  titulo: 'Confirmar publicação',
  aviso: 'Confira os dados.',
  itens: [{ rotulo: 'Documento', valor: 'Edital' }],
  rotuloDeConfirmar: 'Publicar',
};

function criarDialogo(salvando: boolean, aberto = true, publicacao = false) {
  const tela = TestBed.createComponent(DialogoDeConfirmacaoDaPublicacaoComponent);
  const operacao = publicacao ? { operacao: 'publicacao' } : {};
  tela.componentRef.setInput('confirmacao', aberto ? { ...confirmacao, ...operacao } : null);
  tela.componentRef.setInput('salvando', salvando);
  tela.detectChanges();
  return tela;
}

function exigir<T>(valor: T | null): T {
  if (valor === null) throw new Error('Elemento ausente');
  return valor;
}

function botoes(raiz: HTMLElement) {
  return {
    voltar: exigir(raiz.querySelector<HTMLButtonElement>('.uni-dialog__footer .btn--tertiary')),
    principal: exigir(raiz.querySelector<HTMLButtonElement>('.uni-dialog__footer .btn--primary')),
    fechar: exigir(raiz.querySelector<HTMLButtonElement>('[aria-label="Fechar"]')),
  };
}

function esperarSemOperacao(raiz: HTMLElement): void {
  expect(raiz.textContent).not.toContain('Aguarde a gravação terminar.');
  expect(raiz.textContent).not.toContain('Aguarde a publicação do processo terminar.');
  for (const botao of Object.values(botoes(raiz))) {
    for (const atributo of ['aria-busy', 'aria-disabled', 'aria-describedby']) {
      expect(botao.hasAttribute(atributo)).toBe(false);
    }
  }
}

describe('Operação no diálogo de confirmação', () => {
  it('anuncia a gravação', () => {
    const tela = criarDialogo(true);
    const raiz = tela.nativeElement as HTMLElement;
    const { voltar, principal, fechar } = botoes(raiz);
    esperarOperacaoEmCurso(raiz, 'Aguarde a gravação terminar.');
    esperarBotaoDoRodapeEmOperacao(voltar);
    esperarBotaoDoRodapeEmOperacao(principal);
    expect(principal.getAttribute('aria-busy')).toBe('true');
    expect(principal.textContent?.trim()).toBe('Gravando…');
    expect(voltar.getAttribute('aria-describedby')).toBe(fechar.getAttribute('aria-describedby'));
    expect(principal.getAttribute('aria-describedby')).toBe(
      fechar.getAttribute('aria-describedby'),
    );
  });

  it('anuncia a publicação', () => {
    const raiz = criarDialogo(true, true, true).nativeElement as HTMLElement;
    esperarOperacaoEmCurso(raiz, 'Aguarde a publicação do processo terminar.');
    expect(botoes(raiz).principal.textContent?.trim()).toBe('Publicando…');
  });

  it('impede fechar pelo botão e pelo Esc', () => {
    const tela = criarDialogo(true);
    const raiz = tela.nativeElement as HTMLElement;
    const cancelar = vi.fn();
    tela.componentInstance.cancelar.subscribe(cancelar);
    esperarFecharIndisponivel(raiz);
    expect(botoes(raiz).fechar.tabIndex).toBe(0);
    botoes(raiz).fechar.click();
    const evento = new Event('cancel', { cancelable: true });
    exigir(raiz.querySelector('dialog')).dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(true);
    expect(exigir(raiz.querySelector('dialog')).open).toBe(true);
    expect(cancelar).not.toHaveBeenCalled();
  });

  it('recusa os cliques durante a operação', () => {
    const tela = criarDialogo(true);
    const cancelar = vi.fn();
    const confirmar = vi.fn();
    tela.componentInstance.cancelar.subscribe(cancelar);
    tela.componentInstance.confirmar.subscribe(confirmar);
    const { voltar, principal } = botoes(tela.nativeElement as HTMLElement);
    voltar.click();
    principal.click();
    expect(cancelar).not.toHaveBeenCalled();
    expect(confirmar).not.toHaveBeenCalled();
  });

  it('permite as ações fora da operação', () => {
    const tela = criarDialogo(false);
    const raiz = tela.nativeElement as HTMLElement;
    const cancelar = vi.fn();
    const confirmar = vi.fn();
    tela.componentInstance.cancelar.subscribe(cancelar);
    tela.componentInstance.confirmar.subscribe(confirmar);
    esperarSemOperacao(raiz);
    const { voltar, principal } = botoes(raiz);
    expect(principal.textContent?.trim()).toBe('Publicar');
    voltar.click();
    principal.click();
    expect(cancelar).toHaveBeenCalledOnce();
    expect(confirmar).toHaveBeenCalledOnce();
  });

  it('não anuncia com o diálogo fechado', () => {
    const raiz = criarDialogo(true, false).nativeElement as HTMLElement;
    esperarSemOperacao(raiz);
  });

  it('remove o anúncio ao terminar', () => {
    const tela = criarDialogo(true);
    const raiz = tela.nativeElement as HTMLElement;
    esperarOperacaoEmCurso(raiz, 'Aguarde a gravação terminar.');
    tela.componentRef.setInput('salvando', false);
    tela.detectChanges();
    esperarSemOperacao(raiz);
  });
});
