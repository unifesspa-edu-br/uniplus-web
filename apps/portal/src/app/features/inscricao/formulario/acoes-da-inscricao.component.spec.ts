import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { AcoesDaInscricaoComponent } from './acoes-da-inscricao.component';

describe('ações da inscrição', () => {
  it('identifica o prazo de reenvio na inscrição enviada', () => {
    const { fixture, tela } = montar({
      enviada: true,
      prazoDaCorrecao: {
        fim: '2026-12-20T02:59:00Z',
        fusoHorario: { id: 'America/Belem', nome: 'Belém' },
        aberto: true,
      },
    });
    expect(tela.textContent).toContain('Prazo para reenviar:');
    fixture.destroy();
  });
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

  it('diz por que não é possível salvar agora e liga o motivo aos botões', () => {
    const motivo = 'Aguarde o fim do envio do documento.';
    const { fixture, tela } = montar({ bloqueada: true, motivoDoBloqueio: motivo });
    const botoes = [...tela.querySelectorAll('.inscricao-acoes button')];
    const descricoes = botoes.map((b) =>
      tela.querySelector(`#${b.getAttribute('aria-describedby')}`),
    );
    expect(descricoes.map((d) => d?.textContent)).toEqual([motivo, motivo, motivo]);

    fixture.componentRef.setInput('motivoDoBloqueio', null);
    fixture.detectChanges();
    expect(tela.textContent).not.toContain(motivo);
    expect(botoes.some((b) => b.hasAttribute('aria-describedby'))).toBe(false);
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
      'Reenviar inscrição',
    ]);
    expect(secao.textContent).not.toContain('só vale depois');
    expect(botao.getAttribute('aria-disabled')).toBeNull();
    botao.click();
    expect(emitir).toHaveBeenCalledOnce();
    fixture.destroy();
  });
  it('informa o que vale até o envio das alterações', () => {
    const { fixture, tela } = montar({ enviada: true, alterada: true });
    const paragrafos = Array.from(tela.querySelectorAll('.inscricao-fechamento p'));
    expect(paragrafos.map((p) => p.textContent?.trim())).toEqual([
      'Até reenviar, vale a versão do seu comprovante.',
    ]);
    fixture.destroy();
  });

  it('não mostra o aviso ao reenviar sem alterações', () => {
    const { fixture, tela, botao } = montar({ enviada: true });
    expect(botao.textContent?.trim()).toBe('Reenviar inscrição');
    expect(tela.textContent).not.toContain('Até reenviar, vale a versão do seu comprovante.');
    fixture.destroy();
  });

  it('identifica o envio de alterações e o envio em andamento', () => {
    const { fixture, botao } = montar({ enviada: true, alterada: true });
    expect(botao.textContent?.trim()).toBe('Enviar as alterações');
    fixture.componentRef.setInput('operacao', 'enviando');
    fixture.detectChanges();
    expect(botao.textContent?.trim()).toBe('Enviando…');
    fixture.destroy();
  });

  function textosDaConclusao(entradas: Record<string, unknown>): readonly string[] {
    const { fixture, tela, botao } = montar(entradas);
    const titulo = tela.querySelector('h2')?.textContent?.trim() ?? '';
    const envio = botao.textContent?.trim() ?? '';
    fixture.componentRef.setInput('enviada', true);
    fixture.detectChanges();
    const reenvio = botao.textContent?.trim() ?? '';
    fixture.destroy();
    return [titulo, envio, reenvio];
  }

  it('sem dizer os textos, fala da inscrição', () => {
    expect(textosDaConclusao({})).toEqual([
      'Concluir a inscrição',
      'Enviar inscrição',
      'Reenviar inscrição',
    ]);
  });

  it('usa os textos que a página dá', () => {
    const textos = {
      titulo: 'Concluir o formulário',
      rotuloDoEnvio: 'Enviar formulário',
      rotuloDoReenvio: 'Reenviar formulário',
    };
    expect(textosDaConclusao(textos)).toEqual(Object.values(textos));
  });

  it('mantém as três ações em ordem antes do envio', () => {
    const { fixture, tela } = montar({ enviada: false });
    expect(
      [...tela.querySelectorAll('.inscricao-acoes button')].map((b) => b.textContent?.trim()),
    ).toEqual(['Salvar rascunho', 'Salvar rascunho e sair', 'Enviar inscrição']);
    fixture.destroy();
  });
});
