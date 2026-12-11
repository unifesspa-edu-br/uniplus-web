import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { AcoesDaInscricaoComponent } from './acoes-da-inscricao.component';

describe('ações da inscrição', () => {
  it('oculta o envio antes do último passo e a seção vazia na correção', () => {
    const { fixture, tela } = montar({ noUltimoPasso: false });
    expect(tela.querySelector('.btn--primary')).toBeNull();
    expect(tela.querySelectorAll('.inscricao-acoes button')).toHaveLength(2);
    fixture.componentRef.setInput('enviada', true);
    fixture.detectChanges();
    expect(tela.querySelector('.inscricao-fechamento')?.hasAttribute('hidden')).toBe(true);
    expect(tela.querySelector('[role="status"]')).not.toBeNull();
    fixture.componentRef.setInput('noUltimoPasso', true);
    fixture.detectChanges();
    expect(tela.querySelector('.btn--primary')).not.toBeNull();
    fixture.destroy();
  });

  it('não envia durante a gravação', () => {
    const { fixture, botao, emitir } = montar({ bloqueada: true });
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    botao.click();
    expect(emitir).not.toHaveBeenCalled();
    fixture.destroy();
  });

  function montar(entradas: Record<string, unknown>) {
    const fixture = TestBed.createComponent(AcoesDaInscricaoComponent);
    fixture.componentRef.setInput('noUltimoPasso', true);
    Object.entries(entradas).forEach(([nome, valor]) => fixture.componentRef.setInput(nome, valor));
    const emitir = vi.fn();
    fixture.componentInstance.enviar.subscribe(emitir);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    const botao = tela.querySelector('.btn--primary') as HTMLButtonElement;
    return { fixture, tela, botao, emitir };
  }

  function iniciarGravacao(indice: number) {
    const { fixture, tela } = montar({});
    const botoes = tela.querySelectorAll<HTMLButtonElement>('.inscricao-acoes button');
    botoes[indice].click();
    fixture.componentRef.setInput('bloqueada', true);
    fixture.componentRef.setInput('operacao', 'salvando');
    fixture.detectChanges();
    return { fixture, tela, botoes };
  }

  function conferirSemGravacao(tela: HTMLElement, botoes: NodeListOf<HTMLButtonElement>) {
    expect(tela.querySelector('[role="status"]')?.textContent?.trim()).toBe('');
    expect(botoes[0].textContent?.trim()).toBe('Salvar rascunho');
    expect(botoes[1].textContent?.trim()).toBe('Salvar rascunho e sair');
  }

  it('esquece o botão anterior e recusa outro clique após a gravação', () => {
    const { fixture, tela, botoes } = iniciarGravacao(0);
    const sair = vi.fn();
    fixture.componentInstance.salvarESair.subscribe(sair);
    fixture.componentRef.setInput('operacao', null);
    fixture.detectChanges();
    conferirSemGravacao(tela, botoes);
    botoes[1].click();
    expect(sair).not.toHaveBeenCalled();
    fixture.componentRef.setInput('operacao', 'salvando');
    fixture.detectChanges();
    conferirSemGravacao(tela, botoes);
    fixture.destroy();
  });

  it.each([
    [0, 'Salvando o rascunho…', 'Salvar rascunho e sair'],
    [1, 'Salvando e saindo…', 'Salvar rascunho'],
  ])('identifica somente o botão de rascunho acionado (%i)', (indice, texto, outroNome) => {
    const { fixture, botoes } = iniciarGravacao(indice);
    const acionado = botoes[indice];
    const outro = botoes[1 - indice];
    expect(acionado.textContent?.trim()).toBe(texto);
    expect(acionado.getAttribute('aria-busy')).toBe('true');
    expect(outro.textContent?.trim()).toBe(outroNome);
    expect(outro.getAttribute('aria-disabled')).toBe('true');
    expect(outro.getAttribute('aria-busy')).toBeNull();
    expect(outro.disabled).toBe(false);
    outro.focus();
    expect(document.activeElement).toBe(outro);
    fixture.destroy();
  });

  it.each([
    [0, 'Salvando o rascunho…'],
    [1, 'Salvando e saindo…'],
  ])('anuncia a gravação %i e limpa a região ao terminar', (indice, texto) => {
    const { fixture, tela } = iniciarGravacao(indice);
    const status = tela.querySelector('[role="status"][aria-live="polite"]');
    expect(status?.textContent?.trim()).toBe(texto);
    fixture.componentRef.setInput('operacao', null);
    fixture.detectChanges();
    expect(status?.textContent?.trim()).toBe('');
    fixture.destroy();
  });

  it.each([0, 1])('não registra o botão %i quando o clique é recusado', (indice) => {
    const { fixture, tela } = montar({ bloqueada: true });
    const botoes = tela.querySelectorAll<HTMLButtonElement>('.inscricao-acoes button');
    botoes[indice].click();
    fixture.componentRef.setInput('operacao', 'salvando');
    fixture.detectChanges();
    expect(botoes[indice].getAttribute('aria-busy')).toBeNull();
    expect(tela.querySelector('[role="status"]')?.textContent?.trim()).toBe('');
    expect(botoes[0].textContent?.trim()).toBe('Salvar rascunho');
    expect(botoes[1].textContent?.trim()).toBe('Salvar rascunho e sair');
    fixture.destroy();
  });

  it('mantém a região de status vazia durante o envio e após a inscrição enviada', () => {
    const { fixture, tela } = montar({ operacao: 'enviando', enviada: true });
    expect(tela.querySelector('[role="status"]')?.textContent?.trim()).toBe('');
    fixture.destroy();
  });

  it('apresenta somente os botões visíveis na ordem de ação', () => {
    const { fixture, tela, botao, emitir } = montar({ enviada: true });
    const secao = tela.querySelector('.inscricao-fechamento') as HTMLElement;
    expect(secao.querySelector('h2')?.textContent).toContain('Concluir a inscrição');
    expect([...secao.querySelectorAll('button')].map((b) => b.textContent?.trim())).toEqual([
      'Enviar inscrição',
    ]);
    expect(secao.querySelectorAll('p:not(.sr-only), section, ul')).toHaveLength(0);
    expect(botao.getAttribute('aria-disabled')).toBeNull();
    botao.click();
    expect(emitir).toHaveBeenCalledOnce();
    fixture.destroy();
  });
  it('mantém as três ações em ordem antes do envio', () => {
    const { fixture, tela } = montar({ enviada: false });
    expect(
      [...tela.querySelectorAll('.inscricao-acoes button')].map((b) => b.textContent?.trim()),
    ).toEqual(['Salvar rascunho', 'Salvar rascunho e sair', 'Enviar inscrição']);
    fixture.destroy();
  });
});
